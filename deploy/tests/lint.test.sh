#!/usr/bin/env bash
# Checks every Dockerfile and shell script in the repository, also new ones that
# aren't committed yet. Needs only git and Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."
source deploy/tests/helpers.sh

repository_files() {
  git ls-files --cached --others --exclude-standard | while IFS= read -r file; do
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
    case $file in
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
