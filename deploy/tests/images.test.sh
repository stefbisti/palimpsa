#!/usr/bin/env bash
# Builds the four images, runs them the way the servers do, and scans them.
# Needs bash, git, curl and Docker, so it also runs in Git Bash on Windows.
# It removes everything it created, except Docker's build cache.
set -euo pipefail
cd "$(dirname "$0")/../.."
source deploy/tests/helpers.sh

run=palimpsa-test-$$
work=$(mktemp -d)
images=(server web caddy postgres)

# What compose.yaml will ask of every container (§9.4).
hardened=(--read-only --cap-drop ALL --security-opt "no-new-privileges"
  --memory 1g --pids-limit 256 --label "$run")
postgres_tmpfs=(--tmpfs "/run/postgresql:uid=999,gid=999,mode=3775" --tmpfs /tmp)

cleanup() {
  local ids
  ids=$(docker ps -aq --filter "label=$run")
  # shellcheck disable=SC2086 # one argument per id
  if [ -n "$ids" ]; then docker rm -fv $ids; fi
  ids=$(docker volume ls -q --filter "label=$run")
  # shellcheck disable=SC2086
  if [ -n "$ids" ]; then docker volume rm $ids; fi
  docker network rm "$run"
  for name in "${images[@]}"; do
    docker image rm "$(image "$name")" "$(image "$name")-amd64"
  done
  rm -rf "$work"
}

# When the test is interrupted, its groups of checks would go on without it.
stop_background() {
  local running
  running=$(jobs -p)
  [ -n "$running" ] || return 0
  # shellcheck disable=SC2086 # one argument per process
  kill $running
  wait
  # What they had already asked of Docker still happens.
  sleep 3
}
trap '{ stop_background; cleanup; } >/dev/null 2>&1 || true' EXIT

image() { echo "palimpsa-$1:$run"; }

# --- Building ---------------------------------------------------------------

# build name [more arguments of docker build...]
build() {
  local name=$1
  shift
  case $name in
    server | web) docker build "$@" --file "apps/$name/Dockerfile" . ;;
    *) docker build "$@" "deploy/$name" ;;
  esac
}

# In the background, so that all of them build at the same time.
start_build() {
  local log=$1
  shift
  (build "$@" >"$work/$log.log" 2>&1 && touch "$work/$log.built") &
}

was_built() { [ -f "$work/$1.built" ] || { cat "$work/$1.log" && false; }; }

# --- What's inside ----------------------------------------------------------

list_files() {
  local id
  id=$(docker create --label "$run" "$(image "$1")") || return 1
  docker export "$id" >"$work/$1.tar"
  tar -tf "$work/$1.tar" >"$work/$1.files"
  docker rm -v "$id" >/dev/null
  [ -s "$work/$1.files" ]
}

not_root() {
  local user
  user=$(docker image inspect --format '{{.Config.User}}' "$(image "$1")") || return 1
  echo "user: '$user'"
  case ${user%%:*} in "" | root | 0) return 1 ;; esac
}

# no_file image pattern
no_file() {
  [ -s "$work/$1.files" ] || return 1
  ! grep -E "$2" "$work/$1.files"
}

has_file() { grep -E "$2" "$work/$1.files"; }

# Every package must have the version that pnpm-lock.yaml has.
packages_are_locked() {
  local packages package bad=0
  packages=$(sed -nE 's|^app/node_modules/\.pnpm/([^/]+@[^/]+)/$|\1|p' "$work/server.files" |
    grep -v '^@palimpsa+' | sed -E 's/^(@?[^@]+@[^_(]+).*/\1/; s/\+/\//' | sort -u)
  [ -n "$packages" ] || { echo "no packages found" && return 1; }
  for package in $packages; do
    grep -qE "^  '?$package'?:" pnpm-lock.yaml ||
      { echo "not in pnpm-lock.yaml: $package" && bad=1; }
  done
  return "$bad"
}

# --- Running ----------------------------------------------------------------

# start name [arguments of docker run...]
start() {
  local name=$1
  shift
  docker run --detach --name "$run-$name" "${hardened[@]}" "$@"
}

# wait_for container command [arguments...]
# Tries the command for 60 seconds, or until the container stops.
wait_for() {
  local container=$1 end=$((SECONDS + 60))
  shift
  until "$@" >/dev/null 2>&1; do
    if [ "$SECONDS" -gt "$end" ] || ! may_be_running "$container"; then
      docker logs --tail 20 "$run-$container"
      "$@"
      return
    fi
    sleep 0.3
  done
}

may_be_running() {
  case $(docker inspect --format '{{.State.Status}}' "$run-$1" 2>/dev/null) in
    created | running) ;;
    *) return 1 ;;
  esac
}

# address container port, for example 127.0.0.1:49153
address() { docker port "$run-$1" "$2/tcp" | head -n 1; }

# answers status url [arguments of curl...]
answers() {
  local status=$1 answer
  shift
  answer=$(curl --silent --include --max-time 5 "$@") || return 1
  printf '%s\n' "$answer"
  # Only the first line: a length can also be 404.
  [[ ${answer%%$'\n'*} == "HTTP/"*" $status"* ]]
}

# answers_with pattern status url [arguments of curl...]
answers_with() {
  local pattern=$1 answer
  shift
  answer=$(answers "$@" | tr -d '\r') || return 1
  printf '%s\n' "$answer"
  grep -qiE "$pattern" <<<"$answer"
}

# From inside, because these have no port on the host.
answers_inside() {
  docker exec "$run-$1" node -e \
    'fetch(process.argv[1]).then((r) => process.exit(r.status === 204 ? 0 : 1), () => process.exit(1))' "$2"
}

stops_cleanly() {
  local code
  docker stop --timeout 20 "$run-$1" || return 1
  code=$(docker inspect --format '{{.State.ExitCode}}' "$run-$1")
  echo "exit code $code"
  docker logs --tail 5 "$run-$1"
  [ "$code" = 0 ]
}

# --- PostgreSQL -------------------------------------------------------------

new_volume() { docker volume create --label "$run" "$run-$1"; }

# postgres_args volume. Sets `args`. The volume is mounted twice, as on servers:
# as the place for the data, and to look for the marker file.
postgres_args() {
  args=("${postgres_tmpfs[@]}" --env POSTGRES_PASSWORD=test-admin --env POSTGRES_DB=palimpsa
    --volume "$run-$1:/var/lib/postgresql" --volume "$run-$1:/palimpsa-data:ro")
}

start_postgres() {
  local name=$1 volume=$2 args
  shift 2
  postgres_args "$volume"
  start "$name" "${args[@]}" "$@" "$(image postgres)"
}

# in_volume volume command [arguments...]
in_volume() {
  local volume=$1 command=$2
  shift 2
  docker run --rm --label "$run" --volume "$run-$volume:/var/lib/postgresql" \
    --entrypoint "$command" "$(image postgres)" "$@"
}

add_marker() { in_volume "$1" touch /var/lib/postgresql/.palimpsa-volume; }

volume_is_empty() {
  local found
  found=$(in_volume "$1" ls -A /var/lib/postgresql) || return 1
  echo "found: $found"
  [ -z "$found" ]
}

# refuses_to_start arguments of docker run...
refuses_to_start() {
  local output code=0
  output=$(docker run --rm "${hardened[@]}" "$@" "$(image postgres)" 2>&1) || code=$?
  printf 'exit code %s\n%s\n' "$code" "$output"
  [ "$code" -ne 0 ] && grep -q "data volume is not mounted" <<<"$output"
}

refuses_volume() {
  local args
  postgres_args "$1"
  refuses_to_start "${args[@]}"
}

refuses_other_disk() {
  local args
  postgres_args "$1"
  # A tmpfs is another disk than the one with the marker.
  refuses_to_start "${postgres_tmpfs[@]}" --env POSTGRES_PASSWORD=test-admin \
    --tmpfs "/var/lib/postgresql:uid=999,gid=999" --volume "$run-$1:/palimpsa-data:ro"
}

sql() { docker exec "$run-$1" psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d palimpsa -c "$2"; }

# Over TCP: while the image sets up a new database, it only listens on a socket.
postgres_is_ready() { docker exec "$run-$1" pg_isready -q -h 127.0.0.1; }

sql_gives() {
  local result
  result=$(sql "$1" "$2") || return 1
  echo "got: $result"
  [ "$result" = "$3" ]
}

keeps_the_row_out_of_the_log() {
  sql "$1" "CREATE TABLE private (note text PRIMARY KEY); INSERT INTO private VALUES ('s3cret-note')"
  sql "$1" "INSERT INTO private VALUES ('s3cret-note')" 2>/dev/null && return 1
  docker logs "$run-$1" 2>&1 | grep "duplicate key" >/dev/null || return 1
  ! docker logs "$run-$1" 2>&1 | grep "s3cret-note"
}

pgbackrest_is_recent() {
  local version
  version=$(docker run --rm "${hardened[@]}" --entrypoint pgbackrest "$(image postgres)" version) || return 1
  echo "$version"
  [ "$(printf '%s\n' "2.60" "${version#pgBackRest }" | sort -V | head -n 1)" = "2.60" ]
}

# --- Web --------------------------------------------------------------------

caches_every_asset() {
  local url=$1 file files
  files=$(sed -nE 's|^www(/assets/.+[^/])$|\1|p' "$work/web.files")
  [ -n "$files" ] || return 1
  for file in $files; do
    answers_with '^cache-control: .*max-age=31536000' 200 "http://$url$file" --output - >/dev/null ||
      { echo "wrong: $file" && return 1; }
  done
}

# A file next to index.html needs its own line in sws.toml.
serves_every_file() {
  local url=$1 file files
  files=$(sed -nE 's|^www(/.+[^/])$|\1|p' "$work/web.files")
  [ -n "$files" ] || return 1
  tar -xf "$work/web.tar" -C "$work" www
  for file in $files; do
    curl --silent --max-time 5 "http://$url$file" | cmp - "$work/www$file" ||
      { echo "wrong: $file" && return 1; }
  done
}

# After a rollback, index.html is older than the one in the browser's cache.
sends_an_older_page_again() {
  answers 200 "http://$1/about" --header "If-Modified-Since: Fri, 01 Jan 2100 00:00:00 GMT" &&
    return 0
  # A browser only repeats the date it got, so a date that never changes is fine.
  answers_with '^last-modified: Thu, 01 Jan 1970 00:00:00 GMT' 200 "http://$1/about"
}

# --- Caddy ------------------------------------------------------------------

caddyfile='{
	admin off
	http_port 8080
	https_port 8443
	skip_install_trust
}
localhost {
	tls internal
	respond "hello from caddy"
}
'

has_hetzner_plugin() {
  docker run --rm "${hardened[@]}" "$(image caddy)" caddy list-modules >"$work/modules" || return 1
  grep '^dns.providers.hetzner$' "$work/modules"
}

# --- Scanning ---------------------------------------------------------------

start_trivy() {
  docker run --detach --name "$run-trivy" --label "$run" --entrypoint sleep \
    "$(tool_image trivy)" 1800 &&
    docker exec "$run-trivy" trivy image --quiet --download-db-only
}

# The image goes in as a file, so Trivy doesn't get access to Docker itself.
hand_to_trivy() {
  docker save "$(image "$1")" | docker exec -i "$run-trivy" sh -c "cat >/tmp/$1.tar"
}

trivy_scan() {
  local name=$1
  shift
  docker exec "$run-trivy" trivy image --quiet --input "/tmp/$name.tar" \
    --skip-db-update --cache-backend memory --exit-code 1 "$@"
}

# Trivy says that all is well if it doesn't recognise the program in the image.
finds_packages() {
  local list type
  case $1 in
    server) type=node-pkg ;;
    caddy) type=gobinary ;;
    postgres) type=debian ;;
  esac
  list=$(trivy_scan "$1" --scanners vuln --list-all-pkgs --format json --exit-code 0) || return 1
  echo "no packages of type $type"
  grep "\"Type\": \"$type\"" <<<"$list" >/dev/null
}

finds_no_vulnerability() {
  trivy_scan "$1" --scanners vuln --ignore-unfixed --severity HIGH,CRITICAL
}

# The web image holds one program, and Trivy can't see which libraries are in
# it. This scans the list of them that belongs to the version we use.
web_server_has_no_vulnerability() {
  local version list
  version=$(sed -nE 's|^FROM joseluisq/static-web-server:([0-9.]+)@.*|\1|p' apps/web/Dockerfile)
  list=https://raw.githubusercontent.com/static-web-server/static-web-server/v$version/Cargo.lock
  curl --silent --show-error --fail --location --max-time 30 "$list" |
    docker exec -i "$run-trivy" sh -c 'mkdir -p /tmp/web && cat >/tmp/web/Cargo.lock' || return 1
  docker exec "$run-trivy" trivy filesystem --quiet --skip-db-update --cache-backend memory \
    --scanners vuln --list-all-pkgs --format json /tmp/web | grep '"Packages"' >/dev/null || return 1
  docker exec "$run-trivy" trivy filesystem --quiet --skip-db-update --cache-backend memory \
    --scanners vuln --ignore-unfixed --severity HIGH,CRITICAL --exit-code 1 /tmp/web
}

finds_no_secret() {
  trivy_scan "$1" --scanners secret --image-config-scanners secret
}

# In the image that builds Caddy, each time again: the list of problems changes.
govulncheck_finds_nothing() {
  docker build --target govulncheck --no-cache-filter govulncheck \
    --output type=cacheonly deploy/caddy
}

# --- The checks -------------------------------------------------------------

check_contents() {
  for name in "${images[@]}"; do
    check "$name: doesn't run as root" not_root "$name"
    check "$name: has no .env file" no_file "$name" '(^|/)\.env(\.[^/]*)?$'
    check "$name: has no git history" no_file "$name" '(^|/)\.git(/|$)'
    check "$name: has no tests" no_file "$name" '(^|/)(tests?|__tests__)/|\.test\.[a-z]+$'
    check "$name: has no TypeScript" no_file "$name" '\.[cm]?tsx?$'
  done

  check "server: has the database migrations" has_file server '^app/dist/db/migrations/[^/]+\.sql$'
  check "server: has the locked version of every package" packages_are_locked
  check "server: has no tools for development" no_file server '/(typescript|vitest|drizzle-kit|tsx|npm)/package\.json$'
}

check_postgres_and_server() {
  docker network create --label "$run" "$run" >/dev/null

  check "postgres: has pgBackRest 2.60 or newer" pgbackrest_is_recent
  new_volume old >/dev/null
  check "postgres: refuses an empty volume without the marker" refuses_volume old
  check "postgres: left that volume empty" volume_is_empty old
  check "postgres: starts without the marker if that's allowed" \
    start_postgres local old --env PALIMPSA_ALLOW_UNMARKED_VOLUME=1
  check "postgres: is ready" wait_for local postgres_is_ready local
  check "postgres: stores a row" sql local "CREATE TABLE kept (v int); INSERT INTO kept VALUES (42)"
  check "postgres: stops cleanly" stops_cleanly local
  check "postgres: refuses an existing database without the marker" refuses_volume old
  check "postgres: refuses other values than 1 for the exception" \
    refuses_to_start --env PALIMPSA_ALLOW_UNMARKED_VOLUME=0
  check "postgres: can add the marker" add_marker old
  check "postgres: refuses when only the marker's volume is mounted" refuses_other_disk old
  check "postgres: starts with the marker and an existing database" start_postgres existing old
  check "postgres: is ready" wait_for existing postgres_is_ready existing
  check "postgres: still has the row" sql_gives existing "SELECT v FROM kept" 42

  new_volume new >/dev/null
  check "postgres: can add the marker to an empty volume" add_marker new
  check "postgres: starts with the marker and an empty volume" \
    start_postgres db new --network "$run" --network-alias postgres
  check "postgres: is ready" wait_for db postgres_is_ready db
  check "postgres: uses our settings" sql_gives db "SHOW config_file" /etc/postgresql/postgresql.conf
  check "postgres: checks its data for damage" sql_gives db "SHOW data_checksums" on
  check "postgres: asks for a password over the network" sql_gives db \
    "SELECT DISTINCT auth_method FROM pg_hba_file_rules WHERE 'all' = ANY (database) AND address = 'all'" scram-sha-256
  check "postgres: keeps the row of a refused query out of the log" keeps_the_row_out_of_the_log db

  server_env=(--network "$run" --env NODE_ENV=production --env PALIMPSA_DOMAIN=palimpsa.test
    --env DATABASE_HOST=postgres)
  check "server: migrates a new database" docker run --rm "${hardened[@]}" "${server_env[@]}" \
    --env DATABASE_ADMIN_PASSWORD=test-admin --env DB_APP_PASSWORD=test-app \
    --env DB_COLLAB_PASSWORD=test-collab --env DB_WORKER_PASSWORD=test-worker \
    --env DB_MIGRATE_PASSWORD=test-migrate "$(image server)" node dist/migrate.js
  check "server: starts app" start app "${server_env[@]}" --publish 127.0.0.1::3000 "$(image server)" node dist/app.js
  check "server: starts collab" start collab "${server_env[@]}" "$(image server)" node dist/collab.js
  check "server: starts worker" start worker "${server_env[@]}" --env EMAIL_MODE=log \
    --env BACKUPS_EXPECTED=false --env DATABASE_USER=palimpsa_worker \
    --env DATABASE_PASSWORD=test-worker "$(image server)" node dist/worker.js
  check "server: app answers" wait_for app answers_with '"status":"ok"' 200 \
    "http://$(address app 3000)/api/v1/status" --header "Host: palimpsa.test"
  check "server: collab answers" wait_for collab answers_inside collab http://127.0.0.1:3000/collab/health
  check "server: worker answers" wait_for worker answers_inside worker http://127.0.0.1:3000/healthz
  for name in app collab worker; do
    check "server: $name stops cleanly" stops_cleanly "$name"
  done
  check "postgres: stops cleanly with a used database" stops_cleanly db
}

check_web() {
  check "web: starts" start web --publish 127.0.0.1::8080 "$(image web)"
  web=$(address web 8080) || web=nowhere
  page='<div id="root">'
  check "web: serves the app at /" wait_for web answers_with "$page" 200 "http://$web/"
  check "web: serves the app at the address of a note" answers_with "$page" 200 "http://$web/happy-quiet-cheetah"
  check "web: serves the app at the address of a page" answers_with "$page" 200 "http://$web/@stefan/trips/2026.10"
  check "web: answers a HEAD request the same way" answers 200 "http://$web/happy-quiet-cheetah" --head
  check "web: asks browsers to check for a new page each time" \
    answers_with '^cache-control: no-cache' 200 "http://$web/happy-quiet-cheetah"
  check "web: sends the page again after a rollback" sends_an_older_page_again "$web"
  check "web: has browsers keep assets for a year" caches_every_asset "$web"
  check "web: serves every file" serves_every_file "$web"
  check "web: gives 404 for a missing asset" answers 404 "http://$web/assets/missing.js"
  check "web: doesn't let browsers keep that 404" \
    answers_with '^cache-control: no-cache' 404 "http://$web/assets/missing.js"
  check "web: stops cleanly" stops_cleanly web
}

check_caddy() {
  check "caddy: has the Hetzner DNS plugin" has_hetzner_plugin
  check "caddy: can be created" docker create --name "$run-caddy" -i "${hardened[@]}" \
    --tmpfs "/data:uid=65532,gid=65532" --publish 127.0.0.1::8080 --publish 127.0.0.1::8443 \
    "$(image caddy)" caddy run --config - --adapter caddyfile
  printf '%s' "$caddyfile" | docker start --attach --interactive "$run-caddy" >/dev/null 2>&1 &
  check "caddy: starts" wait_for caddy address caddy 8443
  check "caddy: serves HTTPS on 8443" wait_for caddy answers_with "hello from caddy" 200 \
    "https://localhost:$(address caddy 8443 | cut -d : -f 2)/" --insecure
  check "caddy: redirects from 8080" answers 308 "http://localhost:$(address caddy 8080 | cut -d : -f 2)/"
  check "caddy: stops cleanly" stops_cleanly caddy
}

check_scans() {
  check "trivy: is ready" was_built trivy
  for name in "${images[@]}"; do
    check "$name: can be scanned" hand_to_trivy "$name"
    if [ "$name" != web ]; then
      check "$name: Trivy recognises what's inside" finds_packages "$name"
    fi
    check "$name: no fixable high or critical problems" finds_no_vulnerability "$name"
    check "$name: no secrets" finds_no_secret "$name"
  done
  check "web: no fixable high or critical problems in its server" web_server_has_no_vulnerability
}

check_caddy_code() {
  check "caddy: govulncheck finds nothing" govulncheck_finds_nothing
}

# Runs a group of checks in the background and keeps its output for later.
start_checks() {
  ("$1" >"$work/$1.out" 2>&1 && [ "$failures" -eq 0 ] && touch "$work/$1.passed") &
}

# ----------------------------------------------------------------------------

bash deploy/tests/lint.test.sh || failures=1

for name in "${images[@]}"; do
  start_build "$name" "$name" --tag "$(image "$name")"
done
(start_trivy >"$work/trivy.log" 2>&1 && touch "$work/trivy.built") &
wait

for name in "${images[@]}"; do
  check "$name: builds" was_built "$name"
  check "$name: can list its files" list_files "$name"
done

groups=(check_contents check_postgres_and_server check_web check_caddy check_scans check_caddy_code)
for group in "${groups[@]}"; do
  start_checks "$group"
done
# The servers are x86. A Mac or a Windows laptop may not be.
if [ "$(docker version --format '{{.Server.Arch}}')" != amd64 ]; then
  for name in "${images[@]}"; do
    start_build "$name-amd64" "$name" --platform linux/amd64 --tag "$(image "$name")-amd64"
  done
fi
wait

for group in "${groups[@]}"; do
  cat "$work/$group.out"
  if [ ! -f "$work/$group.passed" ]; then failures=$((failures + 1)); fi
done
for name in "${images[@]}"; do
  if [ -f "$work/$name-amd64.log" ]; then
    check "$name: builds for the servers' processor" was_built "$name-amd64"
  fi
done

finish
