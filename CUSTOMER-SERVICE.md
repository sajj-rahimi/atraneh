# Glass customer and workshop operations

## Accounts

From /account open the security section after signing in. Enter the current password and generate a one-time recovery code. Keep the 48 hexadecimal characters offline. A replacement invalidates the previous code. The database stores a digest. A signed-out customer uses the username, code and new password in the recovery form. Recovery and password changes invalidate the code and previous sessions. The customer should then generate a fresh code. Without a saved code there is no automated recovery or identity check by phone.

Sessions can be revoked individually. The separate browser cleanup clears local fragrance preferences, cart, drafts, saved favorites and test addresses. It leaves order records and server sessions intact.

Account deletion requires the password and closed requests and orders. It removes membership, sessions, addresses, passport, forum posts, requests, notices, delivery details and customer questionnaire and feedback fields. Orders and quotes move to an unrelated random ID. Accounting entries, payment references, audit events and production records remain. Staff should keep personal information out of production records. Previous backups expire separately. After a restore reconcile deletion requests and invalidate restored sessions and recovery codes before opening traffic.

## Requests and notifications

Open /requests from the account, support or footer. A guest uses their signed browser cookie. Sign-in transfers their existing messages, tickets and purchases only if explicitly selected. A new customer can also sign in first for access across devices. The inbox displays the latest 100 in-site notices on page load or refresh. It covers order changes, workshop sample updates and staff replies. No email, SMS or push provider is involved.

Owners review /inventory/service under the workshop sidebar. A customer or owner can respond, close or reopen support conversations and complaints. Revision checks reject outdated replies. The queue is intended for a supervised pilot. Monitor its growth and paginate conversation history before a large rollout.

### Wholesale

Use the bulk option or follow the support calculator link. Enter perfume, size, quantity, desired date and notes. The workshop sees finished units, additional production needed, material capacity and shortages. Capacity uses on-hand liquid, bottles or vials, labels, pumps and packaging. It omits production time, losses and other unreserved quotes. Bespoke scents require human review. Review any paused sales, schedule and other commitments before proposing a **total** in toman and a delivery date. The buyer can accept the quote. Arrange payment and production separately. Acceptance never charges or reserves inventory.

### Returns

For a paid order at shipping, pickup-ready or delivered stage, the customer can request a whole-order return. Review the reason, approve or decline, then record receipt and inspection in the conversation. Confirm the full amount in toman and enter a unique bank reference after independently making the transfer. Submitting the form records the repayment. It cannot move funds. Removed stock stays out of saleable inventory. Pre-shipment refunds remain in the payment ledger. Partial returns, automatic bank settlement and automatic shipping labels are outside this workflow.

## Audit and release

The owner can filter authenticated workshop writes by staff name or action under /inventory/reports, page through older events and export displayed rows. Logs include status, time, role and selected record identifiers. Request bodies and banking details are excluded. This operational audit is best effort after a write. It is not a tamper-proof compliance archive. Use individual staff credentials.

GitHub Pages simulates requests and replies in one browser. The connected server provides private accounts, role checks and durable data. Never use real customer information in the public preview. Test with the disposable PostgreSQL and browser suite in deploy/ci.sh before a release.
