#!/bin/bash
# =================================================================
# github-setup.sh
# Cria o repo no GitHub, inicializa git e faz push de tudo.
# Uso: bash github-setup.sh
# =================================================================

set -e

GH_TOKEN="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"
REPO_NAME="galpao-saas"
BLUE='\033[0;34m'; GREEN='\033[0;32m'; RED='\033[0;31m'; NC='\033[0m'
log()  { echo -e "${BLUE}[setup]${NC} $1"; }
ok()   { echo -e "${GREEN}[ok]${NC} $1"; }
fail() { echo -e "${RED}[erro]${NC} $1"; exit 1; }

# ── 1. Verificar dependências ─────────────────────────────────────
command -v git  >/dev/null 2>&1 || fail "git não encontrado"
command -v curl >/dev/null 2>&1 || fail "curl não encontrado"

# ── 2. Descobrir usuário GitHub ───────────────────────────────────
log "Identificando usuário GitHub..."
GH_USER=$(curl -sf \
  -H "Authorization: token $GH_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/user | python3 -c "import sys,json; print(json.load(sys.stdin)['login'])")

ok "Usuário: $GH_USER"

# ── 3. Criar repositório privado no GitHub ────────────────────────
log "Criando repositório $REPO_NAME..."
HTTP=$(curl -s -o /tmp/gh_create.json -w "%{http_code}" \
  -X POST \
  -H "Authorization: token $GH_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/user/repos \
  -d "{\"name\":\"$REPO_NAME\",\"private\":true,\"auto_init\":false}")

if [ "$HTTP" = "201" ]; then
  ok "Repositório criado: github.com/$GH_USER/$REPO_NAME"
elif [ "$HTTP" = "422" ]; then
  ok "Repositório já existe, continuando..."
else
  cat /tmp/gh_create.json
  fail "Erro ao criar repositório (HTTP $HTTP)"
fi

# ── 4. Inicializar git ────────────────────────────────────────────
log "Inicializando git..."
git init
git config user.email "deploy@galpao-saas"
git config user.name "GalpãoSaaS"

# ── 5. Criar .gitignore mínimo se não existir ─────────────────────
if [ ! -f ".gitignore" ]; then
cat > .gitignore << 'EOF'
node_modules
.next
dist
.turbo
.env
.env.local
.env.production
nginx/certs/
*.log
.DS_Store
EOF
fi

# ── 6. Commit inicial ─────────────────────────────────────────────
log "Criando commit inicial..."
git add .
git commit -m "chore: initial commit — GalpãoSaaS MVP"

# ── 7. Push ───────────────────────────────────────────────────────
log "Fazendo push para o GitHub..."
git branch -M main
git remote remove origin 2>/dev/null || true
git remote add origin "https://$GH_TOKEN@github.com/$GH_USER/$REPO_NAME.git"
git push -u origin main

# ── 8. Remover token da remote (segurança) ────────────────────────
git remote set-url origin "https://github.com/$GH_USER/$REPO_NAME.git"

# ── Resumo ────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Fase 1 concluída!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "  Repositório: https://github.com/$GH_USER/$REPO_NAME"
echo ""
echo "  Próximo passo — Fase 2 (na VPS):"
echo "  git clone https://github.com/$GH_USER/$REPO_NAME.git ~/galpao-saas"
echo ""
