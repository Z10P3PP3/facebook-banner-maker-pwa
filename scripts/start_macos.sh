#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${PORT:-4174}"
URL="http://127.0.0.1:${PORT}"
PID_FILE="${TMPDIR:-/tmp}/facebook-banner-maker-pwa-${PORT}.pid"

is_running() {
  [[ -f "$PID_FILE" ]] || return 1
  local pid
  pid="$(cat "$PID_FILE" 2>/dev/null || true)"
  [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

port_responds() {
  python3 - "$PORT" <<'PY'
import socket
import sys

port = int(sys.argv[1])
with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
    sock.settimeout(0.25)
    raise SystemExit(0 if sock.connect_ex(("127.0.0.1", port)) == 0 else 1)
PY
}

if ! is_running && ! port_responds; then
  cd "$APP_DIR"
  python3 -m http.server "$PORT" --bind 127.0.0.1 >/tmp/facebook-banner-maker-pwa.log 2>&1 &
  echo "$!" > "$PID_FILE"
fi

open "$URL"

echo "Facebook Banner Maker PWA avviata su ${URL}"
echo "Log: /tmp/facebook-banner-maker-pwa.log"
