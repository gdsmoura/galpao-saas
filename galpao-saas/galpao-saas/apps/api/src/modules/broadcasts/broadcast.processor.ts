import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { MessageDirection, MessageSenderType, MessageStatus, MessageType, RecipientStatus } from '@prisma/client';
import { BROADCAST_QUEUE } from '../../common/queue/queue.module';
import { BroadcastsService, BroadcastJobData } from './broadcasts.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { PrismaService } from '../../common/prisma/prisma.service';

@Processor(BROADCAST_QUEUE)
export class BroadcastProcessor extends WorkerHost {
  private readonly logger = new Logger(BroadcastProcessor.name);

  constructor(
    private broadcasts: BroadcastsService,
    private waClient: WhatsappClientService,
    private prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job<BroadcastJobData>): Promise<void> {
    const { recipientId, contactPhone, message, companyId, broadcastId, contactId } = job.data;

    const account = await this.prisma.whatsappAccount.findFirst({
      where: { companyId, isActive: true },
    });

    if (!account) {
      await this.broadcasts.markRecipient(recipientId, RecipientStatus.FAILED, undefined, 'Sem conta WhatsApp ativa');
      return;
    }

    try {
      const { messageId: waMessageId } = await this.waClient.sendText(
        account.phoneNumberId,
        account.accessToken,
        contactPhone,
        message,
      );

      // Criar conversa/mensagem para histórico
      let conversation = await this.prisma.conversation.findFirst({
        where: { companyId, contactId, status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
      });

      if (!conversation) {
        conversation = await this.prisma.conversation.create({
          data: { companyId, contactId, channel: 'whatsapp', status: 'OPEN' },
        });
      }

      await this.prisma.$transaction([
        this.prisma.message.create({
          data: {
            conversationId: conversation.id,
            companyId,
            senderType: MessageSenderType.USER,
            direction: MessageDirection.OUTBOUND,
            type: MessageType.TEXT,
            content: message,
            waMessageId,
            status: MessageStatus.SENT,
          },
        }),
        this.prisma.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date() },
        }),
      ]);

      await this.broadcasts.markRecipient(recipientId, RecipientStatus.SENT, waMessageId);
      this.logger.debug(`Broadcast ${broadcastId} → ${contactPhone} ✓`);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.logger.error(`Falha no envio para ${contactPhone}: ${error}`);
      await this.broadcasts.markRecipient(recipientId, RecipientStatus.FAILED, undefined, error);
      throw err; // BullMQ retenta
    }
  }
}
