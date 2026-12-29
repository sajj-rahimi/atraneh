#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
project=atrtest$(openssl rand -hex 6)
export STORE_IMAGE="atraneh:$project"
export PILOT_PORT=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
node deploy/init.mjs "$tmp/env"
source "$tmp/env"
export INVENTORY_TOKEN COOKIE_SECRET DB_PASSWORD DB_ADMIN_PASSWORD SHIPPING_TOMAN TRANSFER_INSTRUCTIONS
compose() { docker compose -f compose.yaml -p "$project" --env-file "$tmp/env" "$@"; }
cleanup() {
  compose down -v || true
  docker image rm "$STORE_IMAGE" >/dev/null || true
  rm -rf "$tmp"
}
trap cleanup EXIT
args=()
if [[ -n ${BUILD_CA:-} ]]; then args+=(--secret "id=build_ca,src=$BUILD_CA"); fi
docker build "${args[@]}" -t "$STORE_IMAGE" build/liara
start() {
  compose up --wait --wait-timeout 75 --no-build --force-recreate || { compose logs --tail 15; exit 1; }
  SITE_URL="$url" npm run monitor
  test "$(compose exec -T store id -u)" != 0
}
url=http://127.0.0.1:$PILOT_PORT
api() { curl -fsS -H "Authorization: Bearer $INVENTORY_TOKEN" "$url/api/$@"; }
start
curl -fsS "$url/product/tea" > "$tmp/page"
grep -q 'rel="canonical"' "$tmp/page"
api shipping | grep -q 65000
api inventory -H 'Content-Type: application/json' -d '{"sku":"tea-2","revision":0,"delta":3,"threshold":4,"reason":"restock"}' >/dev/null
id=$(api media -H 'Content-Type: image/webp' --data-binary @public/images/tea.webp | node -pe 'JSON.parse(require("fs").readFileSync(0)).id')
curl -fsS "$url/api/media/$id-medium.webp" > "$tmp/before"
test -s "$tmp/before"
compose down
start
curl -fsS "$url/api/media/$id-medium.webp" > "$tmp/after"
cmp "$tmp/before" "$tmp/after"
api inventory | node -e 'if(JSON.parse(require("fs").readFileSync(0)).find(row=>row.sku==="tea-2")?.available!==3) process.exit(1)'
echo "Stock and media survived container replacement"
