# Atraneh · عطرانه

[Open the Glass storefront](https://sajj-rahimi.github.io/atraneh/) · [Technical roadmap](ROADMAP.md)

Glass is the active Persian RTL storefront. The root GitHub Pages URL forwards deep links to glass/. Vite uses storefront.html as the application entry. The archived classic/ sample is outside the build.

Use Node 22.12+ and run the following from the repository root.

- `npm ci` installs dependencies. `npm run dev` starts the storefront.
- `npm run offline` builds Atraneh.html. Then run `npm test` with Chromium available at /usr/bin/chromium or set CHROME to its executable.
- `node --test tests/*.test.mjs` checks the support routing.
- `npm run samples` refreshes glass/. Commit the updated Glass assets and entry with the source for GitHub Pages.

## Design system

[Open the interactive Persian catalog](https://sajj-rahimi.github.io/atraneh/glass/#/design-system). It shares the storefront’s CSS variables and bespoke fields. Edit the palette, radii, spacing and form typography in `src/system.css`. Glass material styles are in `src/spatial.css`. The catalog is accessible by direct link to keep customer navigation focused.

## Try a purchase

Start with #/discover for the catalog or #/quiz for a sample kit. Choose sample data at checkout and simulate a failed or successful payment. Open #/orders to advance delivery, revisit a receipt or reorder. For kits, compare A/B/C at #/samples and order a full bottle from #/passport.

The demo stores cart items, a simplified scent profile, notes, posts and receipts in this browser. Questionnaire free text and delivery inputs stay in memory. Refreshing the payment screen returns to delivery. No card data is requested. Payments, dispatch and order status are simulated.

Run `node tools/perfumer-brief.mjs --demo` to see a synthetic perfumer-only brief. The script runs outside the customer app. A production intake must pass submitted answers to a private backend with authenticated staff access. The perfumer checks the source perfume, base suitability and required exclusions before preparing samples.

## Customer question tree

Open `#/support` in Glass. The editable taxonomy lives in `src/question-bank.js`. Each category contains stable intent labels, each label lists known Persian questions, and each group points to a saved answer or an existing workflow. Exact normalized matches use the bank before keyword routing. The route logic and answer copy live in `src/support-tree.js`. Review the answers with the business owner before using them in a live storefront. Add new phrases and expected routes to `tests/support-tree.test.mjs`, then run `node --test tests/*.test.mjs`. Use redacted examples and keep customer conversations out of this public repository.

The preview runs entirely in the browser. It routes stock questions to a product and size selector and bulk questions to a reviewable quote brief. There is no live inventory source or submission to the workshop.

## Fragrance discussions

The current Glass preview has a fragrance forum at `glass/#/forum`. It features a Greenley editorial and a separate thread for each store fragrance. Posts in this static demo are stored in the current browser. Cross-device or shared posts require a backend and moderation.
