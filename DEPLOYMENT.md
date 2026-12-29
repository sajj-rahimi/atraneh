# Connected Glass deployment

The connected server renders product pages and handles orders, inventory and staff access. GitHub Pages and the root Dockerfile still serve the static demo. The connected pilot uses [manual transfer review](CHECKOUT.md). Staff verify deposits independently.

## Local rehearsal

Use Node 24, Docker with BuildKit and Compose v2 from the repository root.

```sh
node deploy/init.mjs
docker compose --env-file .env.pilot up --build --wait
SITE_URL=http://127.0.0.1:3080 npm run monitor
```

Open http://127.0.0.1:3080 and use the workshop link with INVENTORY_TOKEN from .env.pilot. Initial stock is zero. Set test quantities before checkout. The shipping rates are examples. Never transfer money during rehearsal.

The initializer refuses to overwrite the private file. Keep it with the database credentials and clear conflicting exported variables first. The store listens on loopback. PostgreSQL 17 is internal and the store uses a separate database owner without cluster administration rights. Stop with `docker compose --env-file .env.pilot down`. The two named volumes retain records and photos. Adding `-v` deletes both. The database initializer runs only on an empty volume, so changing a password in the file alone will break access.

## Release checks

Run `bash deploy/ci.sh` on Linux with Node 24, Docker Compose, OpenSSL, curl and Chrome or Chromium. Set CHROME to the browser executable if needed. The script installs locked dependencies, tests the SSR build against disposable PostgreSQL, rehearses backup recovery, runs browser checks and builds the manual Liara package. The final test uploads a photo and adjusts stock, removes both containers and verifies the data in new containers. Test volumes are disposable.

To rebuild just the release directory run `node deploy/package.mjs`. It replaces build/liara with application sources, a manual checkout Dockerfile and liara.json. Keep credentials outside this directory. The package uses Docker BuildKit. Do not select the repository root as the Liara build context.

## Liara pilot

1. When hosting is approved, provision one Docker app on port 3000, a dedicated empty PostgreSQL database and a persistent disk named uploads mounted at /data/uploads. Check write access for UID 1000. Use a single replica with local disk. See [storage migration](STORAGE.md) before switching to S3.
2. Configure HTTPS and runtime variables in the provider dashboard. Use the private database URL with appropriate TLS settings and an application database owner. Keep secrets stable across releases. Generate fresh secrets independently with `openssl rand -hex 32`.
3. Set DATABASE_URL, COOKIE_SECRET, SITE_URL (exact HTTPS origin), CHECKOUT_MODE=manual and INVENTORY_TOKEN or named STAFF_ACCOUNTS with an owner. Configure SHIPPING_TOMAN as JSON with a default * rate and TRANSFER_INSTRUCTIONS as public text. See [operations](OPERATIONS.md) for staff roles and trusted proxy settings. Keep the pilot private until the owner approves prices, shipping and transfer instructions.
4. From the tested build/liara directory, after authenticating the Liara CLI and selecting the correct team, run `liara deploy --app "$LIARA_APP" --no-app-logs` with LIARA_APP set to the intended app ID. No automatic production deployment is enabled.
5. Check /health/ready and run `SITE_URL=https://your-domain.example npm run monitor` from the repository root with the actual domain. Verify a product canonical URL, owner access, upload persistence after restart and one test reservation and cancellation. Verify inventory returns to its original count.
6. Before accepting orders, configure external monitoring, off-host backups and a restore rehearsal using [operations](OPERATIONS.md). Record the commit and release ID. Before each upgrade take a matching database and media backup. If readiness fails, pause writes and return to the last compatible image. If the schema changed incompatibly, restore the matching pair into separate targets and reconcile intervening orders before switching traffic.

## Enable GitHub Actions

The workflow is staged in deploy/glass.yml. It is inactive until a maintainer with workflow write permission installs it. From a checkout on main with that permission run

```sh
mkdir -p .github/workflows
git mv deploy/glass.yml .github/workflows/glass.yml
git commit -m "Enable Glass release checks"
git push origin main
```

The workflow checks pull requests and main. Successful main builds retain a downloadable Liara bundle for seven days. The production release remains manual and needs no Liara credentials in GitHub.
