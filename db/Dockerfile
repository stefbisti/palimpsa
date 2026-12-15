# syntax=docker/dockerfile:1
# check=error=true
FROM ghcr.io/amacneil/dbmate:2@sha256:cf738768465232029c7f74bf0512f8e7d3a50e074ee59dcdc36843b5916b46a4
RUN apk upgrade --no-cache
WORKDIR /app
COPY ./migrations/ ./db/migrations
ENV DBMATE_NO_DUMP_SCHEMA=true
USER 1000:1000
LABEL org.opencontainers.image.source="https://github.com/stefbisti/palimpsa"
CMD ["up"]
