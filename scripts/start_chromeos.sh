#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${PORT:-4174}"
HOST="${HOST:-127.0.0.1}"
URL="http://${HOST}:${PORT}"
PID_FILE="${TMPDIR:-/tmp}/facebook-banner-maker-pwa-${PORT}.pid"
LOG_FILE="${TMPDIR:-/tmp}/facebook-banner-maker-pwa.log"

is_running() {
  [[ -f "$PID_FILE" ]] || return 1
  local pid
  pid="$(cat "$PID_FILE" 2>/dev/null || true)"
  [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

port_responds() {
  python3 - "$HOST" "$PORT" <<'PY'
import socket
import sys

host = sys.argv[1]
port = int(sys.argv[2])
with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
    sock.settimeout(0.25)
    raise SystemExit(0 if sock.connect_ex((host, port)) == 0 else 1)
PY
}

open_url() {
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 &
    return 0
  fi

  if command -v google-chrome >/dev/null 2>&1; then
    google-chrome "$URL" >/dev/null 2>&1 &
    return 0
  fi

  if command -v chromium >/dev/null 2>&1; then
    chromium "$URL" >/dev/null 2>&1 &
    return 0
  fi

  if command -v chromium-browser >/dev/null 2>&1; then
    chromium-browser "$URL" >/dev/null 2>&1 &
    return 0
  fi

  return 1
}

if ! command -v python3 >/dev/null 2>&1; then
  echo "Errore: python3 non trovato nell'ambiente Linux di Chrome OS." >&2
  echo "Installa Python 3 con: sudo apt update && sudo apt install python3" >&2
  exit 1
fi

if ! is_running && ! port_responds; then
  cd "$APP_DIR"
  python3 -m http.server "$PORT" --bind "$HOST" >"$LOG_FILE" 2>&1 &
  echo "$!" > "$PID_FILE"
fi

if open_url; then
  echo "Facebook Banner Maker PWA avviata su ${URL}"
else
  echo "Facebook Banner Maker PWA avviata."
  echo "Apri questo indirizzo in Chrome: ${URL}"
fi

echo "Log: ${LOG_FILE}"
