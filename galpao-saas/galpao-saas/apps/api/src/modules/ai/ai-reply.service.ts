import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  AiMode,
  MessageDirection,
  MessageSenderType,
  MessageStatus,
  MessageType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { OpenAiService } from './openai.service';
import { KnowledgeService } from './knowledge.service';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';
import { AI_REPLY_QUEUE } from '../../common/queue/queue.module';

export interface AiReplyJobData {
  conversationId: string;
  companyId: string;
  inboundContent: string;
}

@Injectable()
export class AiReplyService {
  private readonly logger = new Logger(AiReplyService.name);

  constructor(
    private prisma: PrismaService,
    private openai: OpenAiService,
    private knowledge: KnowledgeService,
    private waClient: WhatsappClientService,
    @InjectQueue(AI_REPLY_QUEUE) private replyQueue: Queue,
  ) {}

  // ── ENFILEIRAR (chamado pelo WhatsappService após ingest) ─────────

  async enqueue(data: AiReplyJobData): Promise<void> {
    await this.replyQueue.add('reply', data, {
      attempts: 2,
      backoff: { type: 'fixed', delay: 3000 },
      removeOnComplete: 50,
      removeOnFail: 100,
    });
  }

  // ── PROCESSAR (chamado pelo processor) ───────────────────────────

  async processReply(data: AiReplyJobData): Promise<void> {
    const { conversationId, companyId, inboundContent } = data;

    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, companyId },
      include: { contact: true },
    });

    if (!conversation || conversation.aiMode !== AiMode.AUTO) return;

    // Agente ativo da empresa
    const agent = await this.prisma.aiAgent.findFirst({
      where: { companyId, isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!agent) {
      this.logger.warn(`Sem agente ativo para empresa ${companyId}`);
      return;
    }

    // Histórico recente da conversa (contexto)
    const history = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: { direction: true, content: true, senderType: true },
    });

    // Contexto semântico da base de conhecimento
    const chunks = await this.knowledge.search(inboundContent, companyId);
    const knowledgeContext = chunks.length
      ? `\n\nInformações relevantes para essa conversa:\n${chunks.join('\n---\n')}`
      : '';

    // System prompt
    const systemPrompt = [
      agent.behaviorPrompt,
      agent.tone ? `Tom de voz: ${agent.tone}.` : '',
      agent.rules ? `Regras: ${agent.rules}` : '',
      knowledgeContext,
      '\nResponda de forma direta. Não invente informações. Fale no idioma do cliente.',
    ]
      .filter(Boolean)
      .join('\n');

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      ...this.openai.buildConversationContext(history),
    ];

    const reply = await this.openai.chat(messages);
    if (!reply.trim()) return;

    // Buscar conta WhatsApp
    const account = await this.prisma.whatsappAccount.findFirst({
      where: { companyId, isActive: true },
    });
    if (!account) {
      this.logger.warn(`Sem conta WhatsApp ativa para empresa ${companyId}`);
      return;
    }

    // Enviar via WhatsApp
    const { messageId: waMessageId } = await this.waClient.sendText(
      account.phoneNumberId,
      account.accessToken,
      conversation.contact.phone,
      reply,
    );

    // Salvar mensagem
    await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          companyId,
          senderType: MessageSenderType.AI,
          direction: MessageDirection.OUTBOUND,
          type: MessageType.TEXT,
          content: reply,
          waMessageId,
          status: MessageStatus.SENT,
        },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    this.logger.debug(`Resposta da IA enviada para conversa ${conversationId}`);
  }
}
