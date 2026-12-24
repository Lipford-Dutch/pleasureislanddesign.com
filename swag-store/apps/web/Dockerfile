# syntax=docker/dockerfile:1.7
# Multi-stage, non-root, read-only-rootfs friendly. Build context: apps/web
ARG NODE_IMAGE=node:22-bookworm-slim

FROM ${NODE_IMAGE} AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- deps: exact lockfile install, no lifecycle scripts from third-party packages
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund \
 && npm rebuild @prisma/engines prisma --ignore-scripts=false

# ---- build
FROM deps AS build
COPY . .
RUN npx prisma generate && npx next build

# ---- tools: migrations, seed, create-admin, cron jobs (has dev deps + source; never exposed)
FROM build AS tools
USER node
CMD ["npm", "run", "db:migrate"]

# ---- runtime: standalone server only
FROM base AS runner
# The server runs on `node` alone. Dropping the package managers removes their bundled
# dependencies (and advisories) from production, and apt-get upgrade picks up OS fixes.
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
 && rm -rf /usr/local/lib/node_modules /opt/yarn* /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
