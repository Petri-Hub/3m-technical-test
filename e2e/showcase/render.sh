#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
API_PORT="${SHOWCASE_API_PORT:-8100}"
WEB_PORT="${SHOWCASE_WEB_PORT:-5273}"
API_URL="http://localhost:${API_PORT}"
WEB_URL="http://localhost:${WEB_PORT}"
OUT_DIR="${SHOWCASE_OUT_DIR:-$ROOT_DIR/e2e/out/helpdesk-showcase}"
WAIT_TIMEOUT_SECONDS="${SHOWCASE_WAIT_TIMEOUT_SECONDS:-60}"
RENDER_TIMEOUT_SECONDS="${SHOWCASE_RENDER_TIMEOUT_SECONDS:-900}"

TMP_DIR="$(mktemp -d /tmp/helpdesk-showcase-run.XXXXXX)"
DB_PATH="$TMP_DIR/helpdesk.db"
API_LOG="$TMP_DIR/api.log"
WEB_LOG="$TMP_DIR/web.log"
API_PID=""
WEB_PID=""

stop_process_tree() {
  local pid="$1"

  if [[ -z "$pid" ]]; then
    return 0
  fi

  pkill -TERM -P "$pid" >/dev/null 2>&1 || true
  kill -TERM "$pid" >/dev/null 2>&1 || true

  for _ in 1 2 3 4 5; do
    if ! kill -0 "$pid" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.2
  done

  pkill -KILL -P "$pid" >/dev/null 2>&1 || true
  kill -KILL "$pid" >/dev/null 2>&1 || true
}

cleanup() {
  stop_process_tree "$WEB_PID"
  stop_process_tree "$API_PID"
  rm -rf "$TMP_DIR"
}

wait_for_url() {
  local url="$1"
  local label="$2"
  local log_file="$3"
  local deadline=$((SECONDS + WAIT_TIMEOUT_SECONDS))

  while (( SECONDS < deadline )); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      return 0
    fi

    sleep 0.5
  done

  echo "Timed out after ${WAIT_TIMEOUT_SECONDS}s waiting for ${label} at ${url}" >&2
  if [[ -f "$log_file" ]]; then
    tail -n 60 "$log_file" >&2 || true
  fi
  return 1
}

render_gif() {
  local mp4_path="$1"
  local gif_path="$2"
  local palette_path="$TMP_DIR/palette.png"

  timeout 180 ffmpeg -nostdin -y -v error \
    -i "$mp4_path" \
    -vf "fps=12,scale=960:-1:flags=lanczos,palettegen=stats_mode=diff" \
    "$palette_path"

  timeout 180 ffmpeg -nostdin -y -v error \
    -i "$mp4_path" \
    -i "$palette_path" \
    -lavfi "fps=12,scale=960:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
    "$gif_path"
}

trap cleanup EXIT

export HELPDESK_DATABASE_PATH="$DB_PATH"
export HELPDESK_FRONTEND_ORIGIN="$WEB_URL"
export HELPDESK_COOKIE_SECURE="false"
export HELPDESK_DEMO_MODE="true"
export HELPDESK_SESSION_SECRET="${HELPDESK_SESSION_SECRET:-local-dev-not-for-production}"
export HELPDESK_FORWARDED_ALLOW_IPS="127.0.0.1"

export VITE_API_URL="$API_URL"
export VITE_DEMO_MODE="true"

(
  cd "$ROOT_DIR/api"
  timeout 60 uv run python -m helpdesk.startup
) >"$API_LOG" 2>&1

(
  cd "$ROOT_DIR/api"
  exec uv run uvicorn helpdesk.main:create_app \
    --factory \
    --host 127.0.0.1 \
    --port "$API_PORT" \
    --proxy-headers \
    --forwarded-allow-ips "$HELPDESK_FORWARDED_ALLOW_IPS"
) >>"$API_LOG" 2>&1 &
API_PID=$!

(
  cd "$ROOT_DIR/web"
  exec pnpm exec vite --host localhost --port "$WEB_PORT" --strictPort
) >"$WEB_LOG" 2>&1 &
WEB_PID=$!

wait_for_url "http://127.0.0.1:${API_PORT}/health" "API health endpoint" "$API_LOG"
wait_for_url "$WEB_URL" "web app" "$WEB_LOG"

mkdir -p "$OUT_DIR"

(
  cd "$ROOT_DIR/e2e"
  SHOWCASE_BASE_URL="$WEB_URL" \
    timeout "$RENDER_TIMEOUT_SECONDS" \
    pnpm exec demoreel run showcase/helpdesk.scenario.ts --out "$OUT_DIR" "$@"
)

MP4_PATH="$OUT_DIR/helpdesk-showcase.mp4"
GIF_PATH="$OUT_DIR/helpdesk-showcase.gif"

if [[ -f "$MP4_PATH" ]]; then
  render_gif "$MP4_PATH" "$GIF_PATH"
fi
