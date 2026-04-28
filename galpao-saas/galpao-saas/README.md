# GalpãoSaaS

SaaS vertical para empresas que comercializam galpões de lona de alto ticket.
Atendimento via WhatsApp + qualificação de leads com IA + CRM com pipeline.

## Requisitos

- Node.js 20+
- pnpm 9+
- Docker + Docker Compose

## Setup (primeira vez)

```bash
# 1. Clonar e entrar no projeto
git clone <url> galpao-saas
cd galpao-saas

# 2. Rodar o script de setup (faz tudo de uma vez)
bash setup.sh
```

O script vai:
- Criar o `.env` a partir do `.env.example`
- Instalar dependências com pnpm
- Subir PostgreSQL (pgvector) + Redis via Docker
- Rodar a migration inicial do Prisma
- Gerar o Prisma Client

## Comandos úteis

```bash
# Containers
pnpm db:up          # subir postgres + redis
pnpm db:down        # derrubar containers
pnpm db:reset       # destruir volumes e recriar (⚠️ apaga dados)

# Prisma
pnpm db:migrate     # rodar migrations pendentes (dev)
pnpm db:studio      # abrir Prisma Studio no browser
```

## Estrutura

```
galpao-saas/
├── apps/
│   ├── api/        # NestJS + Fastify
│   └── web/        # Next.js (em breve)
├── packages/
│   └── shared/     # tipos e DTOs compartilhados
├── prisma/         # schema.prisma fica em apps/api/prisma/
└── docker-compose.yml
```

## Stack

| Camada       | Tecnologia                    |
|-------------|-------------------------------|
| Frontend    | Next.js 14 (App Router)       |
| Backend     | NestJS + Fastify adapter      |
| Banco       | PostgreSQL 16 + pgvector      |
| ORM         | Prisma 6                      |
| Cache/Filas | Redis 7 + BullMQ              |
| IA          | OpenAI Responses API          |
| Mensageria  | WhatsApp Cloud API (oficial)  |
| Infra       | Docker + Nginx + VPS Ubuntu   |
