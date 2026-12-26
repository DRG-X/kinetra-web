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
  await page.locator(".tabs button").getByText("Docker").click();
  await expect(page.locator(".install-options pre:visible")).toContainText(
    "docker run",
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
  await expect(page.locator(".install-options pre:visible")).toHaveCount(5);
  await expect(
    page.getByText("engineering note", { exact: true }),
  ).toBeVisible();
  await context.close();
});

test("Kinetra shows the arm in the mission and the joint on both Kinex surfaces", async ({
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
  await page.goto("http://127.0.0.1:4174/kbeacon/");
  await expect(page).toHaveTitle(/KBeacon/);
  await page.getByRole("link", { name: "Install", exact: true }).click();
  await expect(page).toHaveURL(/\/kbeacon\/install\/$/);
  await expect(page.locator('input[name="list"]')).toHaveValue(
    "kbeacon-updates",
  );
});
