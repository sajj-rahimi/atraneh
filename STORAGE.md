# Product image storage

The connected app defaults to local disk. No S3 account, credentials or network calls to storage are needed in local mode. The GitHub Pages demo uses IndexedDB on the visitor's device and is separate from the connected store.

## Start locally

For a native server, run `npm ci`, `npm run build:store` and `npm start` with the PostgreSQL, cookie and staff settings in [README.md](README.md). The default upload directory is `./data/uploads`. Set `STORAGE_PATH` to an absolute persistent path in production. The server process requires read and write access.

The connected Docker image uses a named volume. Keep the same volume name across rebuilds. Supply the database URL, site origin, cookie secret and staff credentials in a private `.env` file. A container needs a database address reachable from that container.

```sh
docker build -f Dockerfile.store -t atraneh:connected .
docker run -d --name atraneh-store --env-file .env -p 3000:3000 \
  -v atraneh-uploads:/data/uploads atraneh:connected
```

Keep the container path at `/data/uploads` unless you change the volume mount as well. Use a single app instance with a local volume, or mount the same shared filesystem on every replica. Back up both the uploads and PostgreSQL. The original Dockerfile still builds the static preview.

## Switch to S3 later

1. Set the S3 variables shown in [storage.env.example](storage.env.example) in the private runtime environment. Keep `STORAGE_DRIVER=local` during the copy. For a compatible provider use its HTTPS endpoint and region. Use `S3_PATH_STYLE=false` if the provider requires virtual-host addressing. Standard AWS endpoints can use an empty S3_ENDPOINT. The bucket must already exist. Keep it private and allow the app to read and write objects under `atraneh/products/`. The copy job also needs bucket listing for that prefix and the provider must support conditional object creation.
2. Pause catalog uploads during the final sync. Run the copy command with the same database-independent storage settings and volume as the app. For native Node, export the variables first or use `node --env-file=.env server/migrate-media.mjs s3`.

```sh
npm run media:copy -- s3
```

For Docker use this equivalent command.

```sh
docker run --rm --env-file .env -v atraneh-uploads:/data/uploads \
  atraneh:connected npm run media:copy -- s3
```

3. Check the verified count against the source. A fresh store with no uploads can skip migration. The copier transfers only managed WebP keys, verifies each file byte for byte, skips identical files and stops on conflicts. It never removes the source. A rerun after a successful copy should report zero copied.
4. Set `STORAGE_DRIVER=s3` and restart the server or recreate its container with the updated environment. Open an existing product in a fresh browser, check the cover and thumbnails, then upload a test image. Resume catalog editing.

To roll back after new S3 uploads, pause uploads, run the same copy command with destination `local` against the mounted volume, verify it, switch the driver back to `local` and restart. The URLs and catalog entries stay the same.

## File lifecycle

- Only owner accounts may upload. Public product photos are served by the app at `/api/media/<key>`. Credentials stay on the server. Avoid confidential documents and sensitive photos.
- Accepted files are JPEG, PNG and WebP up to 10 MiB and 32 megapixels. The server rotates by orientation, strips metadata and saves three WebP sizes bounded by 300, 800 and 1600 pixels. Originals are discarded. The static demo saves one resized copy in IndexedDB.
- The gallery supports up to six images including the cover. Uploads are written immediately. Saving publishes the selected gallery. Removing a gallery link or abandoning an edit keeps the underlying file, which may still be referenced by a receipt. Budget for retained images. There is no automatic garbage collection.
- Confirmed order data, opt-in scent preferences, private workshop notes and feedback stay in PostgreSQL on the connected app. Changing image storage does not move those records.
