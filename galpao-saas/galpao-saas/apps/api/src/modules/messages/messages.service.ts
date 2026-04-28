import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageDirection, MessageSenderType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(
    conversationId: string,
    dto: CreateMessageDto,
    companyId: string,
    userId: string,
  ) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, companyId },
    });
    if (!conversation) throw new NotFoundException('Conversa não encontrada');

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          companyId,
          sentByUserId: userId,
          senderType: MessageSenderType.USER,
          direction: MessageDirection.OUTBOUND,
          content: dto.content,
          type: dto.type ?? 'TEXT',
          mediaUrl: dto.mediaUrl,
        },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    return message;
  }

  async findAll(conversationId: string, companyId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, companyId },
    });
    if (!conversation) throw new NotFoundException('Conversa não encontrada');

    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
