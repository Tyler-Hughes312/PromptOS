FROM node:22-slim

RUN apt-get update && apt-get install -y \
  chromium \
  fonts-liberation \
  --no-install-recommends \
  && rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/

RUN corepack enable && pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @promptos/shared build && pnpm --filter @promptos/api build

EXPOSE 3001
CMD ["pnpm", "--filter", "@promptos/api", "start"]
