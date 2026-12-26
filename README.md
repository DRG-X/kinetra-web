# Kinatrel and KBeacon websites

## Decision 01 · Shared Python build

Keep Python because it can consume the same typed recorded fixtures, rule documentation and acceptance ledger as the product. The static pages share templates, Geist and CSS. CSS view timelines cover scene entries and the data path. The company mission and product hero share an articulated WebGL arm. Pointer input is projected onto the gripper plane. The shoulder, elbow and wrist use an inverse kinematics solution with Three.js damping. This keeps emitted JavaScript below 32,768 uncompressed bytes per site. Preserve the original single-site preview as a separate regression fixture.

Run `make setup`, then `make test`. Serve the two generated, non-indexable preview trees in separate terminals.

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory sites/company
python3 -m http.server 4174 --bind 127.0.0.1 --directory sites/product
```

The launch generator accepts SITE_URL and PRODUCT_URL together as distinct HTTPS origins. When both are absent it uses two loopback origins. Preview builds restrict indexing regardless of origin. `make audit` uses reserved example domains and synthetic production settings in a separate tree.

`make browser` checks both trees, including every generated rule, scripted and script-free interactions, reduced motion and responsive captures. Browser tests intercept traffic locally and apply the generated CSP. They also follow the Kinatrel-to-KBeacon mobile download journey using a production-shaped Vercel build with reserved domains. `make test` also enforces full history and static file restrictions, the script budget, evidence references, links and Worker tests. For copy changes, compare each capability and number with its passing criteria. The software checkout supplies all rule descriptions. Reconfirm BETA.2 whenever changing the catalog.

## Vercel build

From reviewed sibling revisions, run `make setup` followed by `make test` and `make vercel OUT=/absolute/new/output-directory`. The company and product directories each contain a separate `.vercel/output/` with static files and routing configuration. The private acceptance ledger is read during the build and stays in the build environment. Neither output includes the Worker or any functions.

The build defaults to preview. For production, supply the settings documented in the [launch readiness record](../LAUNCH_READINESS.md). Confirm that the versioned GitHub release and both signature bundles are available before approving indexing or domain promotion. Reserve the Cloudflare Worker for a separately reviewed mail launch. The public website uses no signup, analytics, runtime database or server credentials.

The read-only qualification workflow on `launch/kbeacon-qualification` uses only a public product revision and the copy already visible in generated pages. Its `[kinatrel qualify]` marker runs Playwright, Lighthouse and the dependency audit without checking out the internal ledger or deploying anything. It uses reserved test origins. The protected website review workflow and actual release builds still use the reviewed ledger.

## Original single-site review

The site renders a local demonstration from two ROS 2 graph captures. The illustrative arm runs independently of the diagnostic data and has no connection to a physical robot. The company and product names live in [build.py](build.py). The launch screenshots use the recorded fixtures and the product screenshot tool in a disposable build with the OpenAPI title set to KBeacon API. The preview uses the existing lens command. The sibling software checkout and historical artifacts retain their original identifiers.

## Build and verify

Keep three sibling checkouts named `kinetra-web`, `roslens` and `kinetra-internal`. The build consumes the product’s locked Python workspace and Jazzy snapshots, plus the [acceptance ledger](../kinetra-internal/docs/ACCEPTANCE.md). Missing inputs fail the build. Keep all three checkouts on reviewed revisions.

Use Python 3.12, uv, Node.js 24, Make and sandboxed Chrome or Chromium. From this repository run the following commands.

```sh
make setup
make browser
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

`make test` runs formatting, lint, claim tests, static verification and the Node checks. `make browser` also verifies the portable bundle and runs the Playwright suite with axe, including direct access to the portable copy on disk. Set `ROSLENS_CHROMIUM` to choose the installed browser. `make audit` installs pinned Lighthouse and Puppeteer Core versions into `.audit/` and measures a separate release-metadata build there. The regular output in `dist/` retains the preview indexing restrictions.

Write a citation such as `[[M0.4]]` next to each capability or measurement. [claims.py](claims.py) checks the cited rows before rendering the evidence links. Verify wording against the scope of the underlying experiment. Keep private status notes out of page content. Observer performance language requires a passing M1.4 row and an explicit citation.

## Review

At `http://127.0.0.1:3000`, try the healthy graph and reliability mismatch. Check Scan, Pause motion and the WebGL fallback. The contact form prepares a draft in the browser without persistence or submission. The [historical captures](evidence/README.md) describe earlier revisions.

The [workflow](.github/workflows/marketing-preview.yml) runs by manual dispatch on main or the explicit `[kinetra preview]` marker on a main push. Restrict the `site-review` environment to protected main and approved reviewers. Set `RELEASE_REPOSITORY` to the approved GitHub owner and product repository. Set `ROSLENS_SHA` and `INTERNAL_SHA` to the reviewed sibling commit IDs. Supply `SITE_INPUTS_READ` as an environment secret restricted to read-only contents for those two repositories in the same organization. The workflow checks out only the ledger from the internal working tree. No pull request event or deploy step is configured. Use included compute with paid overages blocked.

Download the `kinetra-review` artifact within 14 days. Extract it and open `review/index.html` directly from disk. The archive contains the offline copy and browser captures. Hosting and publication require a separate founder decision.

## Static build boundaries

Keep the Python build so the fixture readers and evidence ledger remain the source of claims. Both origin settings are optional together for offline builds. For a local release metadata audit, set SITE_URL and PRODUCT_URL to bare HTTPS origins. The legacy build remains a combined directory. Only reviewed release builds add Open Graph URLs. Relative links continue to work offline.

```sh
SITE_URL=https://example.org PRODUCT_URL=https://app.example.org \
  uv run --project ../roslens --locked python build.py --release-metadata --output .audit/release
```

The combined JavaScript budget is 32 KiB uncompressed across all static modules. The original three modules use 23,934 bytes. The guard inspects all emitted files and names, including binary strings, and rejects source maps and restricted asset formats. A full Git checkout is required for the separate commit text, path and blob scan. The digest list covers only the specified terms and serves as a regression check. It cannot establish that imagery, compressed metadata or alternate wording is safe. Manually review assets and copy before distribution.

### Catalog review

The launch build checks each displayed rule heading and introductory paragraph against the SHA-256 digest in `launch/rule-excerpts.json`. Compare changed text with the corresponding rule implementation, fixtures and known limits. Record that review in BETA.2 before updating the entry. An unchanged rule count alone is insufficient. The check covers excerpt provenance. A human still needs to review the surrounding editorial copy against each passing evidence row.

## Kinatrel opening

The company homepage renders the three chapters in `launch/sequence.html` before the sticky site header. The instrument showcase and original outbound routes live in `launch/company.html`. The static document lays out the chapters in reading order. With motion enabled, `launch/sequence.mjs` derives the camera framing, text reveals and encoder angle from the distance scrolled through one sticky viewport. `#arm`, `#augmentation` and `#instruments` link directly to the corresponding stops. Short landscape windows retain the stacked layout.

The ring in `launch/particles.mjs` uses a seeded parametric surface. Adjust the initial shape there, then regenerate the fallback with `ROSLENS_CHROMIUM=/usr/bin/google-chrome node launch/poster.mjs` and rebuild both previews. The poster generator needs a WebGL-capable browser. Visitors can use the site with WebGL or JavaScript disabled.
