# Store operations

These tools apply to the connected Glass server. GitHub Pages runs a browser demo.

## Check availability

Use GET /health/live for process liveness and GET /health/ready for routing traffic. Readiness returns HTTP 503 when the catalog query or local upload directory access fails. It checks permissions, not disk capacity. Mount persistent storage at /data/uploads in Docker and verify the mount before launch. The app can create an empty directory when a mount is missing. In S3 mode the probe skips bucket access to avoid recurring charges. Test uploads separately.

Dockerfile.store probes readiness every 30 seconds. Configure your host to alert after three consecutive failures. Docker health status alone does not restart a container. In the owner panel open Reports and scroll to وضعیت فروشگاه. Refresh the panel for a new snapshot. Counts cover one process since startup, exclude health probes and reset on restart. The panel depends on the store API, so monitor readiness externally during outages.

## Make a private backup

Run from a checkout with Node 24 and npm ci on a trusted host with access to the actual uploads. Install matching PostgreSQL client tools or set PG_TOOLS_CONTAINER to the running PostgreSQL container name for local socket access. The store image itself has no database tools. Use a dedicated store database and the same storage settings as the store. Pause writes and photo changes until verification finishes to keep both sources consistent.

```sh
export PGUSER=atraneh PGDATABASE=atraneh
export PGHOST=127.0.0.1 PGPORT=5432
export STORAGE_PATH=/srv/atraneh/uploads BACKUP_DIR=/private/backups/atraneh
archive=$(npm run --silent backup) && npm run backup:verify -- "$archive"
```

Set libpq variables separately from DATABASE_URL. Use a private .pgpass file for native tools. With PG_TOOLS_CONTAINER unset PGHOST and PGPORT for the container socket and use container-side credentials. For cloud images set STORAGE_DRIVER=s3 and the variables in [Storage](STORAGE.md). Backups then incur list and download requests.

Each successful run prints a new directory containing a custom PostgreSQL dump, uploaded WebP variants and SHA-256 checksums. Verification reads the archive directory and checks file hashes. It does not authenticate the source or prove full recoverability. Failed runs can leave private .partial-* directories. Keep secrets and deployment configuration separately.

Backups contain customer data and are **unencrypted**. Use encrypted storage, restrict access and keep an encrypted copy off-host. Never put backups under public, glass or source control. At deployment schedule nightly backups, alert on failures, and rehearse a restore monthly. A nightly schedule can lose up to a day of orders. Consider PostgreSQL point-in-time recovery before taking real payments.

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
