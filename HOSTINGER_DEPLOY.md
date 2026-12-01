# Hostinger deployment (preserve the current store)

This project is a server-rendered Next.js 16 application using Prisma and MySQL. Deploy it as a **Node.js Web App** from Hostinger's Websites dashboard; do not upload it as a PHP/static site. The repository root is the directory containing `package.json`.

## Before deployment

1. Take a fresh backup of the local XAMPP `ascollection` database. Keep the PostgreSQL source and the XAMPP database untouched until the live site has been checked.
2. Create a Hostinger MySQL database and database user. Use the database credentials shown in hPanel; the application connection host is `127.0.0.1`.
3. Deploy all current project files, including `public/uploads/`. That directory is git-ignored and currently contains 14 images referenced by the local database. A Git deployment will omit those files unless they are copied into the deployment separately. Do not upload `.env`, `node_modules`, `.next`, or `.git`.
4. Add the required environment variables in the Hostinger app settings before building:

   - `DATABASE_URL` — `mysql://DB_USER:URL_ENCODED_PASSWORD@127.0.0.1:3306/DB_NAME`
   - `APP_URL` — the final public origin, e.g. `https://your-domain.example` (no trailing path)
   - `AUTH_SECRET` — a new random secret, at least 32 characters
   - `CRON_SECRET` — a separate random secret
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — required for new product/category/review image uploads in production
   - `RESEND_API_KEY` and `EMAIL_FROM` — required only if order emails should be sent
   - Safepay variables — leave card payments disabled until live merchant credentials and the HTTPS webhook are verified

   Do not set the PostgreSQL or one-time copy variables on the live app. Never commit or share real secrets.

## Import the current database without replacing it

The current catalog, orders, settings, and admin records live in the local XAMPP database. A new Hostinger database is empty, so a code deployment alone will not transfer those records.

1. Export a **full SQL backup** of the XAMPP `ascollection` database (schema and data) from phpMyAdmin or `mysqldump`; keep that backup private.
2. Import that backup into the newly created, empty Hostinger database. Do not run the seed script and do not import into a database that already contains store records.
3. The local MySQL database should include the `_prisma_migrations` row for `20261201000000_mysql_initial`. Confirm the row is present in the SQL backup before relying on the migration history. If it is missing, stop and reconcile the migration baseline before deployment; do not blindly apply the initial migration over imported tables.
4. Compare key table row counts (products, categories, orders, variants, order items, settings, and admin users) between the backup and Hostinger before accepting orders. Keep the source backup and local XAMPP database until this check passes.

This data import is separate from deployment. Never run `npm run db:seed` against the copied store; it is only for a genuinely new, empty store.

## Hostinger app settings

- Framework preset: **Next.js**
- Node.js: **22.x** (the project supports Node 22.12+ or 24.x)
- Root directory: project root
- Package manager: **npm**
- Build command for a database already imported with the matching migration history: `npm run build`
- Start command: `npm start`

The build uses Webpack because Hostinger's current guidance requires Webpack for Next.js 16.3.3 and newer on its build servers. For a brand-new empty database only, `npm run build:hostinger` also runs `prisma migrate deploy` first. Do not use that command against imported tables if migration history is absent or unverified.

## After deployment

1. Enable the domain's SSL certificate and verify both the bare domain and `www` redirect/canonical behavior.
2. Open the storefront, collections, product details, cart, checkout, order lookup, and `/admin`. Confirm product images load, including `/uploads/...` assets.
3. Place a controlled test order, then cancel/refund it as appropriate; verify inventory and order records in admin. Test bank-proof upload and admin review without marking a real transfer paid.
4. Add a Hostinger cron job to call `POST /api/jobs/notifications` every 15 minutes with `Authorization: Bearer <CRON_SECRET>`. This handles due order confirmations and bank-transfer expiry; it is not an always-running worker.
5. Configure a verified Resend sender if email notifications are wanted. WhatsApp notifications remain log-only until a Business API provider is connected.
6. Keep card payments disabled until Safepay live credentials and the public HTTPS webhook are verified end-to-end.
7. Set up automatic database backups and keep an independent backup before every schema migration.

Hostinger limits each request to 120 seconds, does not support Docker or always-on workers on shared Node.js hosting, and may return 503 when plan process limits are reached. Monitor resource usage after launch.
