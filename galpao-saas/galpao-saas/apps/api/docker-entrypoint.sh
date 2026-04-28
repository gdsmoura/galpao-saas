#!/bin/sh
set -e

echo "[entrypoint] Rodando migrations..."
node_modules/.bin/prisma migrate deploy --schema=./prisma/schema.prisma

echo "[entrypoint] Iniciando API..."
exec node dist/main
