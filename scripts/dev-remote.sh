#!/usr/bin/env bash
# Startet den lokalen Worker (wrangler dev) neu, erreichbar im Tailnet.
# Nutzung: scripts/dev-remote.sh [start|stop|status]   (Standard: start = Neustart)
# Standard: HTTPS über tailscale serve (nötig für Mikrofon und Service Worker).
#   Einmalig vorher: sudo tailscale set --operator=$USER
# MODE=http: direkt per HTTP an der Tailscale-IP (BIND=0.0.0.0 für alle Interfaces).
set -euo pipefail
cd "$(dirname "$0")/.."

PORT=${PORT:-8732}
HTTPS_PORT=${HTTPS_PORT:-8444}
MODE=${MODE:-https}
if [[ $MODE == https ]]; then
  BIND=127.0.0.1
else
  BIND=${BIND:-$(tailscale ip -4 2>/dev/null | head -1)}
  BIND=${BIND:-0.0.0.0}
fi
PIDFILE=.wrangler/dev-remote.pid
LOG=.wrangler/dev-remote.log
mkdir -p .wrangler

host() { tailscale status --self --json 2>/dev/null | sed -n 's/.*"DNSName": *"\([^"]*\)\.".*/\1/p' | head -1; }
probe() { [[ $BIND == 0.0.0.0 ]] && echo 127.0.0.1 || echo "$BIND"; }
up() { curl -sf -o /dev/null "http://$(probe):$PORT/"; }

stop() {
  if [[ -f $PIDFILE ]]; then
    kill -- "-$(cat "$PIDFILE")" 2>/dev/null || true
    rm -f "$PIDFILE"
  fi
  # Auch von Hand gestartete Server auf dem Port beenden (wrangler samt workerd).
  pkill -f "[w]rangler dev --port $PORT( |$)" 2>/dev/null || true
  sleep 0.5
  local pids
  pids=$(ss -ltnpH "sport = :$PORT" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u || true)
  [[ -n $pids ]] && kill $pids 2>/dev/null || true
  for _ in $(seq 20); do ss -ltnH "sport = :$PORT" | grep -q . || return 0; sleep 0.25; done
  echo "Port $PORT ist noch belegt." >&2
  return 1
}

start() {
  stop
  # wrangler braucht Node >= 22.
  if [[ $(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0) -lt 22 ]]; then
    # shellcheck disable=SC1090
    source "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null
    nvm use 22 >/dev/null
  fi
  setsid npx wrangler dev --port "$PORT" --ip "$BIND" >"$LOG" 2>&1 </dev/null &
  echo $! >"$PIDFILE"
  for _ in $(seq 60); do up && break; sleep 0.5; done
  up || {
    echo "Server startet nicht, siehe $LOG" >&2
    tail -20 "$LOG" >&2
    exit 1
  }
  if [[ $MODE == https ]]; then
    tailscale serve --bg --https="$HTTPS_PORT" "http://127.0.0.1:$PORT" >/dev/null || {
      echo "tailscale serve fehlgeschlagen. Einmalig: sudo tailscale set --operator=\$USER" >&2
      exit 2
    }
    echo "Läuft: https://$(host):$HTTPS_PORT/  (Log $LOG)"
  else
    echo "Läuft: http://$(host):$PORT/  (gebunden an $BIND, Log $LOG)"
  fi
}

case ${1:-start} in
  start) start ;;
  stop) stop && echo "Gestoppt." ;;
  status) if up; then echo "Läuft auf $BIND:$PORT"; else echo "Aus"; fi ;;
  *)
    echo "Nutzung: $0 [start|stop|status]" >&2
    exit 1
    ;;
esac
