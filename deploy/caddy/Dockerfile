# Caddy with the Hetzner DNS plugin.
# Build it with: docker build deploy/caddy

# Go can build for another processor, which is much faster than imitating one.
FROM --platform=$BUILDPLATFORM golang:1.27.5-trixie@sha256:9e90ede802d84ae4c908cea5ebd9751386bd5c925d94e51c45b38844341e4e50 AS build
WORKDIR /src
COPY go.mod go.sum main.go ./
ARG TARGETOS TARGETARCH
# Docker keeps the downloads for the next build.
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
  CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
  go build -mod=readonly -trimpath -ldflags="-s -w" -o /out/caddy . \
  && mkdir -p /out/config /out/data

# Looks for known problems in the code that Caddy uses. Only runs when asked:
# docker build --target govulncheck --no-cache-filter govulncheck --output type=cacheonly deploy/caddy
FROM build AS govulncheck
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
  go tool govulncheck ./...

FROM gcr.io/distroless/static-debian13:nonroot@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5
COPY --from=build /out/caddy /usr/bin/caddy
# Certificates go to /data/caddy.
COPY --from=build --chown=65532:65532 /out/config /config
COPY --from=build --chown=65532:65532 /out/data /data
ENV XDG_CONFIG_HOME=/config XDG_DATA_HOME=/data
# The user `nonroot`.
USER 65532:65532
# Not 80 and 443: ports below 1024 need an extra right.
EXPOSE 8080 8443
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
