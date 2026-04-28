import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { BroadcastStatus, RecipientStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { BROADCAST_QUEUE } from '../../common/queue/queue.module';
import { CreateBroadcastDto } from './dto/broadcast.dto';

export interface BroadcastJobData {
  recipientId: string;
  contactPhone: string;
  message: string;
  companyId: string;
  broadcastId: string;
  contactId: string;
}

// Separador de campos aceito: vírgula ou ponto e vírgula
const CSV_SEP = /[,;]/;

@Injectable()
export class BroadcastsService {
  private readonly logger = new Logger(BroadcastsService.name);

  constructor(
    private prisma: PrismaService,
    @InjectQueue(BROADCAST_QUEUE) private broadcastQueue: Queue,
  ) {}

  // ── CRIAR CAMPANHA ────────────────────────────────────────────────

  async create(dto: CreateBroadcastDto, companyId: string) {
    if (!dto.contactIds.length)
      throw new BadRequestException('Informe ao menos um contato');

    // Validar que todos pertencem à empresa
    const contacts = await this.prisma.contact.findMany({
      where: { id: { in: dto.contactIds }, companyId, deletedAt: null },
      select: { id: true },
    });
    if (contacts.length !== dto.contactIds.length)
      throw new BadRequestException('Um ou mais contatos inválidos');

    const broadcast = await this.prisma.broadcast.create({
      data: {
        companyId,
        name: dto.name,
        message: dto.message,
        recipients: {
          create: dto.contactIds.map((contactId) => ({ contactId })),
        },
      },
      include: { _count: { select: { recipients: true } } },
    });

    return broadcast;
  }

  // ── LISTAR ────────────────────────────────────────────────────────

  findAll(companyId: string) {
    return this.prisma.broadcast.findMany({
      where: { companyId },
      include: { _count: { select: { recipients: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, companyId: string) {
    const b = await this.prisma.broadcast.findFirst({
      where: { id, companyId },
      include: {
        recipients: {
          include: { contact: { select: { id: true, name: true, phone: true } } },
        },
      },
    });
    if (!b) throw new NotFoundException('Campanha não encontrada');
    return b;
  }

  // ── DISPARAR ──────────────────────────────────────────────────────

  async send(id: string, companyId: string) {
    const broadcast = await this.findOne(id, companyId);

    if (broadcast.status === BroadcastStatus.RUNNING)
      throw new BadRequestException('Campanha já está em execução');
    if (broadcast.status === BroadcastStatus.DONE)
      throw new BadRequestException('Campanha já foi enviada');

    await this.prisma.broadcast.update({
      where: { id },
      data: { status: BroadcastStatus.RUNNING, sentAt: new Date() },
    });

    const pending = broadcast.recipients.filter(
      (r) => r.status === RecipientStatus.PENDING,
    );

    for (const recipient of pending) {
      await this.broadcastQueue.add(
        'send',
        {
          recipientId: recipient.id,
          contactPhone: recipient.contact.phone,
          message: broadcast.message,
          companyId,
          broadcastId: id,
          contactId: recipient.contact.id,
        } satisfies BroadcastJobData,
        {
          attempts: 2,
          backoff: { type: 'fixed', delay: 5000 },
          removeOnComplete: 200,
          removeOnFail: 500,
          rateLimit: { max: 1, duration: 300 },
        },
      );
    }

    return { queued: pending.length };
  }

  // ── IMPORTAR CSV ──────────────────────────────────────────────────
  // Formato esperado: phone,name (cabeçalho opcional)
  // Retorna contatos criados/encontrados

  async importCsv(csvContent: string, companyId: string) {
    const lines = csvContent
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const results = { created: 0, existing: 0, skipped: 0 };

    for (const line of lines) {
      const parts = line.split(CSV_SEP).map((p) => p.trim().replace(/^"|"$/g, ''));
      const phone = parts[0];
      const name = parts[1] ?? phone;

      // Pular cabeçalho
      if (!phone || phone.toLowerCase() === 'phone' || phone.toLowerCase() === 'telefone') {
        results.skipped++;
        continue;
      }

      // Normalizar: aceitar com ou sem +55
      const normalizedPhone = phone.startsWith('+') ? phone : `+${phone}`;

      if (!/^\+\d{8,15}$/.test(normalizedPhone)) {
        results.skipped++;
        continue;
      }

      const existing = await this.prisma.contact.findFirst({
        where: { phone: normalizedPhone, companyId },
        select: { id: true },
      });

      if (existing) {
        results.existing++;
      } else {
        await this.prisma.contact.create({
          data: { companyId, name, phone: normalizedPhone, source: 'import' },
        });
        results.created++;
      }
    }

    return results;
  }

  // ── CALLBACK DO WORKER ────────────────────────────────────────────

  async markRecipient(
    recipientId: string,
    status: RecipientStatus,
    waMessageId?: string,
    error?: string,
  ) {
    await this.prisma.broadcastRecipient.update({
      where: { id: recipientId },
      data: { status, waMessageId, error, sentAt: new Date() },
    });

    // Verificar se todos foram processados para fechar a campanha
    const recipient = await this.prisma.broadcastRecipient.findUnique({
      where: { id: recipientId },
      select: { broadcastId: true },
    });
    if (!recipient) return;

    const pending = await this.prisma.broadcastRecipient.count({
      where: { broadcastId: recipient.broadcastId, status: RecipientStatus.PENDING },
    });

    if (pending === 0) {
      await this.prisma.broadcast.update({
        where: { id: recipient.broadcastId },
        data: { status: BroadcastStatus.DONE },
      });
    }
  }
}
