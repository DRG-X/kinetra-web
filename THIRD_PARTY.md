# Website notices and development dependencies

The static bundle self-hosts [Geist variable](https://github.com/vercel/geist-font/blob/d07fbc10040381664adb11ca590ba9402ee1914c/packages/next/dist/fonts/geist-sans/Geist-Variable.woff2) from Vercel and basement.studio. Retain the [SIL Open Font License 1.1](assets/geist-license.txt) with each copy of the font, including portable reviews. The original illustration, rendering code and Kinatrel mark remain in this repository.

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

The company opening adapts the pointer falloff and seeded motion of [React Bits Particles-JS-CSS](https://reactbits.dev/r/Particles-JS-CSS.json) and the staggered text transforms of [ScrollFloat-JS-CSS](https://reactbits.dev/r/ScrollFloat-JS-CSS.json). See [David Haz’s MIT + Commons Clause notice](launch/react-bits-license.txt), included in the company build. The local adaptations use native WebGL and scroll progress.

The launch pages adapt [VariableProximity-JS-CSS](https://reactbits.dev/r/VariableProximity-JS-CSS.json) and [Magnet-JS-CSS](https://reactbits.dev/r/Magnet-JS-CSS.json) from React Bits. Both builds include the [license notice](launch/react-bits-license.txt). The adaptations use Geist’s weight axis, fixed letter advances and CSS transitions on the contents of stationary controls.
