# Atraneh · From Glass preview to live orders

The [public storefront](https://sajj-rahimi.github.io/atraneh/) runs on GitHub Pages. It demonstrates the customer experience. Prices, stock, shipping and payment results are illustrative. A shopper can change local data and advance a fictional delivery. Keep the demo on its own origin when opening the store.

The [manual checkout pilot](CHECKOUT.md) now covers stock holds, transfer reporting, owner review, city pricing, packing slips and full pre-shipment refund records. The hosted gateway work below is still pending. The public preview remains a separate simulation.

## 1. Agree on the shop rules

The owner should confirm prices for each size, the three-vial kit, redesigns and refills. Decide whether to credit the kit price toward a full bottle, how long the atelier needs, where pickup happens, and which cancellations and returns are eligible. Approve the catalog, photography, contact details, privacy text and shipping zones. Start merchant onboarding in parallel.

**Ready when** the owner can price one postal order, one pickup and one revised kit from the same catalog, including unavailable items.

## 2. Establish the order service

Use the current React client with a TypeScript API, PostgreSQL and a small background worker on a host reachable by customers and the selected payment provider. Serve the API on the shop domain under /api. Separate staging and production credentials, deploy migrations, schedule encrypted backups and test a restore.

- Model products, variants, stock movements, reservations, customers, orders and immutable order lines. Store integer amounts in IRR. Convert to toman for display and explicitly adapt to the provider’s documented unit.
- Support guest checkout. Use verified phone access for order history and the passport. Limit OTP attempts, scope every read to the authenticated owner, and give workshop and fulfillment staff separate permissions.
- POST /api/quotes accepts variant IDs, quantities and delivery selection. Recalculate totals on the server. POST /api/orders consumes the quote and an idempotency key, reserves stock atomically and returns an expiring pending order. Ask for renewed confirmation if price or availability changes.
- Store delivery details only for order handling. Exclude contact data and free text from logs. Keep demo receipts and demo passport identifiers out of production accounts.

**Ready when** concurrent requests for the final unit produce one reservation, repeating checkout returns one order, and a second customer cannot access the first receipt.

## 3. Connect hosted payment

Replace the simulation in src/Cart.jsx with a redirect to the provider’s hosted checkout. Keep all merchant secrets and payment verification on the server. The production build must exclude the simulation controls.

1. POST /api/orders/{id}/payments creates a payment attempt for the stored amount. Save the provider token before redirecting. Use a unique constraint on provider and transaction reference.
2. The callback triggers server-to-server verification. Check the merchant, order, amount, currency and provider status. Display a pending page while verification is uncertain. Poll GET /api/orders/{id} with a retry limit.
3. Mark the order paid, commit stock and enqueue one receipt in the same database transaction. Repeated callbacks must return the same result. A verified failure or cancellation permits retry. Reconcile timeouts before enabling a second charge.
4. Expire abandoned reservations. Route late payments for expired stock to staff for fulfillment or refund. Reconcile settlements daily and audit refunds against the original transaction.

**Ready when** sandbox tests cover approval, rejection, cancellation, duplicate callbacks, network loss, amount mismatch and refund. Verify that 450,000 toman plus 65,000 postage equals 5,150,000 IRR. Run a low-value live purchase and refund with the owner before launch.

## 4. Connect the atelier and delivery

- Save the questionnaire privately with consent and a retention deadline. Assign a unique brief ID per request. The preview approximates a kit from family, opening and projection. Have the perfumer review the complete brief and excluded notes before production.
- Attach three coded sample IDs to a paid kit. Store formulation records separately behind staff permissions. The customer API returns only safe descriptions, sample codes and status. Link notes and the chosen sample to the specific kit. Version the passport for revisions and recheck availability on reorder.
- Build a staff queue for paid, preparing, shipped or ready for pickup, and delivered. Record tracking numbers, pickup confirmation, cancellation and refund events. Send each notification once. Show status read-only to the buyer.

**Ready when** two similar briefs have distinct kits, a customer can select B and reorder from a second device, and staff can reproduce that version without exposing the formula.

## 5. Open community and support

The connected store supports moderated fragrance threads, reporting, author deletion and rate limits. Before public launch, agree on moderation response times and retention for hidden posts. Keep discussion focused on scent impressions. Bulk requests now show stock and material shortages to the owner, who sets the total and delivery date. Before scaling, consider scheduling and reserving capacity across accepted quotes.

Keep the curated question bank first. Log anonymized unmatched intents, review them weekly and add approved examples to regression tests. If AI is introduced, evaluate it in shadow mode against held-out Persian questions before enabling replies. Measure incorrect routing, escalations, cost and unsupported stock promises.

## Release checks

Run the browser journeys on mobile and desktop, including Persian digits, slow connections, keyboard navigation and empty states. Alert on pending payments, verification failures, stock conflicts and stuck shipments. Pilot with a few invited customers. If verification fails, pause new checkouts while keeping callbacks, reconciliation and support available.

### Customer identity before launch

The connected demo supports optional password accounts, explicit guest order transfer, saved addresses and a single saved fragrance passport. Keep the demo database separate from live customer records. One-time recovery codes, deletion and session revocation are available. Before production agree on backup retention, support response times and manual refund procedures. For SMS, add a verified-phone mapping to the existing member UUID and a provider adapter with short-lived single-use codes, resend limits and verification attempt limits. Only issue a session after verification through the shared issueSession helper in server/members.mjs. Never use an address-book phone number as proof of ownership.
