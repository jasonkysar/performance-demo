# Project Name: [Your App / Feature Name]

## 1. Purpose & Problem Statement
- **Goal:** The goal: Hit 100 on Lighthouse Score on 3 pages: Home, Product Listing Page (PLP) and Product Details Page (PDP), handily pass Core Web Vitals and have the pages feel snappy and utilize features like view transitions, hover intent and performance patterns that allow components to load when necessary only.
- **Target Users:** This will be a demo site for the development team, showcasing how to integrate similar performance features in the main website.
- **Problem:** Slow-loading pages and INP issues.

## 2. Scope
### In Scope (MVP)
- A header and footer like the one on www.athome.com, optimized for speed of loading, little or no initialization js, and very reduced payloads (html, scripts, stylesheets); placeholder content can occupy the middle; the various dropdowns and dialogs should load on demand.
- A product listing page that has lazy-loading tiles, mirroring the one on www.athome.com/accent-chairs; utilizing various imports depending on the situation (dynamic, interaction, visibility).
- A product detail page that loads optimally, its various components (gallery, availability, recommendations) each importing/loading properly.
- Make sure that there is some mechanism for logging/showing what is happening behind the scenes.  Possibly a dial for making things step-based or slower so that the developers can grasp what is happening behind the scenes. Also a way to overlay documentation or links on the demo site when appropriate.
- A handful of simple, clearly documented, helpers that can be utilized for the various peformance skills that are demonstrated.
- The demo site should be able to be be pulled down from a repo and installed locally.  We'll build the repo later.

### Out of Scope (Non-Goals)
*Strict guardrail: Do not build, scaffold, or add dependencies for these items.*
- This is a demo site and we don't need theming or internationization.
- No permissions

## 3. User Flows & Acceptance Criteria
### Flow 1: [Primary Action, e.g., Filtering & Exporting Data]
1. User should be able to hover to open the mega nav (candidate for hover intent)
2. User should be able to click to open the cart, account dropdown, store locator dialog and zip code dialog.
3. User should be able to scroll the PLP and products should load in automatically as necessary.
4. User should be able to open the PDP and use the gallery and see product recommendations (candidate for import-on-visiblity)

## 4. Technical Architecture & Constraints
- **Frontend:** No reactive frameworks, vanilla js, fetch for ajax, shims when necessary, progressive fallbacks preferred.  Keystone library.
- **Backend / API:** Node.js or Bun, APIs should exist for loading tiles, partials, etc
- **Database / Storage:**  no database, just static files
- **Key Integrations:** Lighthouse scoring will be done through synthetic monitoring, assumptions can be made about approximate savings in requests and total bytes

## 5. Success Metrics
### Product & UX Metrics
- Users should see no noticable lag, pages should transition nicely and loading should take place behind the scenes when reasonable
- All screens should be pass core web vitals and any other web vitals

### Engineering & Quality Metrics
- Shoot for "Great" in the Web Vitals (assume slower in production)
| **Metric** | **Category** | **Great *(Practical Target)*** | **Good *(Official Pass)*** | **Needs Improvement (NI)** | **Poor** |
|---|---|---|---|---|---|
| **LCP** (Largest Contentful Paint) | Core Web Vital | ≤ 1.5 s | ≤ 2.5 s | > 2.5 s – 4.0 s | > 4.0 s |
| **INP** (Interaction to Next Paint) | Core Web Vital | ≤ 100 ms | ≤ 200 ms | > 200 ms – 500 ms | > 500 ms |
| **CLS** (Cumulative Layout Shift) | Core Web Vital | ≤ 0.05 | ≤ 0.1 | > 0.1 – 0.25 | > 0.25 |
| **TTFB** (Time to First Byte) | Supporting (Field/Lab) | ≤ 300 ms | ≤ 0.8 s (800 ms) | > 0.8 s – 1.8 s | > 1.8 s |
| **FCP** (First Contentful Paint) | Supporting (Field/Lab) | ≤ 1.0 s | ≤ 1.8 s | > 1.8 s – 3.0 s | > 3.0 s |
| **TBT** (Total Blocking Time)* | Supporting (Lab) | ≤ 100 ms | ≤ 200 ms (Mobile) / ≤ 150 ms (Desktop) | > 200 – 600 ms (Mobile) / > 150 – 350 ms (Desktop) | > 600 ms (Mobile) / > 350 ms (Desktop) |
| **TTI** (Time to Interactive)* | Supporting (Lab) | ≤ 2.5 s | ≤ 3.8 s | > 3.8 s – 7.3 s | > 7.3 s |
| **Speed Index (SI)*** | Supporting (Lab) | ≤ 2.0 s | ≤ 3.4 s (Mobile) / ≤ 1.3 s (Desktop) | > 3.4 – 5.8 s (Mobile) / > 1.3 – 2.3 s (Desktop) | > 5.8 s (Mobile) / > 2.3 s (Desktop) |
| **FID** (First Input Delay) | Retired (Legacy) | ≤ 50 ms | ≤ 100 ms | > 100 ms – 300 ms | > 300 ms |
