# syntax=docker/dockerfile:1
# check=error=true

FROM node:26-trixie-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS base
WORKDIR /app
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* 
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

FROM base AS dev
COPY --chown=1000:1000 ./src ./src
USER 1000
CMD ["node", "--watch", "src/server.ts"]

FROM base AS prod
ENV NODE_ENV=production
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY ./src ./src
USER 1000
LABEL org.opencontainers.image.source="https://github.com/stefbisti/palimpsa"
CMD ["node", "src/server.ts"]

