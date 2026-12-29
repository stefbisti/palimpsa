#!/usr/bin/env bash
# Starts PostgreSQL only if the data volume is really there. If the disk isn't
# mounted after a reboot, Docker offers an empty folder instead, and PostgreSQL
# would quietly create a new, empty database in it.
set -euo pipefail

# The whole data volume, mounted read-only. The marker is made with the volume.
marker=/palimpsa-data/.palimpsa-volume
data=/var/lib/postgresql

refuse() {
  echo "PostgreSQL doesn't start: the data volume is not mounted. $1" >&2
  exit 1
}

# Only for laptops, where the data is on an ordinary Docker volume.
if [ "${PALIMPSA_ALLOW_UNMARKED_VOLUME:-}" != 1 ]; then
  [ -f "$marker" ] || refuse "The file $marker is missing."
  [ "$(stat -c %d "$marker")" = "$(stat -c %d "$data")" ] ||
    refuse "$data is on another disk than $marker."
fi

exec docker-entrypoint.sh "$@"
