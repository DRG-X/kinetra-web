# KINETRA website for RosLens

The site renders a local demonstration from two ROS 2 graph captures. The illustrative arm runs independently of the diagnostic data and has no connection to a physical robot. The company and product names live in [build.py](build.py). Screenshots retain the application branding from the recorded builds.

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

The [workflow](.github/workflows/marketing-preview.yml) runs by manual dispatch on main or the explicit `[kinetra preview]` marker on a main push. Restrict the `site-review` environment to protected main and approved reviewers. Set `ROSLENS_SHA` and `INTERNAL_SHA` to the reviewed sibling commit IDs. Supply `SITE_INPUTS_READ` as an environment secret restricted to read-only contents for those two repositories in the same organization. The workflow checks out only the ledger from the internal working tree. No pull request event or deploy step is configured. Use included compute with paid overages blocked.

Download the `kinetra-review` artifact within 14 days. Extract it and open `review/index.html` directly from disk. The archive contains the offline copy and browser captures. Hosting and publication require a separate founder decision.

## Static build boundaries

Keep the Python build so the fixture readers and evidence ledger remain the source of claims. Both origin settings are optional together for offline builds. For a local release metadata audit, set SITE_URL and PRODUCT_URL to bare HTTPS origins. The current preview remains a combined directory. Only reviewed release builds add Open Graph URLs. Relative links continue to work offline.

```sh
SITE_URL=https://example.org PRODUCT_URL=https://app.example.org \
  uv run --project ../roslens --locked python build.py --release-metadata --output .audit/release
```

The combined JavaScript budget is 32 KiB uncompressed across all static modules. The original three modules use 23,934 bytes. The guard inspects all emitted files and names, including binary strings, and rejects source maps and restricted asset formats. A full Git checkout is required for the separate commit text, path and blob scan. The digest list covers only the specified terms and serves as a regression check. It cannot establish that imagery, compressed metadata or alternate wording is safe. Manually review assets and copy before distribution.
