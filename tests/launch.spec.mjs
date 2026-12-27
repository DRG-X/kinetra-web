import { test, expect } from "@playwright/test";
import { readFile, readdir, mkdir } from "node:fs/promises";
import { resolve, sep } from "node:path";
const roots = { "127.0.0.1:4173": "company", "127.0.0.1:4174": "product" };
const axe = await readFile("node_modules/axe-core/axe.min.js", "utf8");
const screenshots = "screenshots/launch";
const failures = [];
test.beforeEach(async ({ page }) => {
  await mkdir(screenshots, { recursive: true });
  failures.length = 0;
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const site = roots[url.host];
    const root = resolve("sites", site || "unknown");
    const path = resolve(
      root,
      "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""),
    );
    if (
      !site ||
      !path.startsWith(root + sep) ||
      route.request().method() !== "GET"
    ) {
      failures.push(url.href);
      await route.abort();
      return;
    }
    const csp = (await readFile(root + "/_headers", "utf8"))
      .split("\n")[1]
      .split(": ")[1];
    await route.fulfill({
      path,
      headers: {
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
});
test.afterEach(() => {
  expect(failures).toEqual([]);
});

test("all launch routes meet axe, heading and mobile fit checks", async ({
  page,
}) => {
  test.setTimeout(480000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  for (const [host, brand] of Object.entries(roots)) {
    for (const file of (await readdir("sites/" + brand, { recursive: true }))
      .filter((file) => file.endsWith(".html"))
      .sort()) {
      await page.goto(
        "http://" + host + "/" + file.replace(/index\.html$/, ""),
      );
      await page.evaluate(axe);
      const result = await page.evaluate(async () => {
        await document.fonts.ready;
        const { violations } = await window.axe.run();
        return {
          issues: violations.map((v) => [
            v.id,
            v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
          ]),
          overflow: document.documentElement.scrollWidth > innerWidth,
          heading: document.querySelectorAll("h1").length,
        };
      });
      if (result.issues.length || result.overflow || result.heading !== 1)
        errors.push({ brand, file, ...result });
    }
  }
  expect(errors).toEqual([]);
});
test("launch captures and reduced motion", async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [port, route, name] of [
      [4173, "", "company"],
      [4174, "", "product"],
      [4173, "kinex/", "kinex"],
      [4174, "pricing/", "pricing"],
    ]) {
      await page.goto("http://127.0.0.1:" + port + "/" + route);
      await expect(page.locator("html")).toHaveAttribute("data-paused", "");
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: screenshots + "/" + name + "-" + width + ".jpg",
        quality: 88,
      });
      if (route) await expect(page.getByRole("textbox")).toBeDisabled();
    }
  }
});
test("manual pause, demo, filter and copy alternatives", async ({ page }) => {
  await page.goto("http://127.0.0.1:4174/");
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-paused", "");
  await page.locator('[data-scenario="healthy"]').click();
  await expect(page.locator("#fixture-evidence")).toContainText("/chatter");
  await page.locator(".tabs button").getByText("From source").click();
  await expect(page.locator(".install-options pre:visible")).toContainText(
    "npm run build",
  );
  await page.goto("http://127.0.0.1:4174/rules/");
  await page.getByRole("searchbox").fill("qos-001");
  await expect(page.locator(".catalog a:visible")).toHaveCount(1);
});
test("script-free comparison, commands and poster", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.host !== "127.0.0.1:4174") return route.abort();
    await route.fulfill({
      path:
        "sites/product" + (url.pathname === "/" ? "/index.html" : url.pathname),
    });
  });
  await page.goto("http://127.0.0.1:4174/");
  await expect(page.locator(".poster")).toBeVisible();
  await expect(page.locator(".install-options pre:visible")).toHaveCount(3);
  await expect(
    page.getByText("engineering note", { exact: true }),
  ).toBeVisible();
  await context.close();
});

test("Kinatrel shows the arm in the mission and the joint on both Kinex surfaces", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:4173/#mission");
  await expect(page.locator("#mission .poster")).toBeVisible();
  await expect(page.locator("#mission [data-scan]")).toBeVisible();
  await expect(page.locator("#instruments h2")).toHaveText("KBeacon");
  await expect(page.locator("#next .joint")).toHaveJSProperty(
    "naturalWidth",
    920,
  );
  await page.getByRole("link", { name: "Kinex 01", exact: true }).click();
  await expect(page.locator(".kinex-teaser .joint")).toHaveJSProperty(
    "naturalWidth",
    920,
  );
  await page.goto("http://127.0.0.1:4173/#instruments");
  await page.getByRole("link", { name: "Explore KBeacon" }).click();
  await expect(page).toHaveTitle(/KBeacon/);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Install", exact: true })
    .click();
  await expect(page).toHaveURL(/\/kbeacon\/install\/$/);
  await expect(page.locator('input[name="list"]')).toHaveValue(
    "kbeacon-updates",
  );
});

test("the opening hands off to product navigation and reverses on scroll", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4173/");
  const header = page.locator(".site-head");
  const arm = page.locator(".stage");
  const motion = page.locator("[data-pause]");
  const next = page.locator(".advance");
  await expect(header).not.toBeInViewport();
  await expect(arm).toBeHidden();
  await next.click();
  await expect(arm).toBeInViewport();
  await expect(page.locator(".mechanics .message")).toHaveCSS("opacity", "1");
  await expect(header).not.toBeInViewport();
  await page.mouse.move(250, 370);
  await arm.locator("[data-scan]").click();
  await expect(arm).toHaveClass(/scanning/);
  // Use the visible button coordinates so Playwright's automatic centering
  // doesn't move the sticky scene before the click.
  const box = await motion.boundingBox();
  await page.mouse.click(box.x + box.width - 20, box.y + 20);
  await expect(page.locator("#mission")).not.toHaveClass(/rolling/);
  await expect(motion).toBeInViewport();
  await expect(motion).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#mission")).toHaveClass(/rolling/);
  await expect(next).toHaveAttribute("href", "#augmentation");
  await next.click();
  await expect(page.locator(".reach .message")).toHaveCSS("opacity", "1");
  await expect(header).not.toBeInViewport();
  await page.evaluate(axe);
  const contrast = await page.evaluate(async () => {
    const result = await window.axe.run({ runOnly: ["color-contrast"] });
    return result.violations.map((v) => v.nodes.map((n) => n.target));
  });
  expect(contrast).toEqual([]);
  await next.click();
  await expect(header).toBeInViewport();
  await expect(page.locator("#instruments h2")).toBeInViewport();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(next).toHaveAttribute("href", "#arm");
  await expect(header).not.toBeInViewport();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#mission")).not.toHaveClass(/rolling/);
  await expect(page.locator(".field")).not.toHaveClass(/live/);
});

test("the company paints its poster before starting the particle renderer", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args) {
      if (this.closest(".field")) {
        this.dataset.contextRequested = "";
        return null;
      }
      return getContext.apply(this, args);
    };
  });
  await page.goto("http://127.0.0.1:4173/");
  const canvas = page.locator(".field canvas");
  const poster = page.locator(".field img");
  await expect(poster).toBeVisible();
  await expect(poster).toHaveJSProperty(
    "currentSrc",
    "http://127.0.0.1:4173/assets/field.webp",
  );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => resolve())),
  );
  await expect(canvas).not.toHaveAttribute("data-context-requested", "");
  await page.mouse.move(250, 180);
  await expect(canvas).toHaveAttribute("data-context-requested", "");
  await expect(poster).toBeVisible();
});

test("the company reserves the opening layout before its animation downloads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseModule;
  const waitForLayout = new Promise((resolve) => (releaseModule = resolve));
  await page.route("**/sequence.mjs", async (route) => {
    await waitForLayout;
    await route.fallback();
  });
  try {
    await page.goto("http://127.0.0.1:4173/", { waitUntil: "commit" });
    await expect(page.locator("#mission")).toHaveClass(/rolling/);
    const opening = page.locator(".intro");
    await expect(
      opening.getByRole("heading", { name: "Kinatrel" }),
    ).toBeVisible();
    const start = await opening.boundingBox();
    releaseModule();
    await page.waitForLoadState("load");
    expect(await opening.boundingBox()).toEqual(start);
  } finally {
    releaseModule();
  }
});

test("the story works without WebGL on touch screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("http://127.0.0.1:4173/");
  const poster = page.locator(".field img");
  await expect(poster).toBeVisible();
  await expect(poster).toHaveJSProperty(
    "currentSrc",
    "http://127.0.0.1:4173/assets/field-720.webp",
  );
  await page.locator(".advance").click();
  await expect(page.locator(".stage")).toHaveClass(/static-model/);
  await expect(page.locator(".stage .poster")).toBeInViewport();
  await page.locator("[data-scan]").click();
  await expect(page.locator(".stage")).toHaveClass(/scanning/);
  await page.goto("http://127.0.0.1:4173/#instruments");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.locator("#navigation")).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeFocused();
});

test("Kinatrel keeps one accessible wordmark and stationary hit areas during pointer motion", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4173/");
  await expect(page).toHaveTitle("Kinatrel");
  const title = page.getByRole("heading", { name: "Kinatrel", exact: true });
  const letters = title.locator(".letter");
  await expect(letters).toHaveCount(8);
  const original = await title.boundingBox();
  const a = letters.nth(3);
  await a.hover();
  await expect
    .poll(() => a.evaluate((el) => parseFloat(getComputedStyle(el).fontWeight)))
    .toBeGreaterThan(850);
  await expect
    .poll(() =>
      a
        .locator("span")
        .evaluate((el) => parseFloat(getComputedStyle(el).scale.split(" ")[1])),
    )
    .toBeGreaterThan(1.25);
  await expect(letters.last()).toHaveCSS("font-weight", "520");
  expect(await title.boundingBox()).toEqual(original);
  await page.mouse.move(5, 5);
  await expect(a).toHaveCSS("font-weight", "520");
  await page.evaluate(() =>
    document
      .querySelector("#instruments")
      .scrollIntoView({ behavior: "instant" }),
  );
  const brand = page
    .getByRole("banner")
    .getByRole("link", { name: "Kinatrel", exact: true });
  await expect(brand).toBeInViewport();
  const nav = page.locator("#navigation a").first();
  const bounds = await nav.boundingBox();
  await page.mouse.move(bounds.x + 4, bounds.y + bounds.height / 2);
  await expect
    .poll(() =>
      nav
        .locator("span")
        .evaluate((el) => parseFloat(getComputedStyle(el).translate)),
    )
    .toBeLessThan(-1);
  expect(await nav.boundingBox()).toEqual(bounds);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(nav.locator("span")).toHaveCSS("translate", "none");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await a.hover();
  await expect(a).toHaveCSS("font-weight", "520");
  await expect(title).toHaveText("Kinatrel");
});

test("ambient water responds in empty space, settles and respects motion controls", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4173/");
  await expect(page.locator("h1 .letter")).toHaveCount(8);
  const canvas = page.locator(".film > .wake");
  const sweep = async () => {
    await page.mouse.move(140, 154);
    await page.mouse.move(430, 170, { steps: 6 });
  };
  await sweep();
  await expect(canvas).toHaveCSS("pointer-events", "none");
  await expect(canvas).toHaveAttribute("aria-hidden", "true");
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const { data } = element
          .getContext("2d")
          .getImageData(0, 0, element.width, element.height);
        return data.some((value, i) => i % 4 === 3 && value > 5);
      }),
    )
    .toBe(true);
  await expect(canvas).toHaveCount(0);
  await sweep();
  await expect(canvas).toBeAttached();
  await page.getByRole("button", { name: "Pause motion" }).click();
  await sweep();
  await expect(page.locator(".wake")).toHaveCount(0);
  await page.getByRole("button", { name: "Play motion" }).click();
  await sweep();
  await expect(canvas).toBeAttached();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sweep();
  await expect(page.locator(".wake")).toHaveCount(0);
});

test("product heading keeps its name and line breaks while the letters respond", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4174/");
  const title = page.getByRole("heading", {
    name: "The topic is there. Where’s the data?",
    exact: true,
  });
  const letter = title.locator(".letter").nth(4);
  await expect(letter).toBeVisible();
  const bounds = await title.boundingBox();
  await letter.hover();
  await expect
    .poll(() =>
      letter.evaluate((el) => parseFloat(getComputedStyle(el).fontWeight)),
    )
    .toBeGreaterThan(720);
  expect(await title.boundingBox()).toEqual(bounds);
  await expect(title.locator("br")).toHaveCount(1);
});
