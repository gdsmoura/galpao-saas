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
import { ConversationsService } from './conversations.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateAiModeDto } from './dto/update-ai-mode.dto';
import { AssignConversationDto } from './dto/assign-conversation.dto';

@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(private conversations: ConversationsService) {}

  @Post()
  create(@Body() dto: CreateConversationDto, @CurrentUser() user: JwtPayload) {
    return this.conversations.create(dto, user.companyId);
  }

  @Get()
  findAll(@CurrentUser() user: JwtPayload) {
    return this.conversations.findAll(user.companyId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.conversations.findOne(id, user.companyId);
  }

  @Patch(':id/ai-mode')
  updateAiMode(
    @Param('id') id: string,
    @Body() dto: UpdateAiModeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.conversations.updateAiMode(id, dto.aiMode, user.companyId);
  }

  @Patch(':id/assign')
  assign(
    @Param('id') id: string,
    @Body() dto: AssignConversationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.conversations.assign(id, dto.agentId, user.companyId);
  }
}
