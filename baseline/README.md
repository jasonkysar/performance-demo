# Local performance baseline

Source commit `2b8279f`. Anonymous local HTTP on port 3000 with the default server delays, static demo data and SVG placeholder images. The monitor is minimized and active on these pages. There is no supported off switch. Its displayed byte estimates are excluded from the measurements.

## Clean setup

Export the commit into an empty directory, run `pnpm install --frozen-lockfile` (pnpm 10.7.1), then `bun run css` and `bun run server` (Bun 1.4.4). The CSS command also runs the page compiler. `bun run compile` independently emits Home, expanded Home, PLP and five PDP HTML files with matching gzip copies. `npm test` delegates to the existing Bun suite (32 passing). The separate `bun run build` fails because its entry point `src/js/critical.js` is absent. The audit uses the checked-in `public/js/critical.js`. A second rebuild with generated HTML and CSS excluded recreated all eight pages, their byte-equivalent gzip copies and nine top-level stylesheets. It did not recreate the five responsive stylesheets under `public/css/media/` referenced by the shared head. Keep those checked-in assets in the setup until their build source is established.

## Cold navigation

Three independent Lighthouse 13.4.1 CLI invocations per route and profile, sequentially, in headless Chrome 159.0.8154.113. Fresh browser profiles and default Lighthouse storage reset, no interaction or scrolling. The window is Lighthouse’s navigation capture including startup and idle work. The JSON reports retain the exact URL, timestamp, user agent, emulation and throttle settings for each run. These are local lab results.

To repeat a mobile run, execute the following with the demo running. Add `--preset=desktop` for desktop. Substitute the route and a unique output name for each run.

```sh
lighthouse http://localhost:3000/ --only-categories=performance --chrome-flags="--headless --disable-extensions" --output=json --output-path=home-mobile-1.json --save-assets
```

Scores show median and range. LCP, CLS, TBT, initial requests and transferred bytes are independent medians of the three runs.

| Route | Profile | Score (range) | LCP (s) | CLS | TBT (ms) | Requests | Bytes |
|---|---|---:|---:|---:|---:|---:|---:|
| home | mobile | 98 (97–99) | 2.18 | 0.000 | 0 | 46 | 220,906 |
| home | desktop | 100 (100–100) | 0.50 | 0.000 | 0 | 39 | 211,550 |
| plp | mobile | 93 (93–94) | 3.08 | 0.000 | 0 | 54 | 287,429 |
| plp | desktop | 100 (100–100) | 0.60 | 0.016 | 0 | 54 | 287,386 |
| pdp | mobile | 89 (88–90) | 2.40 | 0.176 | 0 | 50 | 255,794 |
| pdp | desktop | 100 (99–100) | 0.54 | 0.055 | 0 | 37 | 242,163 |

Mobile used 412 × 823 CSS px at DPR 1.75, simulated 150 ms RTT, 1638.4 kbps and 4× CPU slowdown.

Desktop used 1350 × 940 CSS px at DPR 1, simulated 40 ms RTT, 10240.0 kbps and 1× CPU slowdown.

[Resource breakdown for all runs](resources.csv) gives counts and transfer bytes by type and total. The third-party row is a cross-cutting subset.

## Trace findings

The LCP columns below use observed trace timings. Lighthouse models throttling separately for its scores. Discovery delay runs from document response start to the LCP resource request. Render delay runs from resource completion to paint. Times are medians among runs reporting the subpart. A dash indicates no LCP resource request (text LCP). Shift lists the highest individual shift attributed by Lighthouse across the three runs.

| Route | Profile | Observed LCP selectors | Discovery (ms) | Render (ms) | Largest shift and affected element |
|---|---|---|---:|---:|---|
| home | mobile | `header.site-header > div.hBottom > div.hContent > img` | 5 | 32 | 0.0034 · `body > main#main > div.carousel` |
| home | desktop | `main#main > div.carousel > div.carousel-item > img` | 3 | 34 | 0.0000 · `body > aside#monitor > button.toggle-button > span.indicator` |
| plp | mobile | `div.ProductGrid > div.ProductTile > picture > img.ptImage` | 42 | 43 | None recorded |
| plp | desktop | `main#main > header.cHeading > hgroup > h1` | — | 56 | 0.0160 · `body > main#main > article.cContent` |
| pdp | mobile | `article.Product-Page > section.product-overview > div.section-text > p` | — | 51 | 0.1759 · `body > main#main > article.Product-Page > section.Product-Hero-Area` |
| pdp | desktop | `header.site-header > div.hBottom > a.hLogo > img` | 3 | 37 | 0.0549 · `body > main#main > article.Product-Page > section.Product-Hero-Area` |

## Initial budgets

For the shared-shell phase, use the median request count and bytes below as ceilings under the same cold-load protocol. Each ceiling subtracts the observed navigation JSON and dialog module from that run before taking the median. Both are used by controls that were untouched during scoring. Keep the hover detector available. Validate savings alongside working first and repeat activations.

| Route | Profile | Requests | Bytes |
|---|---|---:|---:|
| home | mobile | 44 | 206,480 |
| home | desktop | 37 | 197,124 |
| plp | mobile | 52 | 273,003 |
| plp | desktop | 52 | 272,960 |
| pdp | mobile | 48 | 241,368 |
| pdp | desktop | 35 | 227,737 |

## Browser journey

The desktop journey used a fresh browser context at 1350 × 940, normal local network and CPU, and the default application delays. A separate 412 × 823 touch session exercised the same shared triggers. Each action log records the observed state after activation.

| Area | Observed behavior | What to keep or repair |
|---|---|---|
| Navigation | Hover left all dropdowns hidden. The top-level link opened the listing and the first product link opened the generated detail page at `/pdp-1`. | Keep the links. Repair the hover binding, which queries `.nav-item` while the header renders `.nav-item-l1`. |
| Store and ZIP | The first desktop store click missed. Enter opened the populated store dialog. ZIP opened by click and Enter and reused its partial. Escape returned focus to each opener. On touch, the first store tap opened it, the repeat tap and both ZIP attempts left dialogs closed. | Keep the working dialog and partial-loading paths. Check early activation and touch hit targets. The store request includes an explicit 1,500 ms demo delay. |
| Account and cart | Desktop click and Enter produced no populated account panel or cart dialog. Neither tap produced one on mobile. | Wire both triggers to their content. |
| Product listing | A separate boundary-by-boundary scroll started with 24 rendered tiles and reached 36, 48 and 60. Chrome recorded one successful endpoint response apiece for offsets 24, 36 and 48. | Keep the batch endpoint and visibility trigger. Include the next-batch preload when comparing startup budgets. |
| Product details | Clicking the second thumbnail kept the same hero URL. Locate in Store produced no dialog or availability request. In the mobile session Chrome could not tap either target. Scrolling the desktop page loaded all three recommendation carousels. | Wire gallery and availability controls, check the mobile layout, and keep the recommendation visibility trigger. Verify tile identity because the endpoint reads IDs but selects by offset. |

The desktop trace found no 50 ms renderer task enclosing the sampled inputs. The largest was 8.6 ms. The first successful store activation by keyboard occupied a 3.4 ms task including HTML parsing, layout and style updates. The first listing scroll occupied 1.1 ms including layout and pre-paint. The thumbnail click occupied 1.0 ms and the availability click 0.7 ms. These timings measure browser work even when the control failed to change state. The mobile PDP hero section shifted by 0.176 in all three cold loads. Lighthouse identified a gallery thumbnail without explicit dimensions in each shift.

[Desktop actions](evidence/journey.json) · [Touch attempts](evidence/touch.json) · [Batch responses](evidence/grid.json) · [Renderer tasks by input](interaction-tasks.csv) · [Desktop journey trace](evidence/journey.trace.json.gz)

The [evidence directory](evidence/) contains one gzip-compressed Lighthouse JSON report, Chrome trace and DevTools network log per scoring run. Names include route, profile and run number. Decompress a trace to open it in the DevTools Performance panel.
