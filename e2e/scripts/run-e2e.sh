#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
API_HEALTH_URL="${E2E_API_HEALTH_URL:-http://localhost:8000/health}"
WEB_URL="${E2E_BASE_URL:-http://localhost:5173}"
WAIT_TIMEOUT_SECONDS="${E2E_WAIT_TIMEOUT_SECONDS:-120}"

cleanup() {
  docker compose -f "$ROOT_DIR/docker-compose.yml" down -v --remove-orphans >/dev/null 2>&1 || true
}

wait_for_url() {
  local url="$1"
  local label="$2"
  local deadline=$((SECONDS + WAIT_TIMEOUT_SECONDS))

  while (( SECONDS < deadline )); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      return 0
    fi

    sleep 2
  done

  echo "Timed out after ${WAIT_TIMEOUT_SECONDS}s waiting for ${label} at ${url}" >&2
  docker compose -f "$ROOT_DIR/docker-compose.yml" ps >&2 || true
  docker compose -f "$ROOT_DIR/docker-compose.yml" logs --tail=100 >&2 || true
  return 1
}

trap cleanup EXIT

docker compose -f "$ROOT_DIR/docker-compose.yml" down -v --remove-orphans
docker compose -f "$ROOT_DIR/docker-compose.yml" up --build -d

wait_for_url "$API_HEALTH_URL" "API health endpoint"
wait_for_url "$WEB_URL" "web app"

cd "$ROOT_DIR/e2e"
pnpm test "$@"
