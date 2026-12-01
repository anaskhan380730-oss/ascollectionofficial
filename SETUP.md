# AS Collection: Windows setup and operations

This is a Next.js 16 App Router project with TypeScript, Prisma 7, MySQL, and VS Code. Use Node.js 22.12+ or 24.x for Prisma 7. The .nvmrc selects Node 22.12.0.

## 1. Open the project

Open this folder in VS Code. In the integrated PowerShell terminal, run:

```powershell
node --version
npm --version
npm ci
```

The project includes `package-lock.json`; `npm ci` installs the locked dependency tree.

If registry DNS fails, inspect it with `Resolve-DnsName registry.npmjs.org` and check your Windows network or approved proxy settings. Then run `npm install` again once the registry is reachable. Do not use `npm ci` before the lockfile exists.

## 2. Configure MySQL

Install or use a MySQL 8-compatible database. Hostinger shared hosting provides MySQL; the website runtime still needs a plan that supports Node.js applications. Put the MySQL connection string in the private `.env` as `DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DATABASE"`. Do not commit or share database credentials.

This project no longer needs Docker to run the website or its database. The former local PostgreSQL Docker volume is kept on the machine as an untouched legacy copy; `docker-compose.yml` is removed and no `docker compose down -v` command is needed.
## 3. Configure environment variables

```powershell
Copy-Item .env.example .env
notepad .env
```

Before continuing, replace `ADMIN_PASSWORD` with a private password and `AUTH_SECRET` with a random value of 32 or more characters. For example, in PowerShell:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Copy that output into `AUTH_SECRET`. Keep `.env` private; it is ignored by Git. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first seed run. The seed hashes the password with bcrypt when it creates the initial administrator.

## 4. Apply the database schema and initial administrator

```powershell
npx prisma generate
npx prisma migrate deploy
```

On a brand-new database, run `npm run db:seed` once to create the four clothing categories, measurement templates, homepage sections, store settings, and initial admin user. The seed does not create sample products or fake stock. This project already has a migration history; do not create another `init` migration.

## 5. Run the website

```powershell
npm run dev
```

Open <http://localhost:3000>. The admin dashboard is at <http://localhost:3000/admin>.

## 6. Add real products, variants, and images

Sign in to `/admin` using the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values used by `npm run db:seed`. In Products, create a product with its real PKR price, SKU, category, colors, sizes, and starting stock per variant (the entered quantity is assigned to each generated color/size combination; adjust individual variants in the catalog list). Then use the image uploader to add JPEG, PNG, or WebP images (maximum 5 MB).

For development without storage credentials, uploads are written to `public/uploads/` and ignored by Git. This filesystem fallback is not persistent on serverless hosts. For persistent uploads, configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`; the server signs uploads and stores the resulting secure URL with the selected product. Do not expose the API secret in a `NEXT_PUBLIC_*` variable.

## 7. Configure custom stitching

In Categories, enable or disable custom stitching and edit that category’s measurement template JSON. A field can be a string, or an object such as:

```json
{"key":"waist","label":"Waist","required":true,"min":18,"max":80,"guide":"Measure around the waist"}
```

Use a list for one garment group, or a grouped object for a set, for example `{"Kurti":[...],"Pajama":[...]}`. In Products, choose whether a product inherits its category setting, enables stitching, or disables it. The global stitching switch is in Settings. Custom-measurement orders enter `NEEDS_REVIEW`; administrators can review the measurement snapshot, add stitching notes, and move it through approval and production statuses before making the garment.

Measurements use inches or centimeters, preserve notes, are validated against the configured required fields and minimum/maximum values on the server, and remain attached to each order line.

## 8. Configure delivery and Cash on Delivery

In admin Settings, set the delivery fee, free-delivery threshold, and COD availability. When COD is switched off, checkout hides/blocks the payment action and the server rejects a COD order. The server recalculates product prices, applicable discounts, shipping, and total immediately before creating an order. Order requests include an idempotency key; stock changes and order creation happen in a database transaction.

Orders are created with `UNPAID` payment status. After collecting cash, update payment status in the admin order review. Cancelling an order returns its quantity to inventory; reopening a cancelled order reserves stock again when available.

## 9. Configure WhatsApp

Set the WhatsApp destination (international country code, digits; no spaces) in admin Settings. After checkout, the customer can choose **Share order in WhatsApp**. The encoded message includes the order reference, customer and delivery details, products, variants, custom measurements, discounts, delivery, total, and COD. The browser opens WhatsApp, and the customer must press **Send**. This fallback does not send messages automatically.

No WhatsApp Business Platform credentials are present. To send automatic business notifications, configure a server-side official Cloud API adapter and webhook verification using Meta credentials stored as server secrets. This project does not currently send automatic WhatsApp messages.

## 10. Promotions and coupons

Create offers in Promotions. Percent and fixed discounts require a coupon code; Buy X Get Y and bundles can be automatic or code-based. Offers support activation, start/end dates, total-use limits, minimum basket amount, and eligible product/category ids.

Examples for the configuration JSON:

```json
{"buyQuantity":2,"rewardQuantity":1,"productIds":["PRODUCT_ID"],"rewardProductIds":["REWARD_PRODUCT_ID"]}
```

```json
{"bundleQuantity":2,"bundlePrice":2500,"categoryIds":["CATEGORY_ID"]}
```

Free shipping can be activated as a code or an automatic promotion. Checkout recalculates eligible discounts and delivery server-side; browser totals are only a preview. Usage limits are checked and incremented with the order transaction.

## 11. Online card payments

Safepay hosted card checkout is wired in sandbox-first mode. Customers are redirected to Safepay to enter card details; this store does not collect or store card numbers. A 5% discount is calculated only when the customer chooses card. COD receives no card discount. The server creates a PKR payment tracker, verifies the payment status and amount with Safepay after return, and accepts only correctly signed webhooks before marking a card order paid.

To enable sandbox checkout:

1. Create a Safepay test account and copy its sandbox API key and secret key from the Safepay dashboard.
2. Open the project `.env` file. Set `APP_URL` to the website URL, keep `SAFEPAY_ENV="sandbox"`, and fill `SAFEPAY_API_KEY`, `SAFEPAY_SECRET_KEY`, and `SAFEPAY_WEBHOOK_SECRET`. Never paste these keys in chat or screenshots.
3. In Safepay Developer settings, add a webhook endpoint pointing to `https://YOUR-PUBLIC-DOMAIN/api/payments/webhook`, subscribe to payment events, and copy that endpoint’s shared secret into `SAFEPAY_WEBHOOK_SECRET`. Safepay cannot call a plain `localhost` address; local webhook testing needs a public HTTPS tunnel, or use a deployed HTTPS test site.
4. Restart `npm run dev`. Checkout will enable the card option when the required settings are present. Use the Safepay sandbox test cards from its official [test cards guide](https://safepay-docs.netlify.app/developers/safepay/test-cards/), never a real card for a sandbox test.

For live payments, Safepay requires an approved live merchant account and enabled payment methods. Set `SAFEPAY_ENV="production"`, replace all three keys with live credentials, set `APP_URL` to the real HTTPS website, and register the production webhook. Keep keys in the host’s secret manager in production. The app defaults to sandbox and does not include merchant credentials.

The integration follows Safepay’s [Express Checkout flow](https://safepay-docs.netlify.app/build-your-integration/express-checkout/?platform=web), [webhook HMAC verification](https://safepay-docs.netlify.app/developers/webhooks/verify-hmac-signatures/), and [payment event definitions](https://safepay-docs.netlify.app/developers/webhooks/webhook-types/).

## 12. Deploy to Hostinger

Create a new MySQL database in Hostinger. Set both `DATABASE_URL` and `MYSQL_DATABASE_URL` to this new MySQL database while applying its schema and copying data. Set `POSTGRES_DATABASE_URL` to the existing PostgreSQL source for the one-time copy. Also configure `AUTH_SECRET`, `ADMIN_EMAIL`, and image/payment provider secrets privately.

For existing PostgreSQL data, initialize the new MySQL schema, then run the one-time copy while both source and destination URLs are configured privately:

```powershell
npm ci
npx prisma generate
npm run db:migrate:deploy
npm run db:copy:postgres-to-mysql
npm run build
npm start
```

Set `POSTGRES_DATABASE_URL` to the existing PostgreSQL source and `MYSQL_DATABASE_URL` to the new MySQL destination in private `.env` for the copy command. The copy utility reads PostgreSQL only, refuses a non-empty MySQL target unless `--resume` is explicitly supplied, and verifies row counts. Review its counts before opening the app on the new MySQL database. The source database and its Docker volume are not deleted. Keep an independent backup before production cutover.

Run `npm run db:seed` only when provisioning a genuinely empty store; it is not needed after copying existing data. Enable HTTPS, backups, error monitoring, and an appropriate rate limit/WAF for login and checkout endpoints. Keep `.env` out of source control.
## 13. Customer accounts and password resets

Customer sign-up, customer sign-in, and password-reset flows are not implemented. The `/account` page is an order lookup page: customers need their order reference and checkout email to look up or cancel an eligible order. Do not promise customer accounts or password-reset emails until those pages and API routes exist. Checkout can save consented unfinished-checkout details through its existing progress form; those records are separate from successful customer history.

The schema contains customer-account and password-reset-token models for future use, but they do not provide working account flows by themselves. `RESEND_API_KEY` and `EMAIL_FROM` are needed for the separately implemented store email notifications; they do not enable customer password reset.

The archived PostgreSQL migration history is preserved at `prisma/postgresql/migrations` for reference. The active `prisma/migrations` directory contains the MySQL initial schema migration. Apply it only against the newly created MySQL destination using `npx prisma migrate deploy`; never point it at the PostgreSQL source.

## Checks

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```

Previous checks on 2026-11-30 covered the then-current PostgreSQL setup. The MySQL schema now validates and client generation succeeds. The new MySQL migration has not been applied, and the data-copy has not run because no Hostinger MySQL destination is configured yet.

## Current boundaries

- Keep product catalog, policies, and business contact information current in the admin before accepting orders.
- Safepay code is present, but online payments stay unavailable until merchant credentials and webhook settings are configured.
- The development upload directory is not production-persistent; production upload requires Cloudinary configuration.
- Customer signup, sign-in, and password-reset flows are not implemented; `/account` provides email-and-order-reference lookup.
- Account deletion/self-service profile editing, newsletter, and customer-submitted reviews are not implemented.

## 14. Manual bank-transfer checkout

For Pakistan, checkout offers Cash on Delivery and Faysal Bank transfer when bank transfer is enabled in admin Settings. Retail bank orders require the full order total in advance. Wholesale orders require 40% in advance; the remaining 60% is collected by COD at delivery. The customer places the order first, then uploads a transaction reference and a JPEG, PNG, or WebP receipt (maximum 2 MB). The screenshot is stored as private database data and is served only to an authenticated administrator. Uploading a receipt does not mark the payment as received.

In admin Orders, check the transfer reference and screenshot against the bank account. **Verify payment & confirm** records the verified retail payment in full or records the wholesale 40% as `PARTIALLY_PAID`, confirms the order, and queues the existing customer confirmation email/WhatsApp delivery log. Mark the wholesale order `PAID` only after collecting the remaining COD at delivery. Admin Orders refresh every 30 seconds and show a count of submitted proofs awaiting review.

Unconfirmed bank-transfer orders are cancelled after 36 hours, even if proof has been uploaded. Cancellation restores stock and keeps the order, cancellation record, and proof available to admin. For a reliable timer when nobody is browsing the site, configure the host scheduler to call `GET` or `POST /api/jobs/notifications` at least every 15 minutes with `Authorization: Bearer <CRON_SECRET>`. Configure `CRON_SECRET` in the host’s secret manager. WhatsApp delivery remains log-only until an official WhatsApp Business API provider is connected; Resend email is sent only when its server-side credentials are configured.

The active schema is MySQL. The initial MySQL migration is generated from `prisma/schema.prisma`; the existing PostgreSQL migration files are archived under `prisma/postgresql/migrations`. The MySQL migration has not been applied because the new target is not configured.

