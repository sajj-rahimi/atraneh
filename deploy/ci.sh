#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci --no-audit --no-fund
VITE_CHECKOUT_MODE=demo npm run build:store
password=$(openssl rand -hex 24)
db=$(docker run --rm -d -e POSTGRES_PASSWORD="$password" -p 127.0.0.1::5432 postgres:17-alpine)
trap 'docker rm -f "$db" >/dev/null' EXIT
port=$(docker port "$db" 5432/tcp | cut -d: -f2)
for i in {1..30}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
TEST_DATABASE_URL="postgres://postgres:$password@127.0.0.1:$port/postgres" node --test server/*.test.mjs tests/*.test.mjs
TEST_DATABASE_URL="postgres://postgres:$password@127.0.0.1:$port/postgres" node tests/community.mjs
bash tests/recovery.sh "$db"
docker rm -f "$db" >/dev/null
trap - EXIT
npm run build
node tests/service-preview.mjs
npm run offline
npm test
node tests/viewport.mjs
node tests/kit-cart.mjs
node tests/accessibility.mjs
node deploy/package.mjs
bash tests/deployment.sh
