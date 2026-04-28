import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { WHATSAPP_WEBHOOK_QUEUE } from '../../common/queue/queue.module';
import { WhatsappService, WebhookJobData } from './whatsapp.service';
import { AiReplyService } from '../ai/ai-reply.service';
import { AiMode } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

@Processor(WHATSAPP_WEBHOOK_QUEUE)
export class WhatsappWebhookProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsappWebhookProcessor.name);

  constructor(
    private whatsapp: WhatsappService,
    private aiReply: AiReplyService,
    private prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job<WebhookJobData>): Promise<void> {
    this.logger.debug(`Processando job ${job.id} (tentativa ${job.attemptsMade + 1})`);

    const ingested = await this.whatsapp.processWebhookJob(job.data);

    for (const item of ingested) {
      if (!this.shouldTriggerAi(item.content)) continue;

      const conversation = await this.prisma.conversation.findUnique({
        where: { id: item.conversationId },
        select: { aiMode: true },
      });

      if (conversation?.aiMode !== AiMode.AUTO) continue;

      // Ignorar se IA respondeu há menos de 5s
      const lastAiMessage = await this.prisma.message.findFirst({
        where: { conversationId: item.conversationId, senderType: 'AI' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });

      if (lastAiMessage) {
        const elapsed = Date.now() - lastAiMessage.createdAt.getTime();
        if (elapsed < 5000) {
          this.logger.debug(`IA ignorada — última resposta há ${elapsed}ms`);
          continue;
        }
      }

      await this.aiReply.enqueue({
        conversationId: item.conversationId,
        companyId: item.companyId,
        inboundContent: item.content,
      });
    }
  }

  private shouldTriggerAi(content: string): boolean {
    if (content.length < 3) return false;

    const IGNORED = new Set(['ok', 'kk', 'haha', '👍', '👍🏻', '👍🏽', '👍🏿']);
    if (IGNORED.has(content.trim().toLowerCase())) return false;

    return true;
  }
}
