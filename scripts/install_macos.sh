#!/usr/bin/env bash
set -euo pipefail

SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$SOURCE_DIR/.." && pwd)"
APP_NAME="${APP_NAME:-Facebook Banner Maker}"
DEST_DIR="${DEST_DIR:-$HOME/Applications}"
PORT="${PORT:-4174}"
APP_BUNDLE="${DEST_DIR}/${APP_NAME}.app"
CONTENTS_DIR="${APP_BUNDLE}/Contents"
MACOS_DIR="${CONTENTS_DIR}/MacOS"
RESOURCES_DIR="${CONTENTS_DIR}/Resources"
PAYLOAD_DIR="${RESOURCES_DIR}/app"
ICON_SOURCE="${REPO_DIR}/facebook-banner-maker-python-v0.7/assets/app-icon.icns"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Errore: python3 non trovato. Installa Python 3 e riprova." >&2
  exit 1
fi

if [[ ! -f "$ICON_SOURCE" ]]; then
  echo "Errore: icona non trovata: $ICON_SOURCE" >&2
  exit 1
fi

mkdir -p "$MACOS_DIR" "$RESOURCES_DIR" "$PAYLOAD_DIR"
rm -rf "$PAYLOAD_DIR"
mkdir -p "$PAYLOAD_DIR"

cp -R "$SOURCE_DIR/index.html" \
      "$SOURCE_DIR/manifest.webmanifest" \
      "$SOURCE_DIR/sw.js" \
      "$SOURCE_DIR/static" \
      "$SOURCE_DIR/assets" \
      "$PAYLOAD_DIR/"
cp "$ICON_SOURCE" "$RESOURCES_DIR/app-icon.icns"

cat > "${CONTENTS_DIR}/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>it</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleExecutable</key>
  <string>${APP_NAME}</string>
  <key>CFBundleIconFile</key>
  <string>app-icon</string>
  <key>CFBundleIdentifier</key>
  <string>com.peppeapps.facebook-banner-maker.pwa</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>${APP_NAME}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>10.15</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

cat > "${MACOS_DIR}/${APP_NAME}" <<LAUNCHER
#!/usr/bin/env bash
set -euo pipefail

APP_ROOT="\$(cd "\$(dirname "\${BASH_SOURCE[0]}")/../Resources/app" && pwd)"
PORT="\${PORT:-${PORT}}"
URL="http://127.0.0.1:\${PORT}"
PID_FILE="\${TMPDIR:-/tmp}/facebook-banner-maker-pwa-\${PORT}.pid"
LOG_FILE="\${TMPDIR:-/tmp}/facebook-banner-maker-pwa.log"

is_running() {
  [[ -f "\$PID_FILE" ]] || return 1
  local pid
  pid="\$(cat "\$PID_FILE" 2>/dev/null || true)"
  [[ -n "\$pid" ]] && kill -0 "\$pid" 2>/dev/null
}

port_responds() {
  python3 - "\$PORT" <<'PY'
import socket
import sys

port = int(sys.argv[1])
with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
    sock.settimeout(0.25)
    raise SystemExit(0 if sock.connect_ex(("127.0.0.1", port)) == 0 else 1)
PY
}

if ! is_running && ! port_responds; then
  cd "\$APP_ROOT"
  python3 -m http.server "\$PORT" --bind 127.0.0.1 >"\$LOG_FILE" 2>&1 &
  echo "\$!" > "\$PID_FILE"
fi

open "\$URL"
LAUNCHER

chmod +x "${MACOS_DIR}/${APP_NAME}"

echo "Installata: ${APP_BUNDLE}"
echo "Aprila da Finder, Launchpad, Spotlight oppure con:"
echo "open \"${APP_BUNDLE}\""
