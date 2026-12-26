import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const origin = "https://kbeacon.test";
const extensionTypes = new Map([
  ["html", "text/html"],
  ["css", "text/css"],
  ["js", "text/javascript"],
  ["mjs", "text/javascript"],
  ["json", "application/json"],
  ["webp", "image/webp"],
  ["png", "image/png"],
  ["txt", "text/plain"],
  ["woff2", "font/woff2"],
  ["svg", "image/svg+xml"],
]);

const folder = process.env.ROSLENS_MARKETING_TEST_CAPTURES;
async function mount({ page, context }, output = "dist") {
  const directory = fileURLToPath(new URL("../" + output, import.meta.url));
  const external = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      external.push(url.origin);
      await route.abort();
      return;
    }
    const path = resolve(
      directory,
      `.${url.pathname === "/" ? "/index.html" : url.pathname}`,
    );
    if (!path.startsWith(directory + sep))
      throw new Error("Bundle path escaped fixture directory");
    const contentType = extensionTypes.get(path.split(".").at(-1));
    if (!contentType) throw new Error("Unexpected static asset type");
    await route.fulfill({ body: await readFile(path), contentType });
  });
  return () => {
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  };
}
const axePath = fileURLToPath(import.meta.resolve("axe-core/axe.min.js"));
async function checkAccessibility(page) {
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => {
    const finite = document.getAnimations().filter((effect) => {
      return (
        effect.timeline === document.timeline &&
        effect.effect?.getTiming().iterations !== Infinity
      );
    });
    await Promise.allSettled(finite.map((effect) => effect.finished));
    const { violations } = await window.axe.run();
    return violations.map(({ id, nodes }) => [
      id,
      nodes.map((node) => [node.target, node.failureSummary]),
    ]);
  });
  expect(results, page.url()).toEqual([]);
}

test.describe("site walkthrough", () => {
  test.describe.configure({ timeout: 90_000 });
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    test(`the product demo fits ${width} pixels`, async ({ page, context }) => {
      const verified = await mount({ page, context });
      await page.setViewportSize({ width, height });
      await page.goto(origin);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText("QOS-001", { exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      const stage = page.locator(".stage");
      const play = page.getByRole("button", { name: "Play motion" });
      await expect(page.locator(".rendered").or(play)).toBeVisible();
      if (await play.isVisible()) await play.click();
      await expect(stage).toHaveClass(/rendered|static-model/);
      if (folder) {
        await page.evaluate(() => document.fonts.ready);
        console.log(width, await stage.getAttribute("class"));
        await page.screenshot({
          path: resolve(folder, `marketing-${width}.png`),
          fullPage: true,
          animations: "disabled",
        });
      }
      if (width === 390) {
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          "KBeacon",
        );
        const brand = page.getByRole("link", { name: "Kinatrel" }).first();
        await expect(brand).toBeVisible();
        const pause = page.getByRole("button", { name: "Pause motion" });
        await pause.click();
        await expect(page.locator("html")).toHaveAttribute("data-paused", "");
        const model = page.locator(".model");
        const solid = await model.screenshot();
        await page.getByRole("button", { name: "Scan view" }).click();
        const scan = page.locator("[data-scan]");
        await expect(scan).toHaveAttribute("aria-pressed", "true");
        await expect
          .poll(async () => (await model.screenshot()).equals(solid))
          .toBe(false);
        if (folder) {
          await page.screenshot({
            path: resolve(folder, "marketing-scan.png"),
          });
        }
        await page.getByRole("button", { name: "Play motion" }).click();
      }
      verified();
    });
  }
  test("compare recordings and draft feedback offline", async ({
    page,
    context,
  }) => {
    const verified = await mount({ page, context });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    await page.getByRole("link", { name: "Try the demo" }).click();
    await expect(page.locator("#demo")).toBeInViewport();
    await page.getByRole("button", { name: "Healthy graph" }).click();
    await expect(page.getByText("No reliability mismatch")).toBeVisible();
    const source = page.locator(".endpoints dt").first();
    await expect(source).toHaveText("Publisher");
    await page.getByRole("button", { name: "Reliability mismatch" }).click();
    await expect(page.getByText("QOS-001", { exact: true })).toBeVisible();
    await expect(source).toHaveText("Publisher");
    await page
      .getByRole("button", { name: "Enlarge dashboard capture" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await page.getByRole("link", { name: "Early access", exact: true }).click();
    await page.getByLabel("Request type").selectOption("Feedback");
    await page
      .getByLabel("Workflow or scenario")
      .fill("Synthetic obstacle fixture");
    await page.getByRole("button", { name: "Prepare draft" }).click();
    await expect(page.getByLabel("Review your draft")).toHaveValue(
      /Synthetic obstacle fixture/,
    );
    await checkAccessibility(page);
    verified();
  });
  test("explore product features and follow acceptance references", async ({
    page,
    context,
  }) => {
    const verified = await mount({ page, context });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + "/contact.html");
    for (const [link, title] of [
      ["Explore graph diagnostics", "Follow a finding into the graph"],
      ["Explore recording analysis", "Find the evidence in a recording"],
      ["Explore workspace tools", "Link source changes to observed behavior"],
    ]) {
      await page.getByRole("button", { name: "Menu" }).click();
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "Product" })
        .click();
      await page.getByRole("link", { name: link }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
      if (link === "Explore recording analysis") {
        await expect(
          page.getByText(/CSV or Parquet with integer nanosecond/),
        ).toBeVisible();
      }
      for (const width of [1440, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
      await checkAccessibility(page);
    }
    await page.getByRole("button", { name: "Menu" }).click();
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Documentation" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Explore a sample recording" }),
    ).toBeVisible();
    await checkAccessibility(page);
    await page.getByRole("link", { name: "WEB.10", exact: true }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Acceptance evidence" }),
    ).toBeVisible();
    await expect(page.locator("#web-10")).toContainText(
      "recording slice in CSV and Parquet",
    );
    await checkAccessibility(page);
    verified();
  });
  test("reduced motion, keyboard access and WebGL fallback", async ({
    page,
    context,
  }) => {
    const verified = await mount({ page, context });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of [
      "/",
      "/product.html",
      "/blog.html",
      "/article.html",
      "/privacy.html",
      "/changelog.html",
      "/contact.html",
      "/docs.html",
      "/evidence.html",
    ]) {
      await page.goto(origin + path);
      await expect(page.locator("html")).toHaveAttribute("data-paused", "");
      for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        if (folder && width === 1440 && path !== "/") {
          const name = path.slice(1, -5);
          await page.screenshot({
            path: resolve(folder, `marketing-${name}.png`),
            fullPage: true,
          });
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
      await checkAccessibility(page);
    }
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...options) {
        if (type === "webgl") return null;
        return getContext.call(this, type, ...options);
      };
    });
    await page.goto(origin);
    await page.getByRole("button", { name: "Scan view" }).click();
    await expect(page.locator(".poster")).toBeVisible();
    await expect(page.locator(".stage")).not.toHaveClass(/rendered/);
    verified();
  });
});

async function checkPortable(page, url) {
  await page.goto(url);
  await expect(page.getByText("QOS-001", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Scan view" }).click();
  await page.getByRole("button", { name: "Healthy graph" }).click();
  await expect(page.getByText("No reliability mismatch")).toBeVisible();
  await page.getByRole("link", { name: "Explore KBeacon" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test("portable copy works with no network", async ({ page, context }) => {
  const verified = await mount({ page, context }, "review");
  await checkPortable(page, origin);
  verified();
});

test("portable copy opens directly from disk", async ({ page }) => {
  await checkPortable(
    page,
    new URL("../review/index.html", import.meta.url).href,
  );
});
