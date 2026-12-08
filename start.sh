#!/usr/bin/env bash
# Starts all three services and opens on http://localhost:3000. Ctrl+C stops everything.
set -euo pipefail
cd "$(dirname "$0")"
for tool in java mvn node npm uv; do command -v "$tool" >/dev/null || { echo "Please install $tool first."; exit 1; }; done
for port in 3000 8010 8080; do
  if lsof -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then echo "Port $port is already in use. Stop that program first."; exit 1; fi
done

echo "Preparing (the first run takes a few minutes)"
(cd ai && uv sync -q --no-default-groups)
(cd backend && mvn -q -DskipTests package)
(cd frontend && { [ -d node_modules ] || npm ci; } && npm run build)

trap 'trap - INT TERM EXIT; kill 0' INT TERM EXIT
(cd ai && exec .venv/bin/uvicorn app.main:app --port 8010 --log-level warning) &
(cd backend && exec java -jar target/monsoon-shield.jar) &
until curl -sf localhost:8080/api/city >/dev/null 2>&1; do sleep 1; done
(cd frontend && exec npm run start) &
until curl -sf localhost:3000/api/city >/dev/null 2>&1; do sleep 1; done
echo "Monsoon Shield is ready: http://localhost:3000"
wait
