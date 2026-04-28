import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { AiAgentService } from './ai-agent.service';
import { KnowledgeService } from './knowledge.service';
import { CreateAgentDto, UpdateAgentDto } from './dto/agent.dto';
import { CreateKnowledgeDto, SearchKnowledgeDto } from './dto/knowledge.dto';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(
    private agents: AiAgentService,
    private knowledge: KnowledgeService,
  ) {}

  // ── Agentes ──────────────────────────────────────────────────────

  @Post('agents')
  createAgent(@Body() dto: CreateAgentDto, @CurrentUser() u: JwtPayload) {
    return this.agents.create(dto, u.companyId);
  }

  @Get('agents')
  listAgents(@CurrentUser() u: JwtPayload) {
    return this.agents.findAll(u.companyId);
  }

  @Patch('agents/:id')
  updateAgent(
    @Param('id') id: string,
    @Body() dto: UpdateAgentDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.agents.update(id, dto, u.companyId);
  }

  @Patch('agents/:id/activate')
  activate(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.agents.setActive(id, true, u.companyId);
  }

  @Patch('agents/:id/deactivate')
  deactivate(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.agents.setActive(id, false, u.companyId);
  }

  // ── Knowledge base ───────────────────────────────────────────────

  @Post('knowledge')
  createKnowledge(@Body() dto: CreateKnowledgeDto, @CurrentUser() u: JwtPayload) {
    return this.knowledge.create(dto, u.companyId);
  }

  @Get('knowledge')
  listKnowledge(@CurrentUser() u: JwtPayload) {
    return this.knowledge.findAll(u.companyId);
  }

  @Delete('knowledge/:fileId')
  removeKnowledge(@Param('fileId') fileId: string, @CurrentUser() u: JwtPayload) {
    return this.knowledge.remove(fileId, u.companyId);
  }

  @Post('knowledge/search')
  search(@Body() dto: SearchKnowledgeDto, @CurrentUser() u: JwtPayload) {
    return this.knowledge.search(dto.query, u.companyId);
  }
}
