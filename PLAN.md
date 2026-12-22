# Performance demo implementation plan

Deliver a locally runnable demo for the development team covering Home (`/`), the Accent Chairs product listing (`/plp`), and product details (`/pdp`). Each page should demonstrate how to keep the first render lean and load optional features when they are needed. The goal is a Lighthouse Performance score of 100 on each route and interaction timings that meet the practical targets in [PRD.md](PRD.md).

Keep the existing Bun server, static fixtures, vanilla JavaScript, Keystone, and simple grid layouts. Keep new components small and use JSDoc types for JavaScript interfaces. Use the checked-in stylesheet and build conventions. Plan around the current dependencies and get approval before installing any new ones. The PRD excludes theming, internationalization, and permissions, and leaves repository setup for later.

## Reuse the existing work

| Area | Starting point | What to verify or finish |
| --- | --- | --- |
| Pages and server | `pages/`, `includes/`, `src/css/`, `compile.js`, and `server.js` | Keep the templates and static fixtures. Verify that a clean build recreates the served pages, including generated PDP variants. The separate JS build references an absent `src/js/critical.js`. Identify the intended source for the existing `public/js/critical.js` before fixing the build command. |
| Shared header and footer | `includes/_header.html`, `includes/_footer.html`, `partials/`, `hover-intent.js`, and Keystone overlays | Keep the shell and partials. Check which triggers work with keyboard, touch, and pointer. In the source, the startup script looks for `.nav-item` while the header uses `.nav-item-l1`. Navigation data and dialog code are currently requested during idle initialization. |
| Product listing | `includes/_productList.html`, `main.js`, `once-in-view.js`, and `/multipleTiles` | Keep the rendered first batch and tile endpoint. Check whether the next-batch preload and fetch share a response, then verify that scroll-driven loads only request each batch once. |
| Product details | `pages/pdp.html`, `includes/_pdp-recs.html`, `recs-loader.js`, and the Keystone gallery | Keep the rendered hero image and recommendation containers. Verify which gallery and availability behavior is wired. Check that the recommendation tile endpoint returns the product IDs requested by the loader. |
| Developer tools | `includes/_monitor.html`, `load.js`, and the server's existing delay parameters | Keep the monitor and loader where their behavior fits. Reuse delay support for a teaching mode, and document the helpers against working page examples. |

The existing compiler and resource-loader suite passes all 32 tests with `bun test`. Use that suite as the regression baseline. Add an `npm test` script that delegates to `bun test` so subsequent logic changes can be verified with the command in `AGENTS.md`.

## Build order

### 1. Establish a reproducible baseline

- Verify a clean local setup with Bun and the checked-in lockfile. Confirm the CSS and page compilation commands, the server command, and all three routes before changing their loading behavior.
- Capture cold-load Lighthouse Performance reports and Chrome DevTools traces for all three routes. Record initial request counts and transferred bytes by resource type, plus total bytes. For each route, identify the LCP element, its discovery and render delays, the largest layout shifts, and the main-thread tasks that overlap first interactions.
- Trace the current Home → PLP → PDP flow and exercise the shared controls. Use this evidence to decide which existing paths to keep or repair and set per-route budgets for initial requests and transferred bytes. Retain the baseline when evaluating each change.

### 2. Make the shared shell load on demand

- Keep the header, footer, and primary links in the initial HTML. Make the LCP image discoverable there and reserve image dimensions. Audit the Home template's multiple high-priority images and keep high priority for the measured LCP candidate. Reserve preload for critical resources the trace shows the browser discovers late. Defer optional scripts and check whether shared fonts, styles, and icons compete with the LCP request.
- Reuse existing compressed output where it helps. Check encoding negotiation and the plain-response fallback, compare transferred bytes on all three routes, and verify that assets update after a rebuild under the existing cache policy.
- Use hover intent to load and open the mega menu after deliberate pointer movement. Support opening it by keyboard and touch. Use the first activation to load the cart, account, store locator, and ZIP code dropdown or dialog. Reuse loaded modules and partials on repeat opens.
- Give immediate loading feedback on first activation, share in-flight work across rapid repeat activations, and allow retry after a failure. Verify that a brief pointer pass leaves the menu closed. Check Escape, focus restoration, and accessible names for every overlay.

### 3. Finish the PLP and PDP flows

- **PLP.** Render the first screen of product tiles in HTML and import the grid behavior only when the grid exists. Use the existing `IntersectionObserver` helper to request the next batch as the user approaches it. Lazy-load offscreen images, reserve tile dimensions, and verify ordered, duplicate-free loading through the final batch. If next-batch prefetch measurably helps, limit it to the likely next batch and confirm that the subsequent load reuses its response. Provide a manual load control if viewport observation is unavailable.
- **PDP.** Render the title, price, and primary image in HTML. Use a dynamic import to enhance the gallery when its controls are used. Load store availability when requested, using static demo data. At the recommendations section, use a visibility trigger to import its code and fetch its data once. Reserve space for the pending content and verify gallery controls, availability feedback, and recommendation links.
- **Navigation.** Reuse the existing cross-document transition styles and product image identifiers for the PLP-to-PDP and return paths. Verify that the selected tile and the PDP hero animate together and that normal links, back navigation, and reduced motion work across supported browsers.

### 4. Make the loading behavior visible

- Extend the existing monitor to show what triggered a load, when it started, and whether it completed or failed. Make it opt-in and route existing hard-coded delays through a slow mode. Use normal timing with the monitor off for performance scoring.
- Add short explanations or documentation links alongside the relevant demo interactions. Document hover intent, conditional dynamic imports, import on interaction, import on visibility, preload and prefetch, and view transitions using the pages as examples. Include the trigger, the expected network behavior, and the fallback where relevant.
- Verify the setup instructions from a clean copy, then run `npm test` and the full browser flow. Record request and byte savings against the baseline using the same measurement window.

## Release checks

Use three cold runs per route and device profile as the initial scoring protocol. Record the URL, page state, browser and Lighthouse versions, viewport, CPU and network throttling, cache state, and server configuration. Repeat those conditions for the final runs. Save the reports and publish the median and range per route and profile. Use the median for the 100 score target.

Record first and repeat clicks, taps, and keyboard actions for the menu, overlays, and PDP gallery and availability. Measure input delay, handler time, and time to the next paint. Track time until deferred content appears as an additional check, and inspect layout shifts while scrolling through tiles and recommendations. These runs provide lab evidence. Production Core Web Vitals require 75th-percentile field data from real visits.

| Metric | PRD practical target | PRD good threshold |
| --- | ---: | ---: |
| LCP | ≤ 1.5 s | ≤ 2.5 s |
| INP | ≤ 100 ms | ≤ 200 ms |
| CLS | ≤ 0.05 | ≤ 0.10 |
| TTFB | ≤ 300 ms | ≤ 800 ms |
| FCP | ≤ 1.0 s | ≤ 1.8 s |
| TBT | ≤ 100 ms | ≤ 200 ms mobile, ≤ 150 ms desktop |
| Speed Index | ≤ 2.0 s | ≤ 3.4 s mobile, ≤ 1.3 s desktop |
| TTI, when reported | ≤ 2.5 s | ≤ 3.8 s |

Use the stricter 1.3 s Speed Index threshold on desktop. The PRD lists FID as a legacy metric. Completion requires working user flows, a reproducible local setup, and saved results for all three pages so the team can see which practices reduced startup work and improved responsiveness.
