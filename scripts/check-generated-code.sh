#!/bin/sh
set -eu

readonly GENERATED_DIRECTORIES="backend/openapi frontend/src/api/generated"
readonly COMMITTED="$(mktemp -d)"

trap 'rm -rf "$COMMITTED"' EXIT

copy_generated_code() {
  for directory in $GENERATED_DIRECTORIES; do
    mkdir -p "$COMMITTED/$directory"
    cp -R "$directory/." "$COMMITTED/$directory"
  done
}

generated_code_is_current() {
  for directory in $GENERATED_DIRECTORIES; do
    diff -r "$COMMITTED/$directory" "$directory" >&2 || return 1
  done
}

copy_generated_code
npm run generate

if ! generated_code_is_current; then
  echo "Generated code was out of date. npm run generate has updated it: review and commit the changes." >&2
  exit 1
fi
