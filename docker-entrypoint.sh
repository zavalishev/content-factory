#!/bin/sh
set -e

echo "==> Creating database schema..."
npx prisma db push --skip-generate

echo "==> Seeding database (skips existing records)..."
node prisma/seed.mjs

echo "==> Starting server..."
exec node server.js
