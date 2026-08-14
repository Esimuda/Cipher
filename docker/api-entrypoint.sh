#!/bin/sh
set -eu

echo "[cipher-api] applying prisma migrationsâ€¦"
cd /app/packages/db
npx prisma migrate deploy

echo "[cipher-api] startingâ€¦"
cd /app
exec node apps/api/dist/index.js
