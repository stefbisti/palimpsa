#!/usr/bin/env bash
# Shared by the test scripts in this folder. Source it, don't run it.

# Git Bash on Windows would turn "/data" into "C:/Program Files/Git/data".
export MSYS_NO_PATHCONV=1

failures=0

# check "what should be true" command [arguments...]
check() {
  local description=$1 output
  shift
  if output=$("$@" 2>&1); then
    echo "ok    $description"
  else
    echo "FAIL  $description"
    printf '%s\n' "$output" | tail -n 40 | sed 's/^/      /'
    failures=$((failures + 1))
  fi
}

# The last line of a test script.
finish() {
  if [ "$failures" -gt 0 ]; then
    echo "failed, see the lines with FAIL"
    exit 1
  fi
  echo "all passed"
}

# The image of a tool, with its digest, from the Dockerfile next to this file.
tool_image() {
  sed -n "s/^FROM \(.*\) AS $1\$/\1/p" deploy/tests/Dockerfile
}
