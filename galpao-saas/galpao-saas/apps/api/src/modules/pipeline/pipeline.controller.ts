import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { PipelineService } from './pipeline.service';
import { CreatePipelineDto } from './dto/create-pipeline.dto';
import { CreateStageDto, ReorderStagesDto, UpdateStageDto } from './dto/stage.dto';

@UseGuards(JwtAuthGuard)
@Controller('pipelines')
export class PipelineController {
  constructor(private pipeline: PipelineService) {}

  @Post()
  create(@Body() dto: CreatePipelineDto, @CurrentUser() u: JwtPayload) {
    return this.pipeline.create(dto, u.companyId);
  }

  @Get()
  findAll(@CurrentUser() u: JwtPayload) {
    return this.pipeline.findAll(u.companyId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.pipeline.findOne(id, u.companyId);
  }

  @Post(':id/stages')
  createStage(
    @Param('id') id: string,
    @Body() dto: CreateStageDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.pipeline.createStage(id, dto, u.companyId);
  }

  @Patch(':id/stages/:stageId')
  updateStage(
    @Param('id') id: string,
    @Param('stageId') stageId: string,
    @Body() dto: UpdateStageDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.pipeline.updateStage(id, stageId, dto, u.companyId);
  }

  @Patch(':id/stages/reorder')
  reorderStages(
    @Param('id') id: string,
    @Body() dto: ReorderStagesDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.pipeline.reorderStages(id, dto, u.companyId);
  }
}
