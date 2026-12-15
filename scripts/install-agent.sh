#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LABEL="com.galfredev.my-deck"
AGENTS="$HOME/Library/LaunchAgents"
PLIST="$AGENTS/$LABEL.plist"
LOG="$HOME/Library/Logs/my-deck.log"
DOMAIN="gui/$(id -u)"

mkdir -p "$AGENTS" "$(dirname "$LOG")"
chmod +x "$ROOT/scripts/run.sh"

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$ROOT/scripts/run.sh</string>
  </array>
  <key>WorkingDirectory</key>
  <string>$ROOT</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>ThrottleInterval</key>
  <integer>10</integer>
  <key>StandardOutPath</key>
  <string>$LOG</string>
  <key>StandardErrorPath</key>
  <string>$LOG</string>
</dict>
</plist>
EOF

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
# Suelta el servidor que se haya prendido a mano, para no dejar dos en el puerto.
if lsof -nP -t -iTCP:4747 -sTCP:LISTEN >/dev/null 2>&1; then
  kill $(lsof -nP -t -iTCP:4747 -sTCP:LISTEN) 2>/dev/null || true
  sleep 0.4
fi
launchctl bootstrap "$DOMAIN" "$PLIST"
launchctl enable "$DOMAIN/$LABEL"
echo "agente cargado. log en $LOG"
echo "la tablet abre la URL que imprime el log (puerto 4747)"
