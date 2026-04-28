import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreateContactDto, companyId: string) {
    return this.prisma.contact.create({
      data: { ...dto, companyId },
    });
  }

  findAll(companyId: string) {
    return this.prisma.contact.findMany({
      where: { companyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { contactTags: { include: { tag: true } } },
    });
  }

  async findOne(id: string, companyId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id, companyId, deletedAt: null },
      include: {
        contactTags: { include: { tag: true } },
        conversations: {
          orderBy: { lastMessageAt: 'desc' },
          take: 5,
          select: { id: true, status: true, aiMode: true, lastMessageAt: true },
        },
      },
    });
    if (!contact) throw new NotFoundException('Contato não encontrado');
    return contact;
  }

  async update(id: string, dto: UpdateContactDto, companyId: string) {
    await this.findOne(id, companyId);
    return this.prisma.contact.update({ where: { id }, data: dto });
  }

  async remove(id: string, companyId: string) {
    await this.findOne(id, companyId);
    await this.prisma.contact.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true };
  }
}
