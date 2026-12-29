# Glass checkout modes

GitHub Pages, offline and the static container remain practice stores. The connected server defaults to demo mode. Manual checkout is a separate build for a supervised pilot with bank transfers. It cannot move funds, verify a deposit with a bank or initiate a bank refund.

## Build a manual store

Use the connected app settings in README.md with a dedicated empty PostgreSQL database, an owner account, a persistent upload volume and HTTPS for any non-local use. Do not point it at a preview database. The store records its mode at initialization. An existing pre-mode database is treated as a demo. The server refuses a mismatch between the client build, runtime mode and database. Keep separate origins and secrets.

```sh
VITE_CHECKOUT_MODE=manual npm run build:store
export CHECKOUT_MODE=manual
export SHIPPING_TOMAN='{"*":65000,"شیراز":25000}'
export TRANSFER_INSTRUCTIONS='فقط برای تست · پول واریز نکنید'
npm start
```

For Docker build with `docker build -f Dockerfile.store --build-arg VITE_CHECKOUT_MODE=manual -t atraneh:manual .`. Supply runtime settings to the container. Only the mode belongs in the public Vite variables. Keep bank API credentials out of transfer instructions. Customers see that text when a reservation is open.

Postal rates use exact city names, with normalized spaces and Persian ی and ک. The * entry is required and covers other cities. Pickup is free. Example rates are illustrative. Check the entered city against the actual address before shipping. The server recalculates shipping at confirmation. Prices and references must match the confirmed order. Display amounts are toman and payment amounts in the database are rials.

Manual stock starts at zero. Review all sample catalog entries, prices, transfer instructions and shipping zones before adding actual quantities. Confirm the merchant's support contact and privacy/retention policy before inviting buyers. Use a separate database for testing with fictional names, references and addresses.

## Owner procedure

1. The customer reviews a 15-minute quote. Confirming it once creates a reservation. Repeated requests for the same quote return that order. Orders with a zero balance are paid immediately. The server holds stock and any coupon allocation for 30 minutes on orders awaiting transfer.
2. A buyer may cancel an unpaid reservation, or submit a transfer reference from the receipt or order history. A background sweep runs at startup and every 30 seconds. It releases unreported expired holds, including coupon usage. A reported transfer stays reserved until staff review. Check pending claims frequently. There is a three-open-order cap per guest or account, plus request limits. These controls cannot prevent all abuse of guest checkout.
3. In مدیریت کارگاه → سفارش‌ها → بررسی پرداخت‌ها, an owner independently checks the bank statement, amount and reference. Enter the matching reference and confirm only after settlement. Each settled reference must be unique. If the claim is invalid, reject it to cancel the order and restore inventory. Investigate late transfers or mismatches manually before requesting another payment. Never rely on a screenshot or reference alone.
4. Paid purchases reach sales, the perfumer and dispatch. Print a regular invoice or a packing slip from dispatch. Only the packing slip includes delivery contact details. These printouts are not certified tax invoices.
5. Before shipment or pickup readiness, return the full amount through the bank first. Use تاریخچه و بازپرداخت to log its unique refund reference. The app cancels the purchase and releases stock. Inspect any already prepared units and adjust stock if they cannot be resold. Partial refunds and post-shipment returns require a separate process.

The event ledger keeps amounts, states, references, staff names and timestamps. Delivery details, payment records and backups are sensitive. Limit database access and define deletion and archival periods before public launch. No SMS, gateway or automated bank reconciliation is enabled.

## Verification

Run `npm run build:store` and `TEST_DATABASE_URL=... node --test server/*.test.mjs tests/*.test.mjs` with a disposable PostgreSQL database. Manual payment tests use a fresh schema. Test each build and exercise the owner workflow with fictional transfers before deployment. For the demo omit both mode variables and use the demo database.

## Workshop settings

Open مدیریت کارگاه → فروشگاه → تنظیمات فروشگاه (`/inventory/settings`) as the owner. Enter approved contact details, hours, pickup arrangements, lead times, return terms and privacy notes. These fields are public on `/policies` and in the page data. Never enter payment credentials or private addresses. Empty fields display guidance.

Enter a base postal fee and up to 50 city overrides in toman. The estimator matches a full city name after normalizing spaces and Arabic forms of ی and ک. Pickup remains free. In manual mode, `SHIPPING_TOMAN` supplies startup defaults until the first settings save. Saved rates then take precedence. A changed total invalidates an outstanding quote. Existing orders keep their original price. Refresh before retrying a conflicting edit.

The offline preview stores settings in the same browser. Connected demo checkout uses the base postal fee to keep the delivery form local. Manual checkout uses the destination rate.

## Local manual checkout check

With a disposable PostgreSQL test database in `TEST_DATABASE_URL` and Chromium installed, run the commands below. The test creates a temporary schema, enters a fictional reference, verifies the receipt and drops the schema. It does not connect to a bank.

```sh
VITE_CHECKOUT_MODE=manual npm run build:store
node tests/manual-checkout.mjs
npm run build:store
```
