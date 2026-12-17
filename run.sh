#!/usr/bin/env bash
# DealPulse — one command to run Hindsight, the API and the web client.
#   ./run.sh          start everything
#   ./run.sh stop     stop the API, client and Hindsight container
#   ./run.sh status   show what is running
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER="$ROOT/server"
CLIENT="$ROOT/client"
LOGS="$ROOT/.run-logs"
PID_API="$LOGS/api.pid"
PID_WEB="$LOGS/web.pid"
HINDSIGHT_CONTAINER="dealpulse-hindsight"
HINDSIGHT_PORT="${HINDSIGHT_PORT:-8888}"

mkdir -p "$LOGS"

# --- config -------------------------------------------------------------
load_env() {
  set -a
  # shellcheck disable=SC1091
  [ -f "$SERVER/.env" ] && . "$SERVER/.env"
  set +a
}
load_env

LLM_KEY="${OPENROUTER_API_KEY:-${GROQ_API_KEY:-}}"

# --- helpers ------------------------------------------------------------
# Any HTTP response (even 404) means the port is serving; only a refused connection is down.
port_up() { curl -s -o /dev/null --max-time 2 "$1" 2>/dev/null; }

wait_for() { # wait_for <url> <label> [seconds]
  local url="$1" label="$2" secs="${3:-45}" i=0
  until port_up "$url"; do
    i=$((i + 1))
    if [ "$i" -ge "$secs" ]; then echo "  !! $label did not come up ($url)"; return 1; fi
    sleep 1
  done
  echo "  ok $label ($url)"
}

stop_all() {
  [ -f "$PID_API" ] && kill "$(cat "$PID_API")" 2>/dev/null && echo "stopped API"
  [ -f "$PID_WEB" ] && kill "$(cat "$PID_WEB")" 2>/dev/null && echo "stopped web client"
  rm -f "$PID_API" "$PID_WEB"
  docker rm -f "$HINDSIGHT_CONTAINER" >/dev/null 2>&1 && echo "stopped Hindsight"
}

status() {
  echo "Hindsight : $(port_up "http://localhost:$HINDSIGHT_PORT" && echo up || echo down)  (:$HINDSIGHT_PORT)"
  echo "API       : $(port_up "http://localhost:5000/api/health" && echo up || echo down)  (:5000)"
  echo "Web       : $(port_up "http://localhost:5173" && echo up || echo down)  (:5173)"
  [ -n "$LLM_KEY" ] && echo "LLM key   : configured" || echo "LLM key   : MISSING — set OPENROUTER_API_KEY or GROQ_API_KEY in server/.env"
}

case "${1:-start}" in
  stop)   stop_all; exit 0 ;;
  status) status; exit 0 ;;
esac

echo "== DealPulse =="

# --- 1. LLM key ---------------------------------------------------------
if [ -z "$LLM_KEY" ]; then
  echo "!! No LLM key found in server/.env (OPENROUTER_API_KEY or GROQ_API_KEY)."
  echo "   The app starts, but seeding and analysis will fail until one is set."
fi

# --- 2. dependencies ----------------------------------------------------
[ -d "$SERVER/node_modules" ] || { echo "- installing server deps"; (cd "$SERVER" && npm install --silent); }
[ -d "$CLIENT/node_modules" ] || { echo "- installing client deps"; (cd "$CLIENT" && npm install --silent); }

# --- 3. Hindsight memory engine ----------------------------------------
if port_up "http://localhost:$HINDSIGHT_PORT"; then
  echo "- Hindsight already running on :$HINDSIGHT_PORT"
else
  if docker image inspect ghcr.io/vectorize-io/hindsight:latest >/dev/null 2>&1; then
    echo "- starting Hindsight container ($HINDSIGHT_CONTAINER)"
    docker rm -f "$HINDSIGHT_CONTAINER" >/dev/null 2>&1 || true
    docker run -d --name "$HINDSIGHT_CONTAINER" \
      -p "$HINDSIGHT_PORT:8888" -p 9999:9999 \
      -e HINDSIGHT_API_LLM_PROVIDER="${HINDSIGHT_LLM_PROVIDER:-openrouter}" \
      -e HINDSIGHT_API_LLM_API_KEY="$LLM_KEY" \
      -e HINDSIGHT_API_LLM_MODEL="${HINDSIGHT_LLM_MODEL:-openai/gpt-oss-120b}" \
      -v dealpulse-hindsight-data:/home/hindsight/.pg0 \
      ghcr.io/vectorize-io/hindsight:latest >/dev/null
    echo "  waiting for Hindsight to boot (first run can take a minute)..."
    wait_for "http://localhost:$HINDSIGHT_PORT" "Hindsight" 120
  else
    echo "- Hindsight image not pulled yet — run: docker pull ghcr.io/vectorize-io/hindsight:latest"
    echo "  (the API and web client will still start; memory features stay offline)"
  fi
fi

# --- 4. API -------------------------------------------------------------
if port_up "http://localhost:5000/api/health"; then
  echo "- API already running on :5000"
else
  echo "- starting API on :5000"
  (cd "$SERVER" && setsid nohup node index.js >"$LOGS/api.log" 2>&1 < /dev/null & echo $! >"$PID_API")
  wait_for "http://localhost:5000/api/health" "API" 20
fi

# --- 5. Web client ------------------------------------------------------
if port_up "http://localhost:5173"; then
  echo "- web client already running on :5173"
else
  echo "- starting web client on :5173"
  (cd "$CLIENT" && setsid nohup npm run dev >"$LOGS/web.log" 2>&1 < /dev/null & echo $! >"$PID_WEB")
  wait_for "http://localhost:5173" "web client" 30
fi

echo
status
echo
echo "Open http://localhost:5173  —  logs in $LOGS (api.log, web.log)"
echo "Stop everything with: ./run.sh stop"
