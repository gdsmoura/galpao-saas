import { Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { createHash } from 'crypto';
import {
  AiMode,
  ConversationStatus,
  MessageDirection,
  MessageSenderType,
  MessageStatus,
  MessageType,
  WebhookEventStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { WhatsappClientService } from './whatsapp-client.service';
import { WHATSAPP_WEBHOOK_QUEUE } from '../../common/queue/queue.module';

export interface WebhookJobData {
  payload: unknown;
  webhookEventId: string;
}

interface WaChangeValue {
  messaging_product: string;
  metadata: { display_phone_number: string; phone_number_id: string };
  contacts?: { profile: { name: string }; wa_id: string }[];
  messages?: WaInboundMessage[];
}

interface WaInboundMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  image?: { id: string; mime_type: string; caption?: string };
  audio?: { id: string; mime_type: string };
  video?: { id: string; mime_type: string; caption?: string };
  document?: { id: string; filename: string; mime_type: string; caption?: string };
}

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(
    private prisma: PrismaService,
    private client: WhatsappClientService,
    @InjectQueue(WHATSAPP_WEBHOOK_QUEUE) private webhookQueue: Queue,
  ) {}

  // ── RECEBER WEBHOOK: salva + empilha ─────────────────────────────

  async enqueueWebhook(rawBody: string, payload: unknown): Promise<void> {
    const eventHash = createHash('sha256').update(rawBody).digest('hex');

    const existing = await this.prisma.webhookEvent.findFirst({
      where: { eventHash },
      select: { id: true },
    });
    if (existing) {
      this.logger.debug(`Evento duplicado (hash ${eventHash.slice(0, 8)}), ignorado`);
      return;
    }

    const event = await this.prisma.webhookEvent.create({
      data: {
        eventHash,
        payload: payload as object,
        status: WebhookEventStatus.PENDING,
      },
    });

    await this.webhookQueue.add(
      'process-webhook',
      { payload, webhookEventId: event.id } satisfies WebhookJobData,
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );
  }

  // ── PROCESSAR JOB (chamado pelo worker) ──────────────────────────

  async processWebhookJob(data: WebhookJobData): Promise<{ conversationId: string; companyId: string; content: string }[]> {
    const { payload, webhookEventId } = data;
    const root = payload as { object?: string; entry?: unknown[] };
    const ingested: { conversationId: string; companyId: string; content: string }[] = [];

    if (root.object !== 'whatsapp_business_account') {
      await this.updateEvent(webhookEventId, WebhookEventStatus.IGNORED);
      return ingested;
    }

    try {
      for (const entry of (root.entry ?? []) as Array<{ changes?: unknown[] }>) {
        for (const change of (entry.changes ?? []) as Array<{
          field: string;
          value: WaChangeValue;
        }>) {
          if (change.field !== 'messages') continue;

          const { metadata, messages = [], contacts = [] } = change.value;

          for (const message of messages) {
            const result = await this.ingestMessage(metadata.phone_number_id, message, contacts);
            if (result) ingested.push(result);
          }
        }
      }
      await this.updateEvent(webhookEventId, WebhookEventStatus.PROCESSED);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.logger.error(`Falha ao processar job ${webhookEventId}`, error);
      await this.updateEvent(webhookEventId, WebhookEventStatus.FAILED, error);
      throw err;
    }

    return ingested;
  }

  // ── INGESTÃO ─────────────────────────────────────────────────────

  private async ingestMessage(
    phoneNumberId: string,
    message: WaInboundMessage,
    contacts: WaChangeValue['contacts'],
  ): Promise<{ conversationId: string; companyId: string; content: string } | null> {
    const exists = await this.prisma.message.findFirst({
      where: { waMessageId: message.id },
      select: { id: true },
    });
    if (exists) return null;

    const account = await this.prisma.whatsappAccount.findFirst({
      where: { phoneNumberId, isActive: true },
    });
    if (!account) {
      this.logger.warn(`Nenhuma conta ativa para phoneNumberId: ${phoneNumberId}`);
      return null;
    }

    const phone = `+${message.from}`;
    const name = contacts?.find((c) => c.wa_id === message.from)?.profile?.name ?? phone;

    const contact = await this.prisma.contact.upsert({
      where: { phone_companyId: { phone, companyId: account.companyId } },
      create: { companyId: account.companyId, name, phone, source: 'whatsapp' },
      update: {},
    });

    let conversation = await this.prisma.conversation.findFirst({
      where: { companyId: account.companyId, contactId: contact.id, status: ConversationStatus.OPEN },
      orderBy: { createdAt: 'desc' },
    });

    if (!conversation) {
      conversation = await this.prisma.conversation.create({
        data: {
          companyId: account.companyId,
          contactId: contact.id,
          channel: 'whatsapp',
          status: ConversationStatus.OPEN,
          aiMode: AiMode.AUTO,
        },
      });
    }

    const content = this.extractContent(message);

    await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId: conversation.id,
          companyId: account.companyId,
          senderType: MessageSenderType.CONTACT,
          direction: MessageDirection.INBOUND,
          type: this.mapType(message.type),
          content,
          waMessageId: message.id,
          status: MessageStatus.DELIVERED,
        },
      }),
      this.prisma.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    return { conversationId: conversation.id, companyId: account.companyId, content };
  }

  // ── ENVIO MANUAL ─────────────────────────────────────────────────

  async sendMessage(conversationId: string, text: string, companyId: string, userId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, companyId },
      include: { contact: true },
    });
    if (!conversation) throw new NotFoundException('Conversa não encontrada');

    const account = await this.prisma.whatsappAccount.findFirst({
      where: { companyId, isActive: true },
    });
    if (!account) throw new UnprocessableEntityException('Nenhuma conta WhatsApp ativa');

    const { messageId: waMessageId } = await this.client.sendText(
      account.phoneNumberId,
      account.accessToken,
      conversation.contact.phone,
      text,
    );

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          companyId,
          sentByUserId: userId,
          senderType: MessageSenderType.USER,
          direction: MessageDirection.OUTBOUND,
          type: MessageType.TEXT,
          content: text,
          waMessageId,
          status: MessageStatus.SENT,
        },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    return message;
  }

  // ── UTILS ─────────────────────────────────────────────────────────

  private updateEvent(id: string, status: WebhookEventStatus, error?: string) {
    return this.prisma.webhookEvent.update({
      where: { id },
      data: { status, error, processedAt: status === WebhookEventStatus.PROCESSED ? new Date() : null },
    });
  }

  private mapType(type: string): MessageType {
    const map: Record<string, MessageType> = {
      text: MessageType.TEXT, image: MessageType.IMAGE,
      audio: MessageType.AUDIO, video: MessageType.VIDEO,
      document: MessageType.DOCUMENT,
    };
    return map[type] ?? MessageType.TEXT;
  }

  private extractContent(msg: WaInboundMessage): string {
    if (msg.text?.body) return msg.text.body;
    if (msg.image?.caption) return msg.image.caption;
    if (msg.video?.caption) return msg.video.caption;
    if (msg.document?.filename) return msg.document.filename;
    return `[${msg.type}]`;
  }
}
