# PostgreSQL with pgBackRest for the backups.
# Build it with: docker build deploy/postgres

FROM postgres:18.7-trixie@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579
# gosu is only for images that start as root, and pgxs is for building extensions.
RUN apt-get update \
  && apt-get install --yes --no-install-recommends pgbackrest=2.60.2-1.pgdg13+1 \
  && rm -rf /var/lib/apt/lists/* /usr/local/bin/gosu \
    /usr/lib/postgresql/18/lib/pgxs
COPY postgresql.conf /etc/postgresql/postgresql.conf
COPY --chmod=0755 entrypoint-guard.sh /usr/local/bin/entrypoint-guard.sh
# The user `postgres`.
USER 999:999
ENTRYPOINT ["entrypoint-guard.sh"]
CMD ["postgres", "-c", "config_file=/etc/postgresql/postgresql.conf"]
