# Dual-site offline review

Playwright used sandboxed Chromium with reduced motion at 1440 × 900, 768 × 1024 and 390 × 844. These are viewport captures of the two home pages, notice preview and pricing. Controls on the interest forms are intentionally disabled. Capture source is tests/launch.spec.mjs. The dashboard images used further down the story come from the recorded fixture build.

The first 390 px axe pass over 111 generated documents found contrast issues on the company evidence page and a skipped heading on the installation page. A follow-up check with the Copilot panel also found a nested landmark on both story routes. After corrections, the targeted axe rerun returned empty violation arrays for those four documents and the company home page. The initial capture run overlapped a rebuild. The separate capture rerun passed, as did the demonstration, search, pause and script-free checks. Rerun the whole suite after changing templates.

The private Worker passed five local tests. No live delivery or production approval is implied. The two home pages reached 100 in mobile Lighthouse accessibility, best practices and SEO with the loopback harness, using Lighthouse 13.0.1. The concurrent audit measured 75 and 79 in performance. That run missed the performance target. Retest in isolation before launch.
