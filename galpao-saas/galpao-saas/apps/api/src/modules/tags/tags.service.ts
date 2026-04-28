import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreateTagDto, companyId: string) {
    return this.prisma.tag.create({ data: { ...dto, companyId } });
  }

  findAll(companyId: string) {
    return this.prisma.tag.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  }

  async update(id: string, dto: UpdateTagDto, companyId: string) {
    await this.assertExists(id, companyId);
    return this.prisma.tag.update({ where: { id }, data: dto });
  }

  async remove(id: string, companyId: string) {
    await this.assertExists(id, companyId);
    await this.prisma.tag.delete({ where: { id } });
    return { deleted: true };
  }

  async addToContact(contactId: string, tagId: string, companyId: string) {
    await this.assertContactOwnership(contactId, companyId);
    await this.assertExists(tagId, companyId);
    try {
      await this.prisma.contactTag.create({ data: { contactId, tagId } });
    } catch {
      throw new ConflictException('Tag já vinculada ao contato');
    }
    return { added: true };
  }

  async removeFromContact(contactId: string, tagId: string, companyId: string) {
    await this.assertContactOwnership(contactId, companyId);
    await this.prisma.contactTag.delete({
      where: { contactId_tagId: { contactId, tagId } },
    });
    return { removed: true };
  }

  private async assertExists(id: string, companyId: string) {
    const tag = await this.prisma.tag.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!tag) throw new NotFoundException('Tag não encontrada');
  }

  private async assertContactOwnership(contactId: string, companyId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: contactId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!contact) throw new NotFoundException('Contato não encontrado');
  }
}
