import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateAgentDto, UpdateAgentDto } from './dto/agent.dto';

@Injectable()
export class AiAgentService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreateAgentDto, companyId: string) {
    return this.prisma.aiAgent.create({ data: { ...dto, companyId } });
  }

  findAll(companyId: string) {
    return this.prisma.aiAgent.findMany({
      where: { companyId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async update(id: string, dto: UpdateAgentDto, companyId: string) {
    await this.assertExists(id, companyId);
    return this.prisma.aiAgent.update({ where: { id }, data: dto });
  }

  async setActive(id: string, isActive: boolean, companyId: string) {
    await this.assertExists(id, companyId);
    return this.prisma.aiAgent.update({ where: { id }, data: { isActive } });
  }

  private async assertExists(id: string, companyId: string) {
    const agent = await this.prisma.aiAgent.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!agent) throw new NotFoundException('Agente não encontrado');
  }
}
