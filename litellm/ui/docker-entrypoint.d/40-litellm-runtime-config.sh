#!/bin/sh
set -eu

runtime_dir=/tmp/litellm-ui
runtime_file=$runtime_dir/runtime-config.json
rm -f "$runtime_file" 2>/dev/null || true

newline='
'

valid_url() {
  case "$1" in
    *"$newline"*) return 1 ;;
  esac
  printf '%s\n' "$1" | grep -Eq '^https?://[^"\\ ]+$'
}

strip_trailing_slashes() {
  value=$1
  while [ "${value%/}" != "$value" ]; do
    value=${value%/}
  done
  printf '%s' "$value"
}

backend_url=
cockpit_url=
json='{'

if [ "${LITELLM_BACKEND_URL+x}" != "" ]; then
  if ! valid_url "$LITELLM_BACKEND_URL"; then
    printf '%s\n' 'WARN: ignoring invalid LITELLM_BACKEND_URL' >&2
  else
    backend_url=$(strip_trailing_slashes "$LITELLM_BACKEND_URL")
    json="$json\"backend_url\":\"$backend_url\""
  fi
fi

if [ "${COCKPIT_URL+x}" != "" ]; then
  if ! valid_url "$COCKPIT_URL"; then
    printf '%s\n' 'WARN: ignoring invalid COCKPIT_URL' >&2
  else
    cockpit_url=$(strip_trailing_slashes "$COCKPIT_URL")
    if [ -n "$backend_url" ]; then json="$json,"; fi
    json="$json\"cockpit_url\":\"$cockpit_url\""
  fi
fi

if [ -z "$backend_url" ] && [ -z "$cockpit_url" ]; then
  exit 0
fi

json="$json}"
mkdir -p "$runtime_dir"
printf '%s\n' "$json" > "$runtime_file"
