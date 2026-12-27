# Atraneh · عطرانه

## Design samples

The root folders [classic](classic/) and [glass](glass/) each contain a static build of the same Persian storefront, with their own default theme and bundled fonts, photos, and code. Run a static server from the repository root, for example `python3 -m http.server 8000`, then open `/classic/` or `/glass/`. The layers control switches styles in either sample.

Run `npm ci` and `npm run samples` to regenerate these folders after editing the shared source.

Persian RTL perfume atelier prototype. Use Node 22.12+ and npm ci, then npm run dev. For static hosting, npm run build produces dist/ with relative assets and hash routes. npm run offline builds a self-contained Atraneh.html. Open it in a modern browser with JavaScript enabled. npm test after npm run offline exercises the journeys in Chromium. Set CHROME to its executable path if needed.

Use the layers icon to compare classic and glass. Choose ساخت عطر, pick three preferences, and complete the simulated order. Compare A/B/C, save your fragrance and reorder from the passport. The cart, saved items, preferences and passport use browser storage. There is no backend, real payment, fulfillment, or personal data submission. All prices, brand details, packaging and scent profiles are illustrative. Replace these and clear the trading name before launch.

## Review paths

- Classic is the default. Open ?style=glass before the hash to start the translucent theme. The layers control switches in place.
- #/shop has six scents, filters and price sorting. #/guide explains opening, heart and drydown. #/help covers the purchase and privacy questions.
- #/quiz offers a simulated brief, #/samples saves individual ratings and notes, and #/passport stores revisions and allows requesting a new sample kit.
- #/account links to the saved pages. On #/checkout choose the sample data button. #/orders retains receipts with item data and method only. This prototype is not a fulfillment system.

Launch checklist: confirm trading name, final photography, fragrance claims and prices, merchant contacts and local return policies. Integrate an authenticated backend with server-side validation, inventory, real order handling, payment verification and shipping before accepting customer data or money.

## Fragrance discovery and bespoke requests

The Glass preview is the featured version. The ready-made journey uses a five-question catalog ranking. The bespoke journey uses a 20-field questionnaire with optional text and preference questions. GitHub Pages shows a simulated sample request receipt. Customer answers are neither transmitted nor retained.

Run `node tools/perfumer-brief.mjs --demo` to see a synthetic perfumer-only brief. The script runs outside the customer app. A production intake must pass submitted answers to a private backend with authenticated staff access. The perfumer checks the source perfume, base suitability and required exclusions before preparing samples.

## Customer question tree

Open `#/support` in either preview. The editable taxonomy lives in `src/question-bank.js`. Each category contains stable intent labels, each label lists known Persian questions, and each group points to a saved answer or an existing workflow. Exact normalized matches use the bank before keyword routing. The route logic and answer copy live in `src/support-tree.js`. Review the answers with the business owner before using them in a live storefront. Add new phrases and expected routes to `tests/support-tree.test.mjs`, then run `node --test tests/*.test.mjs`. Use redacted examples and keep customer conversations out of this public repository.

The preview runs entirely in the browser. It routes stock questions to a product and size selector and bulk questions to a reviewable quote brief. There is no live inventory source or submission to the workshop.

## Fragrance discussions

The current Glass preview has a fragrance forum at `glass/#/forum`. It features a Greenley editorial and a separate thread for each store fragrance. Posts in this static demo are stored in the current browser. Cross-device or shared posts require a backend and moderation.
