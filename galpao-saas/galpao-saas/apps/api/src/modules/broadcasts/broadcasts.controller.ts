import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { BroadcastsService } from './broadcasts.service';
import { CreateBroadcastDto } from './dto/broadcast.dto';

@UseGuards(JwtAuthGuard)
@Controller('broadcasts')
export class BroadcastsController {
  constructor(private broadcasts: BroadcastsService) {}

  @Post()
  create(@Body() dto: CreateBroadcastDto, @CurrentUser() u: JwtPayload) {
    return this.broadcasts.create(dto, u.companyId);
  }

  @Get()
  findAll(@CurrentUser() u: JwtPayload) {
    return this.broadcasts.findAll(u.companyId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.broadcasts.findOne(id, u.companyId);
  }

  @Post(':id/send')
  send(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.broadcasts.send(id, u.companyId);
  }

  // Recebe CSV como text/plain no body
  @Post('import/csv')
  async importCsv(
    @Req() req: FastifyRequest & { rawBody?: string },
    @CurrentUser() u: JwtPayload,
  ) {
    const csv = req.rawBody ?? '';
    if (!csv.trim()) throw new BadRequestException('CSV vazio');
    return this.broadcasts.importCsv(csv, u.companyId);
  }
}
