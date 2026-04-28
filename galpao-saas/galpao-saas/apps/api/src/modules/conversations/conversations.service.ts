import { Injectable, NotFoundException } from '@nestjs/common';
import { AiMode } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateConversationDto } from './dto/create-conversation.dto';

const CONVERSATION_INCLUDE = {
  contact: {
    select: { id: true, name: true, phone: true, email: true, status: true },
  },
  agent: {
    select: { id: true, name: true, email: true, role: true },
  },
} as const;

@Injectable()
export class ConversationsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateConversationDto, companyId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: dto.contactId, companyId },
    });
    if (!contact) throw new NotFoundException('Contato não encontrado');

    return this.prisma.conversation.create({
      data: {
        companyId,
        contactId: dto.contactId,
        channel: dto.channel ?? 'whatsapp',
        aiAgentId: dto.aiAgentId,
      },
      include: CONVERSATION_INCLUDE,
    });
  }

  findAll(companyId: string) {
    return this.prisma.conversation.findMany({
      where: { companyId },
      orderBy: { lastMessageAt: { sort: 'desc', nulls: 'last' } },
      include: {
        ...CONVERSATION_INCLUDE,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  }

  async findOne(id: string, companyId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, companyId },
      include: {
        ...CONVERSATION_INCLUDE,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversa não encontrada');
    return conversation;
  }

  async updateAiMode(id: string, aiMode: AiMode, companyId: string) {
    await this.assertExists(id, companyId);
    return this.prisma.conversation.update({
      where: { id },
      data: { aiMode },
      include: CONVERSATION_INCLUDE,
    });
  }

  async assign(id: string, agentId: string | null, companyId: string) {
    await this.assertExists(id, companyId);

    if (agentId) {
      const agent = await this.prisma.user.findFirst({
        where: { id: agentId, companyId },
      });
      if (!agent) throw new NotFoundException('Usuário não encontrado');
    }

    return this.prisma.conversation.update({
      where: { id },
      data: {
        agentId,
        aiMode: agentId ? AiMode.HUMAN : AiMode.AUTO,
      },
      include: CONVERSATION_INCLUDE,
    });
  }

  private async assertExists(id: string, companyId: string) {
    const exists = await this.prisma.conversation.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Conversa não encontrada');
  }
}
