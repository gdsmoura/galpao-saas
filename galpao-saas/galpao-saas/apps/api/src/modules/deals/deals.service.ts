import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateDealDto, LoseDealDto, MoveDealDto, UpdateDealDto } from './dto/deal.dto';

const DEAL_INCLUDE = {
  contact: { select: { id: true, name: true, phone: true, email: true } },
  stage: { select: { id: true, name: true, color: true } },
} as const;

@Injectable()
export class DealsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateDealDto, companyId: string) {
    await this.assertStageOwnership(dto.stageId, companyId);

    const contact = await this.prisma.contact.findFirst({
      where: { id: dto.contactId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!contact) throw new NotFoundException('Contato não encontrado');

    return this.prisma.deal.create({
      data: {
        companyId,
        stageId: dto.stageId,
        contactId: dto.contactId,
        title: dto.title,
        value: dto.value,
        notes: dto.notes,
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined,
      },
      include: DEAL_INCLUDE,
    });
  }

  findAll(companyId: string, stageId?: string) {
    return this.prisma.deal.findMany({
      where: {
        companyId,
        ...(stageId ? { stageId } : {}),
      },
      include: DEAL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, companyId: string) {
    const deal = await this.prisma.deal.findFirst({
      where: { id, companyId },
      include: DEAL_INCLUDE,
    });
    if (!deal) throw new NotFoundException('Deal não encontrado');
    return deal;
  }

  async update(id: string, dto: UpdateDealDto, companyId: string) {
    await this.findOne(id, companyId);
    return this.prisma.deal.update({
      where: { id },
      data: {
        ...dto,
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined,
      },
      include: DEAL_INCLUDE,
    });
  }

  async move(id: string, dto: MoveDealDto, companyId: string) {
    const deal = await this.findOne(id, companyId);
    if (deal.wonAt || deal.lostAt) {
      throw new BadRequestException('Deal encerrado não pode ser movido');
    }
    await this.assertStageOwnership(dto.stageId, companyId);
    return this.prisma.deal.update({
      where: { id },
      data: { stageId: dto.stageId },
      include: DEAL_INCLUDE,
    });
  }

  async markWon(id: string, companyId: string) {
    const deal = await this.findOne(id, companyId);
    if (deal.wonAt) throw new BadRequestException('Deal já marcado como ganho');
    return this.prisma.deal.update({
      where: { id },
      data: { wonAt: new Date(), lostAt: null, lostReason: null },
      include: DEAL_INCLUDE,
    });
  }

  async markLost(id: string, dto: LoseDealDto, companyId: string) {
    const deal = await this.findOne(id, companyId);
    if (deal.lostAt) throw new BadRequestException('Deal já marcado como perdido');
    return this.prisma.deal.update({
      where: { id },
      data: { lostAt: new Date(), wonAt: null, lostReason: dto.lostReason },
      include: DEAL_INCLUDE,
    });
  }

  private async assertStageOwnership(stageId: string, companyId: string) {
    const stage = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, pipeline: { companyId } },
      select: { id: true },
    });
    if (!stage) throw new NotFoundException('Stage não encontrado');
  }
}
