import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { OpenAiService } from './openai.service';
import { CreateKnowledgeDto } from './dto/knowledge.dto';

const CHUNK_SIZE = 1000; // chars por chunk
const CHUNK_OVERLAP = 100;
const TOP_K = 4;

@Injectable()
export class KnowledgeService {
  constructor(
    private prisma: PrismaService,
    private openai: OpenAiService,
  ) {}

  // ── CRUD ─────────────────────────────────────────────────────────

  async create(dto: CreateKnowledgeDto, companyId: string) {
    // Criar arquivo manual
    const file = await this.prisma.aiKnowledgeFile.create({
      data: { companyId, name: dto.title ?? 'Conteúdo manual', type: 'MANUAL' },
    });

    // Quebrar em chunks
    const chunks = this.splitChunks(dto.content);

    // Gerar embeddings e salvar
    const saved = await Promise.all(
      chunks.map(async (content, i) => {
        const embedding = await this.openai.embed(content);
        const vector = `[${embedding.join(',')}]`;

        return this.prisma.$queryRawUnsafe<{ id: string }[]>(
          `INSERT INTO "AiKnowledgeChunk"
            ("id","companyId","fileId","title","content","embedding","isActive","createdAt","updatedAt")
           VALUES
            (gen_random_uuid(), $1, $2, $3, $4, $5::vector, true, now(), now())
           RETURNING id`,
          companyId,
          file.id,
          dto.title ? `${dto.title} — parte ${i + 1}` : null,
          content,
          vector,
        );
      }),
    );

    return { fileId: file.id, chunks: saved.length };
  }

  async findAll(companyId: string) {
    return this.prisma.aiKnowledgeFile.findMany({
      where: { companyId, isActive: true },
      include: { _count: { select: { chunks: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(fileId: string, companyId: string) {
    const file = await this.prisma.aiKnowledgeFile.findFirst({
      where: { id: fileId, companyId },
    });
    if (!file) throw new NotFoundException('Arquivo não encontrado');

    await this.prisma.aiKnowledgeFile.update({
      where: { id: fileId },
      data: { isActive: false },
    });
    return { deleted: true };
  }

  // ── BUSCA SEMÂNTICA ───────────────────────────────────────────────

  async search(query: string, companyId: string, topK = TOP_K): Promise<string[]> {
    const embedding = await this.openai.embed(query);
    const vector = `[${embedding.join(',')}]`;

    const rows = await this.prisma.$queryRawUnsafe<{ content: string }[]>(
      `SELECT c.content
       FROM "AiKnowledgeChunk" c
       JOIN "AiKnowledgeFile" f ON f.id = c."fileId"
       WHERE c."companyId" = $1
         AND c."isActive" = true
         AND f."isActive" = true
         AND c.embedding IS NOT NULL
       ORDER BY c.embedding <=> $2::vector
       LIMIT $3`,
      companyId,
      vector,
      topK,
    );

    return rows.map((r) => r.content);
  }

  // ── UTILS ─────────────────────────────────────────────────────────

  private splitChunks(text: string): string[] {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + CHUNK_SIZE, text.length);
      chunks.push(text.slice(start, end).trim());
      start += CHUNK_SIZE - CHUNK_OVERLAP;
    }
    return chunks.filter(Boolean);
  }
}
