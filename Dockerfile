# =============================================================================
# HomeBase – Multi-stage Dockerfile
#
# Build stages:
#   deps     – install npm dependencies (including native rebuilds)
#   builder  – generate Prisma client + run Next.js build
#   runner   – production image
#
# Migrations are intentionally NOT run here.
# They run at container startup via entrypoint.sh so they execute against
# the live /data volume on the Synology NAS (which isn't available at build time).
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: deps – clean dependency install with native module rebuild
# -----------------------------------------------------------------------------
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts && npm rebuild better-sqlite3

# -----------------------------------------------------------------------------
# Stage 2: builder – generate Prisma client and compile Next.js
# -----------------------------------------------------------------------------
FROM node:22-alpine AS builder
RUN apk add --no-cache python3 make g++
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
# Prisma needs a DATABASE_URL at generate/build time even though the real
# database isn't available until the container starts on the NAS.
ENV DATABASE_URL="file:/data/homebase.db"

# NEXT_PUBLIC_* vars are baked into the client bundle at build time.
# Pass them in via --build-arg when running docker build.
ARG NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
ENV NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=$NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

# Generate the Prisma client (baked into the image, no write access needed at runtime)
RUN npx prisma generate

# Build Next.js (standalone output – configured in next.config.ts)
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 3: runner – production image
#
# We use node_modules from the builder stage (full install, includes the prisma
# CLI which is a devDependency but needed at runtime for `migrate deploy`).
# The total image / tar is ~300 MB which is acceptable for a home-server deploy.
# -----------------------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV TZ=Australia/Sydney

# Runtime tools:
#   su-exec  – drop privileges from root to nextjs after startup tasks
#   dcron    – lightweight cron for scheduled DB backups
#   sqlite   – sqlite3 CLI used by entrypoint to verify DB health
#   tzdata   – timezone database required for TZ env var to work on Alpine
#              (without it, Node.js date/time uses UTC internally, causing
#               cron schedules, SQLite datetime('now'), and backup timestamps
#               to all be offset from Australia/Sydney time)
COPY --from=cloudflare/cloudflared:2026.10.3 /usr/local/bin/cloudflared /usr/local/bin/cloudflared
RUN apk add --no-cache su-exec dcron sqlite tzdata \
 && cp /usr/share/zoneinfo/Australia/Sydney /etc/localtime \
 && echo "Australia/Sydney" > /etc/timezone

RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 nextjs

# Next.js standalone output.
# This includes server.js and a trimmed node_modules for bundled dependencies.
# Packages in serverExternalPackages are excluded from this bundle — they are
# served from the full node_modules we copy below instead.
COPY --from=builder /app/public                                   ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone   ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static       ./.next/static

# package.json is required by the Prisma CLI to locate prisma/schema.prisma
COPY --from=builder /app/package.json ./package.json

# Prisma schema + ALL migration files so `prisma migrate deploy` can run at startup
COPY --from=builder /app/prisma ./prisma
# Prisma 7 reads the datasource URL from prisma.config.ts (schema.prisma has no
# url) — without it `migrate deploy` fails and the container restart-loops.
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Test suite — sources + vitest config so the Admin → "Run Test Suite" panel can
# execute the full automated suite inside the container (vitest itself ships in
# the full node_modules below; tsconfig.json is needed for @/ path resolution).
# Tests run against a throwaway temp DB and never touch /data.
COPY --from=builder /app/src              ./src
COPY --from=builder /app/vitest.config.ts ./vitest.config.ts
COPY --from=builder /app/vitest.setup.ts  ./vitest.setup.ts
COPY --from=builder /app/tsconfig.json    ./tsconfig.json

# Full node_modules from builder — includes the prisma CLI (devDep) needed for
# `migrate deploy` at startup, plus all serverExternalPackages and their deps.
COPY --from=builder /app/node_modules ./node_modules

# Prisma v7+ looks for prisma_schema_build_bg.wasm at node_modules/.bin/ but it's
# actually at node_modules/prisma/build/. Create a symlink so migrate deploy works.
RUN ln -sf ../prisma/build/prisma_schema_build_bg.wasm /app/node_modules/.bin/prisma_schema_build_bg.wasm 2>/dev/null || true

# Scripts
COPY docker/entrypoint.sh         ./entrypoint.sh
COPY scripts/backup-db.sh         ./scripts/backup-db.sh
COPY scripts/restore-db.sh        ./scripts/restore-db.sh

RUN chmod +x ./entrypoint.sh \
              ./scripts/backup-db.sh \
              ./scripts/restore-db.sh

# /data is the persistent volume mount point on the NAS
RUN mkdir -p /data && chown nextjs:nodejs /data

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

ENTRYPOINT ["./entrypoint.sh"]
CMD ["node", "server.js"]
