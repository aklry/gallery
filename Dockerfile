FROM node:22-bookworm AS workspace
WORKDIR /app
RUN npm install --global pnpm@9.12.1
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
# The root prepare hook only sets up Git hooks for local development.
RUN npm pkg delete scripts.prepare

FROM workspace AS web-build
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
ARG VITE_APP_ALIYUN_CAPTCHA_SCENE_ID
ARG VITE_APP_ALIYUN_CAPTCHA_PREFIX
ENV VITE_APP_BASE_URL="" VITE_APP_API_BASE_URL=/api/v1
RUN pnpm -C apps/web build

FROM nginx:stable-alpine AS web
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY docker/gallery-api.conf /etc/nginx/snippets/gallery-api.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html

FROM workspace AS server-base
COPY server/package.json server/
COPY server/prisma server/prisma

FROM server-base AS server-build
RUN pnpm install --frozen-lockfile && pnpm -C server generate:db
COPY server server
RUN pnpm -C server build

FROM server-base AS server-deps
RUN pnpm install --prod --frozen-lockfile && pnpm -C server generate:db

FROM node:22-bookworm-slim AS api
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/server
ENV NODE_ENV=production
COPY --from=server-deps /app/node_modules /app/node_modules
COPY --from=server-deps /app/server/node_modules ./node_modules
COPY --from=server-base /app/server/prisma ./prisma
COPY --from=server-build /app/server/dist ./dist
RUN mkdir logs && chown node:node logs
USER node
EXPOSE 3000
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
