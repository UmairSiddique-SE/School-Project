# Multi-stage production build for SchoolOS NestJS Backend
FROM node:20-alpine AS builder

WORKDIR /app

# Install OpenSSL for Prisma
RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

COPY . .

RUN npx prisma generate
RUN npm run build

# Runner stage
FROM node:20-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat curl

ENV NODE_ENV=production
ENV PORT=3000
# Production migrations are opt-in until the existing database migration history is safely baselined.
ENV RUN_PRISMA_MIGRATIONS=false
# Staging-only: sync the Prisma schema into its dedicated empty staging database.
ENV RUN_PRISMA_DB_PUSH=false

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci --only=production

COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
RUN node node_modules/prisma/build/index.js generate

COPY --from=builder /app/dist ./dist

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

# Keep the API bootable while migration history is reconciled separately.
# Set RUN_PRISMA_MIGRATIONS=true only for an explicitly approved migration release.
CMD ["sh", "-c", "if [ \"$RUN_PRISMA_DB_PUSH\" = \"true\" ]; then echo 'Syncing Prisma schema for isolated staging database'; node node_modules/prisma/build/index.js db push || exit $?; fi; if [ \"$RUN_PRISMA_MIGRATIONS\" = \"true\" ]; then echo 'Running Prisma migrations'; node node_modules/prisma/build/index.js migrate deploy || exit $?; else echo 'Skipping automatic Prisma migrations (RUN_PRISMA_MIGRATIONS is not true)'; fi; exec node dist/main"]
