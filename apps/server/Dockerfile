# app, collab, worker and migrate: one image, started with different commands.
# Build it from the root: docker build --file apps/server/Dockerfile .

FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /repo
ENV CI=true
# Only what the installation needs, so that Docker can reuse it when code changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
# The version of pnpm is in package.json, where hadolint can't see it.
# hadolint ignore=DL3016
RUN npm install --global "$(node -p 'require("./package.json").packageManager')" \
  && pnpm install --frozen-lockfile --filter palimpsa --filter "@palimpsa/server..."
COPY . .
# `--legacy` copies packages/shared instead of linking to it. Then this removes
# what never runs, such as the tests and types that come with packages.
RUN pnpm --filter "@palimpsa/server..." run build \
  && pnpm --filter @palimpsa/server --prod deploy --legacy /app \
  && find /app/node_modules -type d \( -name test -o -name tests -o -name __tests__ \) -prune -exec rm -r {} + \
  && find /app/node_modules -type f -regextype posix-extended \
    -regex '.*(\.[cm]?tsx?|\.test\.[a-z]+|\.map)' -delete

FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e
# npm isn't used here, and its packages can have security problems too.
RUN rm -r /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app ./
# The user `node`.
USER 1000:1000
EXPOSE 3000
CMD ["node", "dist/app.js"]
