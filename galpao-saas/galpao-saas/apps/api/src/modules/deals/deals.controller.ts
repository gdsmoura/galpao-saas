import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { DealsService } from './deals.service';
import { CreateDealDto, LoseDealDto, MoveDealDto, UpdateDealDto } from './dto/deal.dto';

@UseGuards(JwtAuthGuard)
@Controller('deals')
export class DealsController {
  constructor(private deals: DealsService) {}

  @Post()
  create(@Body() dto: CreateDealDto, @CurrentUser() u: JwtPayload) {
    return this.deals.create(dto, u.companyId);
  }

  @Get()
  findAll(@CurrentUser() u: JwtPayload, @Query('stageId') stageId?: string) {
    return this.deals.findAll(u.companyId, stageId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.deals.findOne(id, u.companyId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDealDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.deals.update(id, dto, u.companyId);
  }

  @Patch(':id/move')
  move(
    @Param('id') id: string,
    @Body() dto: MoveDealDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.deals.move(id, dto, u.companyId);
  }

  @Patch(':id/won')
  markWon(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.deals.markWon(id, u.companyId);
  }

  @Patch(':id/lost')
  markLost(
    @Param('id') id: string,
    @Body() dto: LoseDealDto,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.deals.markLost(id, dto, u.companyId);
  }
}
