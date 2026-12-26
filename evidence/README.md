# Kinatrel website verification

[Private Chrome run](https://github.com/DRG-X/roslens/actions/runs/50791274165/job/156741838521) · [Desktop](marketing-1440.webp) · [Tablet](marketing-768.webp) · [Phone](marketing-390.webp) · [Scan view](marketing-scan.webp)

## RosLens review at `c8a566f`

Chrome opened the twelve-page bundle with Playwright request interception. The [walkthrough](../tests/marketing.spec.mjs) passed with no page errors, external requests, axe violations or horizontal overflow. All pages were checked at 1440, 768 and 390 px. The homepage and eight supporting pages also passed at 1024 and 320 px. A second test opened the [portable copy](../portable.mjs) directly from disk, changed the recorded graph and followed the product link.

The desktop layout balances the product introduction against the arm. At tablet and phone widths the controls stay below the mechanism, clear of the gripper. The phone capture shows the model after Play. The scan view replaces the solid surface with the mesh while retaining the same pose. The walkthrough checked pause, scan, reduced motion, a fallback with WebGL disabled, mobile navigation, Escape to dismiss the dashboard capture and a synthetic contact draft.

The arm illustrates the company identity. The publisher and subscriber in the demo come from two recorded ROS 2 graphs. The walkthrough verified that the publisher appears first in both cases and that the reliability mismatch shows QOS-001. The build checks links, local assets, preview robots directives and [acceptance references](../../kinetra-internal/docs/ACCEPTANCE.md) for each gated [claim](../claims.py). Four Node tests passed for the mechanism and the draft.

## Mobile Lighthouse

The same private run measured a separate build with release metadata using Lighthouse 13.6.0 and request interception. The private preview keeps `noindex,nofollow`. Hosting and on-domain measurements remain pending.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Homepage | 97 | 100 | 100 | 92 |
| Recordings | 99 | 100 | 100 | 92 |

The homepage reached first contentful paint in 1.1 s and largest contentful paint in 2.5 s. Total blocking time was 0 ms and cumulative layout shift was 0.

## Previous site

Sandboxed Chromium opened the built bundle through hermetic Playwright request interception. The test switched the recorded fixture, prepared a synthetic feedback draft, checked viewport overflow and recorded no external requests or page errors. Axe passed on the draft form. The managed preview relay timed out independently, so the screenshots document the built bundle rather than a hosted preview.

On 9 December 2026, the eleven-page build passed its link and asset checks again. Chromium retested the homepage, feature pages, documentation and synthetic feedback flow across desktop, tablet and mobile widths. [Browser check](../tests/marketing.spec.mjs)

The recording feature page uses an actual capture of the dashboard answering a question from the generated sample bag. Its capture comes from the isolated browser test with `ROSLENS_BAG_SCREENSHOT` set. [Recording panel capture](../assets/bag-evidence.webp) · [Capture test](../../roslens/packages/web/tests/bag-questions.spec.mjs)

The twelve-page candidate adds local acceptance references alongside product claims. The build rejects a claim whose referenced acceptance row is missing or does not begin with a passing result. Chromium followed the recording export claim to WEB.10, rendered the preview at the three widths above and passed the local request, viewport and Axe checks. The dashboard and recording images are actual product captures from the fixture runs. [Acceptance ledger](../../kinetra-internal/docs/ACCEPTANCE.md) · [Claim builder](../claims.py)

### Historical Lighthouse results

Lighthouse 13.6.0 ran a mobile navigation audit against the actual static bundle using request interception in sandboxed Chromium. The local release-metadata build uses a separate output directory. The default preview retains `noindex,nofollow`.

| Build and page | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Private homepage | 81 | 100 | 100 | 58 |
| Release-metadata homepage | 99 | 100 | 100 | 92 |
| Release-metadata recording page | 100 | 100 | 100 | 92 |

The private homepage was measured while the runner also compiled a ROS workspace. Both release-metadata pages cleared the 90-point target locally. The robots.txt audit could not fetch through the interception harness. The build separately verifies both generated robots directives. The managed preview relay and deployed-site scores remain pending.

The recording page retained 100/100/100/92 after adding the numeric export example. The updated bundle passed Chromium viewport and Axe checks, and the example produced the expected `/status` CSV row with timestamp `1700000006000000000` and value `12.0`.

## Reproduce the audit

Run the optional audit with a disposable tooling directory and an installed, sandboxed Chromium.

```sh
make audit
```
