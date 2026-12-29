# Store operations

These tools apply to the connected Glass server. GitHub Pages runs a browser demo.

## Check availability

Use GET /health/live for process liveness and GET /health/ready for routing traffic. Readiness returns HTTP 503 when the catalog query or local upload directory access fails. It checks permissions, not disk capacity. Mount persistent storage at /data/uploads in Docker and verify the mount before launch. The app can create an empty directory when a mount is missing. In S3 mode the probe skips bucket access to avoid recurring charges. Test uploads separately.

Dockerfile.store probes readiness every 30 seconds. Configure your host to alert after three consecutive failures. Docker health status alone does not restart a container. The owner overview links to **گزارش انبار → وضعیت فروشگاه** when the current snapshot shows recent server errors, failed checks or a backup warning. The report requests a new snapshot every minute while visible and on returning to the tab. A failed poll labels the last values as potentially stale.

## Monitoring and error references

The owner report shows process uptime, database and storage checks, backup status, cumulative request and 5xx counts, and a window covering the current minute and 14 preceding minute buckets. The window tracks requests, 5xx responses, rate limits (429), and responses taking at least one second. The 95th percentile uses the latest 512 response durations at most within this window. Counts exclude health probes and reset on restart.

For a customer reporting a server failure, ask for the reference displayed on the page. Search **آخرین خطاهای سرور** for the reference, or search the server's structured stderr logs for the exact ID. The owner view retains the last 20 server failures per process. Each record includes a timestamp, method, route template, response status and duration. It excludes query strings, customer identifiers in paths, request bodies, headers and raw exception text. Restrict access to host logs and set retention there. The API returns X-Request-Id. For connection loss there may be no server response or ID.

Browser requests time out after 20 seconds, or 90 seconds for image uploads. There is no automatic replay of writes. After an uncertain checkout, check **سفارش‌های من** and the workshop order list before placing another order. A timeout cannot establish whether the database committed.

### Independent readiness check

Run from a separate host to detect outages that also affect the owner panel. Use the connected server's canonical public origin. GitHub Pages has no readiness endpoint.

```sh
SITE_URL=https://shop.example npm run monitor
```

The script checks /health/ready without credentials, requires HTTP 200 with a JSON ok value of true, and does not follow redirects. Each attempt allows six seconds and waits five seconds before another attempt. It exits successfully on the first healthy response and exits nonzero after three failures. The log contains only timing and results.

For the optional Linux timer install Node 24 and the checkout at /opt/atraneh on the monitor host. Create an unprivileged atraneh-monitor user and group. Set SITE_URL in /etc/atraneh/monitor.env. No store secrets, database tools or npm dependencies are needed for the check. As administrator run

```sh
install -m 0644 deploy/atraneh-monitor.service deploy/atraneh-monitor.timer /etc/systemd/system/
systemctl daemon-reload
systemctl start atraneh-monitor.service
journalctl -u atraneh-monitor.service -n 10
systemctl enable --now atraneh-monitor.timer
```

The timer checks once a minute. Connect service failures to the host's notification system at deployment. The timer alone records failures in the journal and sends no messages. On a managed scheduler use `node server/check.mjs` with the same environment.

## Make a private backup

Run from a checkout with Node 24 and npm ci on a trusted host with access to the actual uploads. Install matching PostgreSQL client tools or set PG_TOOLS_CONTAINER to the running PostgreSQL container name for local socket access. The store image itself has no database tools. Use a dedicated store database and the same storage settings as the store. Schedule during low traffic. PostgreSQL takes a consistent dump. Uploaded photo keys are immutable and copied after the dump. Do not prune or replace media while a backup is running. Pause writes for an exact maintenance snapshot.

```sh
export PGUSER=atraneh PGDATABASE=atraneh
export PGHOST=127.0.0.1 PGPORT=5432
export STORAGE_PATH=/srv/atraneh/uploads BACKUP_DIR=/private/backups/atraneh
archive=$(npm run --silent backup) && npm run backup:verify -- "$archive"
```

Set libpq variables separately from DATABASE_URL. Use a private .pgpass file for native tools. With PG_TOOLS_CONTAINER unset PGHOST and PGPORT for the container socket and use container-side credentials. For cloud images set STORAGE_DRIVER=s3 and the variables in [Storage](STORAGE.md). Backups then incur list and download requests.

Each successful run prints a new directory containing a custom PostgreSQL dump, uploaded WebP variants and SHA-256 checksums. The command checks file hashes and the PostgreSQL archive index before publishing the directory. New dumps omit public.member_sessions rows so restored members sign in again. Verification does not authenticate the source or prove full recoverability. Normal failures clean up the temporary directory. An interrupted host may leave private .partial-* directories. Keep secrets and deployment configuration separately.

Backups contain customer data and are **unencrypted**. Use encrypted storage, restrict access and keep an encrypted copy off-host. Never put backups under public, glass or source control. At deployment schedule nightly backups, alert on failures, and rehearse a restore monthly. A nightly schedule can lose up to a day of orders. Consider PostgreSQL point-in-time recovery before taking real payments.

## Automated nightly backups

Use the [timer](deploy/atraneh-backup.timer) and [service](deploy/atraneh-backup.service) on a Linux host with systemd. These files do nothing until installed. The default run is at 03:00 Tehran time plus up to five minutes of jitter. A persistent timer catches up after downtime. Use a single scheduler per database.

1. Install the project at /opt/atraneh with dependencies, Node 24 on the system path, Bash, util-linux flock and PostgreSQL client tools matching the database. Run the job as a dedicated unprivileged atraneh-backup user and group. Give it read access to the code and uploaded images. Use a database role that can read all application tables and sequences. The job requires no application session keys or Docker socket.
2. Provision a private encrypted backup volume at /var/lib/atraneh-backups owned by atraneh-backup with mode 0700. Use a different directory per database and environment. Verify the upload mount at /srv/atraneh/uploads. Adjust RequiresMountsFor, ReadWritePaths and WorkingDirectory in the service if paths differ. Check mount availability on the host since an empty directory may hide a missing mount.
3. Copy [the example](deploy/backup.env.example) to /etc/atraneh/backup.env outside Git and set actual paths and connection details. Keep that file root-only. Give the backup account its own mode 0600 PGPASSFILE. For S3, set the same bucket and endpoint with read-only list and download credentials.
4. Create /var/lib/atraneh-status owned by atraneh-backup with a setgid group readable by the app and mode 2750. Set BACKUP_STATUS_FILE on both services. In containers mount only the status directory read-only into the web service and use the corresponding container path. The status file uses mode 0640. Never mount private archives into the web process.
5. From the checkout run the following as a system administrator after configuring the paths.

```sh
install -m 0644 deploy/atraneh-backup.service deploy/atraneh-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl start atraneh-backup.service
journalctl -u atraneh-backup.service -n 20
```

Verify the first archive and rehearse recovery before enabling the schedule.

```sh
systemctl enable --now atraneh-backup.timer
systemctl list-timers atraneh-backup.timer
```

On a managed platform without systemd, schedule `bash deploy/nightly.sh` on a compatible runner with the same environment and private storage. The storefront container alone lacks these tools. For a UTC scheduler use 23:30 UTC for 03:00 Tehran under the current offset. The wrapper takes a nonblocking directory lock. Use a filesystem supporting flock. Alert on any nonzero exit through the host scheduler.

BACKUP_KEEP defaults to 14 successful scheduled archives and accepts 1 through 3650. Rotation runs only after successful verification. It skips manual copies, other database names, unknown directories, partial runs and directories with unexpected files. Keep a separate encrypted off-host copy.

The owner can check **گزارش انبار → وضعیت فروشگاه**. A missing configuration, unreadable status, failed run or verification older than 36 hours is flagged separately. Failure preserves the previous verification timestamp. A failure before the script starts may only appear as a stale timestamp. Readiness remains independent of backup status.

## Rehearse recovery

Use only a trusted archive. Create an empty, isolated database and choose a new directory under an existing private parent. Keep the application disconnected from the recovery database until the restore finishes.

```sh
export RESTORE_DATABASE=atraneh_recovery
export RESTORE_STORAGE_PATH=/srv/atraneh/recovered-uploads
createdb "$RESTORE_DATABASE"
npm run restore -- "$archive"
```

The example uses native clients. With Docker create the database inside the database container instead. The restore checks hashes first, rejects existing user relations or an existing directory, copies images locally and restores SQL in a single transaction. If a failure leaves a directory, inspect it and retry with a fresh path. Check order totals, stock and product photos in staging with DATABASE_URL pointing to the restored database, STORAGE_DRIVER=local and STORAGE_PATH pointing to the recovered files. Ensure the server user owns the restored files. For S3 follow the migration guide before switching traffic. Keep the original database and volume until recovery is confirmed.

Run `bash tests/recovery.sh <disposable-postgres-container>` for a small round-trip test using temporary databases and sample images.

## Connected browser security

Set SITE_URL to the exact public origin, including the correct port for local development. Redirect alternate hostnames and HTTP to the canonical HTTPS origin at the proxy. Public manual checkout requires an HTTPS origin. For HTTPS origins the server sends a one-year HSTS policy for that host. Confirm HTTPS and certificate renewal before serving public traffic.

The connected server rejects browser writes with mismatched origins or cross-site fetch metadata. Non-browser clients still need the existing request headers and credentials. The content security policy uses same-origin scripts and connections, permits local inline styling and image previews, and blocks embedding. Keep external provider integrations under review when adding payment or analytics services. Workshop HTML and private API data are marked no-store. The static Pages preview does not run these server controls.

## Staff access and request limits

Use one connected server process for the first deployment. Staff sessions and rate counters live in memory and reset on restart. Before scaling across workers, move both to shared storage or enforce equivalent limits at the gateway.

The browser exchanges a named key at POST /api/session and clears the key after success. It sends a session credential for subsequent staff calls, including uploads. The session expires after 30 minutes even during editing. Save work before that deadline. Explicit logout revokes the session. Refreshing or closing a tab forgets the credential locally and the server entry expires automatically. Existing API clients may still authenticate directly with bearer keys. Require HTTPS and exclude authorization headers from logs.

The owner can open Reports → فعالیت همکاران and refresh to see the last 50 successful staff POST events, including sign-in and explicit sign-out. Use distinct staff names. The database stores time, name, role and action category without request bodies, secrets or customer data. This history is best effort. A failed log write emits a server error message without retrying an already committed action. It is not a transactional audit trail. The 50-row display limit does not delete older records.

Default fixed windows per client IP and per minute cover 300 API reads, 60 writes, and a separate allowance of eight combined login attempts and invalid staff credentials. Over-limit requests return 429 with Retry-After in seconds. Health endpoints are excluded. API image downloads count as reads. Check these limits against real traffic before launch.

By default the server uses the socket address. Behind a reverse proxy set TRUSTED_PROXY_CIDRS to the comma-separated addresses or CIDR ranges of only the actual trusted proxies. Ensure they sanitize forwarded headers and block direct public access to the origin. Verify two different clients have independent limits. Otherwise customers can share one proxy address and be throttled together.
