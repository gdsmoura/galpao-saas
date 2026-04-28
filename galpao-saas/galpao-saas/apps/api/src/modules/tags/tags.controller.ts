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
import { TagsService } from './tags.service';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@UseGuards(JwtAuthGuard)
@Controller('tags')
export class TagsController {
  constructor(private tags: TagsService) {}

  @Post()
  create(@Body() dto: CreateTagDto, @CurrentUser() u: JwtPayload) {
    return this.tags.create(dto, u.companyId);
  }

  @Get()
  findAll(@CurrentUser() u: JwtPayload) {
    return this.tags.findAll(u.companyId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTagDto, @CurrentUser() u: JwtPayload) {
    return this.tags.update(id, dto, u.companyId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() u: JwtPayload) {
    return this.tags.remove(id, u.companyId);
  }

  @Post('/contacts/:contactId/:tagId')
  addToContact(
    @Param('contactId') contactId: string,
    @Param('tagId') tagId: string,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.tags.addToContact(contactId, tagId, u.companyId);
  }

  @Delete('/contacts/:contactId/:tagId')
  removeFromContact(
    @Param('contactId') contactId: string,
    @Param('tagId') tagId: string,
    @CurrentUser() u: JwtPayload,
  ) {
    return this.tags.removeFromContact(contactId, tagId, u.companyId);
  }
}
