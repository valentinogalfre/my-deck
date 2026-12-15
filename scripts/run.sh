#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

NODE_BIN=""
if [[ -d "$HOME/.nvm/versions/node" ]]; then
  NODE_BIN="$(ls -d "$HOME/.nvm/versions/node"/*/bin/node 2>/dev/null | tail -1 || true)"
fi
if [[ -z "$NODE_BIN" ]]; then
  NODE_BIN="$(command -v node || true)"
fi
if [[ -z "$NODE_BIN" ]]; then
  echo "no encontré node" >&2
  exit 1
fi

# Enchufada, la Mac no se duerme por inactividad mientras el panel vive.
# Cerrar la tapa igual la duerme.
exec /usr/bin/caffeinate -is "$NODE_BIN" server/index.mjs
