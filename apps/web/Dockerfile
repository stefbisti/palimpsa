# The built web app and a small server for its files.
# Build it from the root: docker build --file apps/web/Dockerfile .

# The result is the same for every processor, so build it on this machine's own.
FROM --platform=$BUILDPLATFORM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /repo
ENV CI=true
# Only what the installation needs, so that Docker can reuse it when code changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
# The version of pnpm is in package.json, where hadolint can't see it.
# hadolint ignore=DL3016
RUN npm install --global "$(node -p 'require("./package.json").packageManager')" \
  && pnpm install --frozen-lockfile --filter palimpsa --filter "@palimpsa/web..."
COPY . .
RUN pnpm --filter "@palimpsa/web..." run build

# Only the server itself: no shell, no Linux packages to keep up to date.
FROM joseluisq/static-web-server:2.44.4@sha256:9816c7236b4ff2b591f0866870943efd56887803bf6fd4e7d7195790933b58d9
COPY apps/web/sws.toml /etc/sws.toml
# Not /public, which has the server's own example page.
COPY --from=build /repo/apps/web/dist /www
ENV SERVER_CONFIG_FILE=/etc/sws.toml
USER 65532:65532
EXPOSE 8080
