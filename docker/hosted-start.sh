#!/bin/sh
# Start sequence for one-container hosting without a separate migration step (e.g. Render free plan):
# migrations → initial data (idempotent) → first owner from ADMIN_EMAIL/ADMIN_PASSWORD (only if no users)
# → server with page refresh from the database (docker/entrypoint.sh).
set -e
npx prisma migrate deploy
npx prisma db seed
npx tsx scripts/bootstrap-admin.ts
START_CMD="npx next start -p ${PORT:-3000} -H 0.0.0.0" exec sh docker/entrypoint.sh
