#!/bin/bash
# =================================================================
# setup.sh — Configura o ambiente de desenvolvimento do GalpãoSaaS
# Rode uma vez após clonar o repositório: bash setup.sh
# =================================================================

set -e  # para se qualquer comando falhar

BLUE='\033[0;34m'
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${BLUE}[setup]${NC} $1"; }
ok()   { echo -e "${GREEN}[ok]${NC} $1"; }
fail() { echo -e "${RED}[erro]${NC} $1"; exit 1; }

# -----------------------------------------------------------------
# 1. Verificar dependências
# -----------------------------------------------------------------
log "Verificando dependências..."

command -v docker  >/dev/null 2>&1 || fail "Docker não encontrado. Instale em https://docs.docker.com/get-docker/"
command -v node    >/dev/null 2>&1 || fail "Node.js não encontrado. Use Node 20+."
command -v pnpm    >/dev/null 2>&1 || { log "Instalando pnpm..."; npm install -g pnpm; }

ok "Docker: $(docker --version)"
ok "Node:   $(node --version)"
ok "pnpm:   $(pnpm --version)"

# -----------------------------------------------------------------
# 2. Criar .env a partir do .env.example
# -----------------------------------------------------------------
if [ ! -f ".env" ]; then
  log "Criando .env a partir do .env.example..."
  cp .env.example .env
  ok ".env criado. Revise as variáveis antes de rodar em produção."
else
  ok ".env já existe, pulando."
fi

# -----------------------------------------------------------------
# 3. Instalar dependências
# -----------------------------------------------------------------
log "Instalando dependências com pnpm..."
pnpm install
ok "Dependências instaladas."

# -----------------------------------------------------------------
# 4. Subir containers
# -----------------------------------------------------------------
log "Subindo PostgreSQL (pgvector) e Redis..."
docker compose up -d

log "Aguardando o Postgres ficar pronto..."
until docker compose exec postgres pg_isready -U galpao -d galpao_dev >/dev/null 2>&1; do
  echo -n "."
  sleep 1
done
echo ""
ok "PostgreSQL pronto."

until docker compose exec redis redis-cli ping >/dev/null 2>&1; do
  echo -n "."
  sleep 1
done
ok "Redis pronto."

# -----------------------------------------------------------------
# 5. Rodar a migration inicial
# -----------------------------------------------------------------
log "Rodando primeira migration do Prisma..."
pnpm --filter api exec prisma migrate dev --name init
ok "Migration aplicada."

# -----------------------------------------------------------------
# 6. Gerar o Prisma Client
# -----------------------------------------------------------------
log "Gerando Prisma Client..."
pnpm --filter api exec prisma generate
ok "Prisma Client gerado."

# -----------------------------------------------------------------
# Resumo
# -----------------------------------------------------------------
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Ambiente pronto!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "  Postgres:      localhost:5432"
echo "  Redis:         localhost:6379"
echo "  Prisma Studio: pnpm db:studio"
echo ""
echo "  Próximo passo: implementar a API (Etapa 2)"
echo ""
