# EchoRoom — production image (Next.js standalone server).
# Build:  docker build -t echoroom .
# Run:    see docker-compose.yml and docs/DEPLOY.md

FROM node:22-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# postinstall runs `prisma generate` (needs only the schema)
RUN npm ci

FROM deps AS build
COPY . .
# Pages are prerendered from the initial content in the code; the container refreshes them
# from the real database right after start (docker/entrypoint.sh).
ENV STANDALONE=1 BUILD_WITHOUT_DB=1 \
    DATABASE_URL=postgresql://build:build@127.0.0.1:1/build \
    APP_SECRET=build-time-placeholder-not-used-at-runtime-0000
RUN npm run build \
 && cp -r public .next/standalone/ \
 && cp -r .next/static .next/standalone/.next/

# One-off tasks: migrations, seed, creating the first admin (uses the full toolchain).
FROM deps AS tools
COPY . .
CMD ["npx", "prisma", "migrate", "deploy"]

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 UPLOAD_DIR=/data/uploads
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /data/uploads && chown -R node:node /data
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --chown=node:node docker/entrypoint.sh /entrypoint.sh
USER node
EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1
ENTRYPOINT ["/bin/sh", "/entrypoint.sh"]
