import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreatePipelineDto } from './dto/create-pipeline.dto';
import { CreateStageDto, ReorderStagesDto, UpdateStageDto } from './dto/stage.dto';

const STAGES_INCLUDE = {
  stages: { orderBy: { order: 'asc' as const } },
} as const;

@Injectable()
export class PipelineService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreatePipelineDto, companyId: string) {
    return this.prisma.pipeline.create({
      data: { ...dto, companyId },
      include: STAGES_INCLUDE,
    });
  }

  findAll(companyId: string) {
    return this.prisma.pipeline.findMany({
      where: { companyId },
      include: STAGES_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  async findOne(id: string, companyId: string) {
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id, companyId },
      include: {
        stages: {
          orderBy: { order: 'asc' },
          include: {
            deals: {
              where: { wonAt: null, lostAt: null },
              include: {
                contact: { select: { id: true, name: true, phone: true } },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
    });
    if (!pipeline) throw new NotFoundException('Pipeline não encontrado');
    return pipeline;
  }

  async createStage(pipelineId: string, dto: CreateStageDto, companyId: string) {
    await this.assertPipelineOwnership(pipelineId, companyId);
    return this.prisma.pipelineStage.create({
      data: { ...dto, pipelineId },
    });
  }

  async updateStage(
    pipelineId: string,
    stageId: string,
    dto: UpdateStageDto,
    companyId: string,
  ) {
    await this.assertStageOwnership(stageId, pipelineId, companyId);
    return this.prisma.pipelineStage.update({ where: { id: stageId }, data: dto });
  }

  async reorderStages(
    pipelineId: string,
    dto: ReorderStagesDto,
    companyId: string,
  ) {
    await this.assertPipelineOwnership(pipelineId, companyId);
    await this.prisma.$transaction(
      dto.stageIds.map((id, index) =>
        this.prisma.pipelineStage.update({
          where: { id },
          data: { order: index },
        }),
      ),
    );
    return this.findOne(pipelineId, companyId);
  }

  private async assertPipelineOwnership(pipelineId: string, companyId: string) {
    const p = await this.prisma.pipeline.findFirst({
      where: { id: pipelineId, companyId },
      select: { id: true },
    });
    if (!p) throw new NotFoundException('Pipeline não encontrado');
  }

  private async assertStageOwnership(
    stageId: string,
    pipelineId: string,
    companyId: string,
  ) {
    await this.assertPipelineOwnership(pipelineId, companyId);
    const s = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, pipelineId },
      select: { id: true },
    });
    if (!s) throw new NotFoundException('Stage não encontrado');
  }
}
