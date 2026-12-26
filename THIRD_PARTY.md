# Website notices and development dependencies

The static bundle self-hosts [Geist variable](https://github.com/vercel/geist-font/blob/d07fbc10040381664adb11ca590ba9402ee1914c/packages/next/dist/fonts/geist-sans/Geist-Variable.woff2) from Vercel and basement.studio. Retain the [SIL Open Font License 1.1](assets/geist-license.txt) with each copy of the font, including portable reviews. The original illustration, rendering code and Kinetra mark remain in this repository.

The [npm lockfile](package-lock.json) pins the site development tools. None are loaded by visitors. The portable review uses Rolldown to inline the site’s own modules.

| Dependency | License | Purpose |
| --- | --- | --- |
| Rolldown 1.3.4 | MIT | Package the offline review |
| Playwright Test 1.65.1 | Apache-2.0 | Browser walkthroughs |
| axe-core 4.10.3 | MPL-2.0 | Accessibility tests |
| Prettier 3.10.1 | MIT | Check formatting |
| Lighthouse 13.6.0 and Puppeteer Core 25.19.0 | Apache-2.0 | Optional audit inside the disposable .audit directory |

The static generator imports the sibling KBeacon workspace to evaluate the captured graphs. See its [dependency inventory](../roslens/docs/THIRD_PARTY.md) for locked Python packages. The review workflow uses pinned actions/checkout, actions/setup-node, astral-sh/setup-uv and actions/upload-artifact (MIT).

The product hero bundles Three.js 0.181.2 MathUtils under MIT via Rolldown. The build copies the package LICENSE into the product assets as three-license.txt. The shared typeface retains its distribution license in both trees.
