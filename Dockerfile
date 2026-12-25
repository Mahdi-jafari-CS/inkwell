# syntax=docker/dockerfile:1.7
# One Dockerfile, three small images: `web`, `collab` and `migrate`.
#   docker build --target web -t inkwell-web .

ARG NODE_VERSION=24-alpine

FROM node:${NODE_VERSION} AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo

# Install dependencies with only the manifests, so this layer is cached
# until a package.json or the lockfile changes.
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY apps/collab/package.json apps/collab/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter @inkwell/web build \
 && pnpm --filter @inkwell/collab build \
 && pnpm --filter @inkwell/db build \
 && pnpm --filter @inkwell/web build:seed

# ---------------------------------------------------------------- web
FROM node:${NODE_VERSION} AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "apps/web/server.js"]

# ------------------------------------------------------------- collab
# The collab server is bundled into a single file: no node_modules at runtime.
FROM node:${NODE_VERSION} AS collab
ENV NODE_ENV=production PORT=1234
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/collab/dist ./dist
USER node
EXPOSE 1234
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1:1234/health || exit 1
CMD ["node", "--enable-source-maps", "dist/main.mjs"]

# ------------------------------------------------------------ migrate
FROM node:${NODE_VERSION} AS migrate
ENV NODE_ENV=production MIGRATIONS_DIR=/app/migrations
WORKDIR /app
COPY --from=build /repo/packages/db/dist/migrate.mjs ./migrate.mjs
COPY --from=build /repo/packages/db/migrations ./migrations
# Optional demo data: `docker compose run --rm migrate node seed.mjs`
COPY --from=build /repo/apps/web/dist/seed.mjs ./seed.mjs
USER node
CMD ["node", "migrate.mjs"]
