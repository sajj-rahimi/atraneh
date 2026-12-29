# Atraneh · عطرانه

[Open the Glass storefront](https://sajj-rahimi.github.io/atraneh/) · [Technical roadmap](ROADMAP.md)

Glass is the active Persian RTL storefront. The root GitHub Pages URL forwards deep links to glass/. Vite uses storefront.html as the application entry. The archived classic/ sample is outside the build.

Use Node 22.12+ and run the following from the repository root.

- `npm ci` installs dependencies. `npm run dev` starts the storefront.
- `npm run offline` builds Atraneh.html. Then run `npm test` with Chromium available at /usr/bin/chromium or set CHROME to its executable.
- `node --test tests/*.test.mjs` checks the support routing.
- `npm run samples` refreshes glass/. Commit the updated Glass assets and entry with the source for GitHub Pages.

For the connected store, see [Deployment](DEPLOYMENT.md) for the local Compose pilot, automated checks and Liara package.

## Customer service

Read [customer and workshop operations](CUSTOMER-SERVICE.md) for recovery codes, privacy controls, the in-site inbox, bulk quotes, inspected returns and admin activity. Try [requests](https://sajj-rahimi.github.io/atraneh/glass/#/requests) and [the workshop queue](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/service) in the same browser.

## Server-rendered Glass development

Use Node 24 and a local PostgreSQL database. Run `npm ci` and `npm run build:store`. Set the following environment variables in your shell, then run `npm start`.

| Variable | Value |
| --- | --- |
| DATABASE_URL | PostgreSQL connection URL for a dedicated development database |
| COOKIE_SECRET | A persistent random secret of at least 32 characters, generated with `openssl rand -hex 32` |
| SITE_URL | Public origin for canonical links, the sitemap and cookie security. Defaults to http://localhost:3000 |
| PORT | Local HTTP port, defaults to 3000 |

In the default demo mode the server creates demo tables on first start and seeds 25 units per stock category. Catalog prices initialize the database once. Prices are stored in rials and the checkout displays toman. Guest order access uses a signed HTTP-only cookie valid for 30 days. The server accepts only variant IDs, quantities and pickup choice for quotes. Demo confirmation locks stock and records an order once per quote. Quotes expire after 15 minutes. Stock is committed at confirmation. Checkout contact fields stay in memory. The separate address book saves only explicitly submitted entries.

Open /shop, /product/tea, /forum/greenley and /sitemap.xml. The React client hydrates the Persian HTML. Private routes use a noindex shell. To test after building, set TEST_DATABASE_URL to a disposable PostgreSQL database with permission to create schemas and run `node --test server/store.test.mjs`.

The GitHub Pages preview, offline file and Nginx container run the static demo. The Fastify server runs the connected version. Its default build simulates payments. See [manual bank transfer checkout](CHECKOUT.md) for the separate build, shipping rates, owner approval and refund records.

## Image uploads and staff access

[Storage guide and migration commands](STORAGE.md) · [Example settings](storage.env.example)

The connected server defaults to local disk. Build with Dockerfile.store and mount a persistent volume at /data/uploads. S3 is optional.

Create a separate random key for each staff member with `openssl rand -hex 32`. Supply a JSON array in the server-only `STAFF_ACCOUNTS` variable. Each entry has `name`, `role` and `token`. Replace the placeholders with independent secrets before startup.

```json
[
  {"name":"Workshop","role":"perfumer","token":"<random-key-one>"},
  {"name":"Shipping","role":"fulfillment","token":"<random-key-two>"}
]
```

An owner can access every tab. Perfumer accounts can access only scent cases. Fulfillment accounts can access only the dispatch queue and order transitions. Remove or rotate a key in configuration and restart to revoke it. These are named access keys without password reset, invitations or SMS. Send keys only over HTTPS or localhost. Sign-out or refresh clears the current staff login. The static demo has no role isolation and must use fictional information.

## Perfumer workflow

1. Complete [the questionnaire](https://sajj-rahimi.github.io/atraneh/glass/#/quiz). On the final step choose whether to share the answers. Only opted-in answers are staged in the current tab and submitted with order confirmation. An order without consent still creates a kit task with no questionnaire text. Identical kit IDs share one task per order.
2. Open [میز عطرساز](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/perfumer) to review new kit orders. Record private notes and mark samples ready. Use fulfillment for shipment updates.
3. The original guest opens [سفارش‌های من](https://sajj-rahimi.github.io/atraneh/glass/#/orders), rates a sample and requests a change or selects a final version. Requested revisions return to the workbench. Mark the revised samples ready for another round. Final selection updates the local fragrance passport. The separate personal sample journal remains private.
4. Cancelled orders leave the design queue. The server keeps existing records. Pre-feature orders do not have retroactive cases. Guest access relies on the same signed browser cookie.

### Formula library and sample labels

On GitHub Pages, open **کتابخانه فرمول‌ها** to try fictional lots and three saved versions. Use **ساخت پرونده تمرینی** in an empty queue to reserve a practice kit. Browser storage is public to anyone using that browser. Never enter real formulas there.

On the connected store, only the owner and perfumer can access the library. Record the price per ml in toman for each lot. The editor accepts up to 32 distinct lots, percentages to two decimal places totaling 100%, and whole ml volumes. Loading a formula makes an editable copy. Saving creates another immutable version. Material estimates exclude labor, waste and packaging. They do not deduct inventory or check formulation safety.

Save assignments as a draft, then mark the set ready to freeze A/B/C. Manual checkout requires three distinct versions. Print labels after preparation. Each QR contains the sample code alone. The workbench shows quantities for 2 ml and 30 ml and links paid repeat orders to the chosen version. Each revision creates a new set. Manual checkout verifies the final selection against the buyer’s paid kit at quote and order time. Older unlinked passports cannot identify a formula for manual bottle orders.

### Bespoke production and gross profit

Open **میز عطرساز → تولید و سود**. Enter opening quantities and receipts in ml against the exact lots in the library. Existing lots start at zero. Create a separate lot for a price change. This ledger is separate from catalog production stock. Never enter the same physical supply in both.

Each versioned A/B/C set creates a pending job for three 2 ml samples per kit. A paid bottle reorder uses 30 ml of the selected version per bottle. Marking samples ready, printing labels and shipping do not post usage. Confirm the actual production once, including total labor and packaging in toman. Blank or invalid costs block confirmation. Zero is accepted. The server checks every lot and the order status before posting. Stock movements are permanent. After concurrent changes, refresh and review the new balances.

The report covers confirmed work. It allocates discounts proportionally across goods, excludes shipping and overhead, and counts the sale only on the first set. Each revision consumes materials again. Refunds and cancellations remove revenue without undoing actual usage. Unversioned legacy samples and unconfirmed work are excluded. Quantities are theoretical formula usage with no waste adjustment.

### Buying formula ingredients

Open **میز عطرساز → خرید مواد**. Only the owner and perfumer can use the connected view. The GitHub Pages preview uses browser storage, so use fictional details only. Add a supplier, open a lot and set its reserve in ml. Zero is the initial reserve. The alert appears whenever the balance after all queued production is at or below the reserve. Incoming orders reduce the recommended purchase but do not clear an alert until received.

The suggested quantity is pending demand plus reserve less on-hand and outstanding quantities, floored at zero. The suggested budget uses each lot’s fixed price per ml. For a new price or different batch, register another lot and use it in a new formula version. Orders are internal records for a single lot. The app does not contact a supplier or send payment.

Record delivery under the purchase, including partial deliveries. Only the received amount enters the lot balance. Do not enter it again in production. Cancelling the remainder leaves previous receipts intact. Use **همه سفارش‌ها** to see completed and cancelled purchases. **خروجی اکسل** exports the current plan and purchase history in two sheets. These alerts are visible in the workshop only.

## Owner finance dashboard

Open [مدیریت مالی](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/finance). Use **نمایش مثال** for a separate read-only illustration on Pages. The public preview stores manual records locally. Use fictional information only. In the connected store, the finance endpoints and navigation require the owner role.

- All figures are in toman. Reports use Persian calendar months in Tehran time. Paid orders include delivery charges after discounts. Refunds reduce receipts in the refund month. Unpaid orders are excluded. Demo orders use their creation date and cancelled demo orders are excluded.
- The profit estimate deducts operating expenses, confirmed bespoke work in the month made and estimated retail cost based on the last production batch before payment. Refunds reverse retail cost for returned stock. Consumed formula materials remain charged. A missing cost suppresses the affected profit estimate. Confirm bespoke work in the studio. For unbatched retail sales, record the historical per-unit cost in the sale month. A correction replaces the estimate and keeps the previous record in the export.
- Record paid overhead and actual outbound postage under **هزینه جاری**. Record cash disbursements already costed in production under **پرداخت تولید**. Record payments against received goods under **تسویه تأمین‌کننده**. Supplier debt starts with all recorded catalog purchases and received formula quantities. Catalog names and studio supplier IDs have separate balances. Enter any previous settlements before relying on the balances.
- Current supplier balances are independent of the selected month. Cash flow is the change from recorded transactions, excluding opening cash. Manual postings and reversals use the current date. A reversal preserves the prior record. Nothing initiates a bank transfer. The four-sheet Excel export includes monthly results, cash activity, historical unit cost entries and supplier balances.

This is an operational estimate. It does not implement inventory valuation layers, taxes, bank reconciliation or statutory accounting.

## Inventory

Choose **مدیریت کارگاه** in the desktop header or **مدیریت کارگاه و سفارش‌ها** in the mobile menu or footer. The [workshop overview](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/dashboard) opens for the owner. A restricted login opens the assigned workspace directly. The existing [order queue](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/fulfillment) remains available. Use the right sidebar to switch sections. On phones and smaller tablets, open **منوی مدیریت کارگاه** for the same links. Each section has a bookmarkable URL.

The overview uses the current Persian month in Tehran. Net receipts include delivery fees and deduct refunds. The seven daily bars show incoming order payments before refunds. Select a bar to see its amount. A missing cost links to Finance. Open orders prioritize preparation before dispatched items, and redesigns come first on the perfumer list. Select a row to open the corresponding order, case or stock editor. Formula shortages open purchasing. The Pages-only example is read-only and does not create transactions.

[Practice with sample data](https://sajj-rahimi.github.io/atraneh/glass/#/inventory) on GitHub Pages. This preview stores adjustments in the browser and shares stock with checkout in that browser. It uses illustrative counts and never asks for a key.

For the connected app, set a separate server-only `INVENTORY_TOKEN` before starting Fastify. Generate it with `openssl rand -hex 32`. Keep it out of Git and frontend environment variables. This key is an optional owner credential alongside named accounts. The staff API is disabled without configured credentials.

- Search by SKU, Persian name or volume. Each perfume has 2 ml and 30 ml stock. Kit and custom bottle counts represent remaining workshop capacity.
- Choose ورود to add or خروج to deduct units, enter the reason and check the projected balance. Leave quantity empty to change only the low-stock threshold. Counts at or below the threshold trigger the warning. Zero means unavailable.
- Refresh before editing if the list is stale. The server rejects conflicting edits. The last ten changes appear per item, including demo checkout deductions and order numbers. Existing quantities carry over when the tables are upgraded.
- The connected product and support pages read availability from `/api/availability`. Exact counts and movement history require the staff key. The server still verifies stock at checkout.

### Perfume catalog

[Open کاتالوگ عطر](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/catalog) to add a fragrance or edit its description, family, mood, three notes, strengths, colors and photo. Choose from bundled photos or upload your own and select a cover. Use a unique permanent lowercase code such as narenj. Publishing creates 2 ml and 30 ml variants with separate prices and opening counts, plus an empty supply of ready-to-fill liquid. Use inventory and pricing for later quantity and price changes. A zero count keeps a size visible and unavailable.

New entries appear in the shop, search, forum, reports and workshop. The ready-made quiz matches supported family and mood terms. The connected server creates crawlable pages and includes the new URLs in its sitemap. The GitHub Pages sample saves entries in the current browser only.

### Pricing and sales availability

[Open قیمت‌گذاری](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/pricing) to change the price of an existing size, sample kit or custom bottle. Enter whole toman and a reason. Pausing a SKU blocks new purchases while retaining its counts and product page. Recent changes appear in the stock history. Price changes apply to open carts on the next load. Completed receipts keep their original prices.

The connected store renders prices and availability in the initial HTML and publishes both sizes as IRR offers in product structured data. Staff updates require the inventory key and the current stock revision. Confirmation rechecks prices and sales availability in the stock transaction.

### Customer profiles and sales

[مشتریان](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/customers) groups orders by the guest or signed-in member identifier. Staff see a label based on the first order number. The guest identifier and delivery form fields stay out of the report. A different browser, a cleared cookie or cookie expiry can create another profile. Search by guest number, order number or perfume name. Expand an order to open it in fulfillment.

[تحلیل فروش](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/sales) uses the date of confirmation in Tehran. Choose the last 7, 30 or 90 calendar days including today, or all dates. Net merchandise sales include confirmed, undelivered orders. They exclude cancellations, discounts and delivery fees. A repeat guest has at least two non-cancelled orders within the selected period. The Excel workbook exports the filtered orders, products and guests. Cancelled orders have zero sales amounts. Product totals are before order-level discounts.

On GitHub Pages, one browser represents one guest. **مثال آموزشی** displays fictional orders separately and is selected when the browser has no orders. **سفارش‌های این مرورگر** switches back to local checkout data. Connected staff always see the database orders.

### Discount campaigns

[Open کدهای تخفیف](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/campaigns) to create, pause or resume a code. Codes start immediately and last for the configured number of 24-hour periods. The interface displays expiration in Tehran time. Use one code per order in the delivery step. Minimum spend and discounts apply only to merchandise. Percentage discounts round down to whole toman and fixed discounts cannot exceed the merchandise subtotal.

The server checks eligibility at quote and confirmation. A confirmed order consumes one redemption, even after cancellation. A quote alone consumes none. The staff list remains private in the connected version. To test on GitHub Pages, create and redeem the code in the same browser.

### Order fulfillment

[Open سفارش‌ها](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/fulfillment). In the static preview, use **ساخت سفارش نمونه** or complete a checkout. The connected version uses confirmed demo orders and requires the staff key. Confirmation reserves units by reducing available stock. Cancellation before dispatch or pickup readiness restores those units once. Older static receipts without reservations never add stock on cancellation.

Start preparation, enter a postal tracking code for shipping or mark pickup ready, then confirm delivery. Customers can reopen their receipt or refresh **سفارش‌های من** to see the status and tracking code. Tracking is entered manually. Demo receipts contain no address and the app sends no carrier requests.

### Workshop and procurement

In **مواد و بسته‌بندی**, select a supply and use **خرید** to receive stock with a supplier name, unit cost in toman and a reference or reason. **دفتر خرید** shows purchase totals by supplier. Ordinary stock corrections leave the latest purchase price intact. The connected database starts materials at zero. The browser preview has illustrative material counts and costs.

In **بررسی تولید**, select a perfume and enter the total number requested. The planner counts existing finished units first. Each new 2 ml sample uses 2 ml of its ready-to-fill liquid, one capped vial and a sample label. A 30 ml unit uses 30 ml of liquid, a bottle, pump and cap set, label and box. Raw essence and base movements are recorded separately. These are sample packaging assumptions. Cost estimates use the latest unit price and exclude losses, labor and lead time.

Planning is read-only. Confirm only a completed batch. Each confirmation increments finished stock and deducts the inputs in one transaction. Refresh after conflicting edits. This records production without reserving or shipping a customer order.

### Reports and Excel

[Open گزارش‌ها](https://sajj-rahimi.github.io/atraneh/glass/#/inventory/reports) to estimate the retail value of finished perfumes and the margin per size. Enter an optional overhead per unit in toman. Missing purchase costs leave estimates unknown. The five-sheet workbook captures the current stock, margins, supplies, replenishment list and purchase history. Replenishment brings each low item one unit above its warning threshold.

For a specific order, download the separate shortage list from **بررسی تولید**. Both exports run in the browser and leave stock unchanged.

## Design system

[Open the interactive Persian catalog](https://sajj-rahimi.github.io/atraneh/glass/#/design-system). It shares the storefront’s CSS variables and bespoke fields. Edit the palette, radii, spacing and form typography in `src/system.css`. Glass material styles are in `src/spatial.css`. The catalog is accessible by direct link to keep customer navigation focused.

## Try a purchase

Start with #/discover for the catalog or #/quiz for a sample kit. Choose sample data at checkout and simulate a failed or successful payment. Open #/orders to check delivery, revisit a receipt or reorder. For kits, compare A/B/C at #/samples and order a full bottle from #/passport.

The demo stores cart items, a simplified scent profile, notes, posts and receipts in this browser. Delivery inputs stay in memory. Sharing questionnaire text requires the explicit opt-in described above. Refreshing the payment screen returns to delivery. No card data is requested. Payments, dispatch and order status are simulated.

Run `node tools/perfumer-brief.mjs --demo` to see a synthetic perfumer-only brief. The script runs outside the customer app. A production intake must pass submitted answers to a private backend with authenticated staff access. The perfumer checks the source perfume, base suitability and required exclusions before preparing samples.

## Customer question tree

Open `#/support` in Glass. The editable taxonomy lives in `src/question-bank.js`. Each category contains stable intent labels, each label lists known Persian questions, and each group points to a saved answer or an existing workflow. Exact normalized matches use the bank before keyword routing. The route logic and answer copy live in `src/support-tree.js`. Review the answers with the business owner before using them in a live storefront. Add new phrases and expected routes to `tests/support-tree.test.mjs`, then run `node --test tests/*.test.mjs`. Use redacted examples and keep customer conversations out of this public repository.

The preview runs entirely in the browser. It routes stock questions to a product and size selector and bulk questions to a reviewable quote brief. There is no live inventory source or submission to the workshop.

## Fragrance discussions

The current Glass preview has a fragrance forum at `glass/#/forum`. It features a Greenley editorial and a separate thread for each store fragrance. In this static demo new posts go to a practice queue at glass/#/inventory/moderation on the same browser. Only fictional information belongs in the demo.

On the connected store anyone can read approved scent impressions. Sign in from a fragrance thread to return there after authentication. Posts start private and await owner review in /inventory/moderation. Publication exposes the chosen display name, mood, text and date. The first 20 approved posts are server-rendered, with older posts loaded on request. Authors can remove their posts. Other signed-in readers can flag a published post for review. Reports leave the post visible until the owner hides it. Owners can restore hidden posts. Submission, removal and reporting share five actions per IP per minute.

After building the offline demo, run `node tests/accessibility.mjs` to check layout at four widths and run automated accessibility checks on mobile and desktop. Run `node tests/viewport.mjs` to verify quiz scrolling, progress and controls. The CI script also runs a connected customer and moderator journey against a disposable database.

## Deploy the static Glass demo on Liara

The standalone frontend lives at the domain root. For example, the forum is at /#/forum. The repository's root index.html redirects GitHub Pages visitors. Vite builds the actual storefront into dist/.

### Docker and GitHub

From the repository root with Docker BuildKit enabled, run

```sh
docker build -t atraneh:glass .
docker run --rm -p 127.0.0.1:8080:80 atraneh:glass
```

Open http://localhost:8080/ and check /#/quiz and /#/forum. Node builds the static files. Nginx serves them over HTTP on container port 80. Liara handles public HTTPS.

1. Create a Docker app in [Liara](https://console.liara.ir/). Set its HTTP port to **80**. Use the repository root and Dockerfile.
2. Connect the GitHub repository and select main. Trigger the first manual deployment. Enable automatic deployment on push if desired. [Liara Docker instructions](https://docs.liara.ir/paas/docker/how-tos/deploy-app/)
3. Test the default Liara URL, refresh the forum and check image and font loading. An HTTP GET to / should return 200.
4. Add the purchased domain and www in the app's domain settings. At the authoritative DNS provider enter the exact records shown by Liara, including the routing target, ownership TXT and certificate challenge CNAME. If the provider lacks apex ALIAS support, use Liara DNS and change nameservers at the registrar after copying existing records, including mail. Verify ownership, enable SSL for both names and redirect to the preferred hostname. [Domains](https://docs.liara.ir/paas/domains/add-domain/) · [HTTPS](https://docs.liara.ir/paas/domains/enable-ssl/)

### Static ZIP alternative

Create a Static app and upload a ZIP of the contents of dist/ with index.html at the archive root. Regenerate the archive after source changes. [Liara Static instructions](https://docs.liara.ir/paas/static/how-tos/deploy-app/)

```sh
npm ci
npm run build
python3 -c "import shutil; shutil.make_archive('atraneh-static', 'zip', 'dist')"
```

Both deployments are demo storefronts. Browser data is scoped to the hostname. For live orders, follow [the production roadmap](ROADMAP.md).

See [Store operations](OPERATIONS.md) for health checks, private backups and recovery drills.

### Customer accounts in Glass

Open /account on the connected store. Register with a test username (4–32 Latin letters, digits or underscores) and a unique password (10–128 characters). Account creation is optional. No phone number, paid provider or email address is required. Generate a recovery code in the security section before signing out. Only use fictional personal information.

- Leave the transfer box unchecked to keep guest orders separate. Selecting it at registration or login moves orders, requests, notices and sample cases from that guest cookie into that account. The old guest cookie loses access to those purchases. Only do this on your own browser.
- Signed-in purchases appear on /orders across devices. Search by perfume, order number or tracking code, and filter by current status. A separate address book holds up to ten entries. Choose an entry at checkout to fill the form. Demo orders still exclude the form data.
- After selecting a final sample, open /account to save the current fragrance passport. Restore it on a second device or delete the account copy. Local notes, favorites, cart and device passport remain on that browser after logout.
- The [public preview](https://sajj-rahimi.github.io/atraneh/glass/#/account) has a local-only address book. It does not collect passwords.

Passwords use salted scrypt. The server stores only a digest of each seven-day session token. Sessions use HTTP-only cookies, with Secure enabled for HTTPS SITE_URL. Logout revokes the current session. Changing the password requires the existing password, revokes all old sessions and issues a new cookie on this device. Password changes, login and registration share eight attempts per IP per minute. See [proxy configuration](OPERATIONS.md#staff-access-and-request-limits) before deployment. Backups include address data and password verifiers. Invalidate restored member sessions before routing production traffic to a recovered database.
