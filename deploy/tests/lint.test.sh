#!/usr/bin/env bash
# Checks every Dockerfile and shell script in the repository, also new ones that
# aren't committed yet. Needs only git and Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."
source deploy/tests/helpers.sh

repository_files() {
  git -c core.quotePath=false ls-files --cached --others --exclude-standard | while IFS= read -r file; do
    # A deleted file is listed until the deletion is committed.
    if [ -f "$file" ]; then printf '%s\n' "$file"; fi
  done
}

dockerfiles() {
  repository_files | grep -E '(^|/)(Dockerfile(\.[^/]*)?|[^/]*\.[Dd]ockerfile)$' || true
}

# Also finds scripts without an extension, by their first line.
shell_scripts() {
  local first_line
  repository_files | while IFS= read -r file; do
    case ${file##*/} in
      *.sh | *.bash) printf '%s\n' "$file" ;;
      *.*) ;;
      *)
        first_line=$(head -n 1 "$file" | tr -d '\0')
        if [[ $first_line =~ ^#!.*[/\ ](ba|da)?sh(\ |$) ]]; then
          printf '%s\n' "$file"
        fi
        ;;
    esac
  done
}

lint_dockerfile() {
  docker run --rm -i --network none "$(tool_image hadolint)" \
    hadolint --failure-threshold style - <"$1"
}

# SC1091: it can't follow `source`, because it only sees one file.
lint_script() {
  docker run --rm -i --network none "$(tool_image shellcheck)" \
    --exclude SC1091 - <"$1"
}

# Tries names that are easy to miss, in a repository made for it.
finds_every_kind_of_name() {
  local repository found file result=0
  repository=$(mktemp -d)
  git init --quiet "$repository"
  mkdir -p "$repository/.husky" "$repository/a.b"
  for file in .husky/pre-commit a.b/run é.sh tool; do
    printf '#!/usr/bin/env bash\n' >"$repository/$file"
  done
  printf '#!/usr/bin/env node\n' >"$repository/node-script"
  touch "$repository/a.b/Dockerfile" "$repository/Dockerfile.dev" "$repository/web.Dockerfile"
  found=$(cd "$repository" && dockerfiles && shell_scripts) || result=1
  for file in a.b/Dockerfile Dockerfile.dev web.Dockerfile .husky/pre-commit a.b/run é.sh tool; do
    grep -qxF "$file" <<<"$found" || { echo "not found: $file" && result=1; }
  done
  [ "$(wc -l <<<"$found")" -eq 7 ] || { echo "found: $found" && result=1; }
  rm -rf "$repository"
  return "$result"
}

check "finds files with unusual names" finds_every_kind_of_name
dockerfiles=$(dockerfiles)
scripts=$(shell_scripts)
check "finds Dockerfiles" test -n "$dockerfiles"
check "finds shell scripts" test -n "$scripts"

while IFS= read -r file <&3; do
  check "hadolint: $file" lint_dockerfile "$file"
done 3<<<"$dockerfiles"

while IFS= read -r file <&3; do
  check "shellcheck: $file" lint_script "$file"
done 3<<<"$scripts"

finish
