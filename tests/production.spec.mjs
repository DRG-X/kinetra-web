import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const prebuilt = process.env.KINATREL_TEST_PREBUILT;
const company = "https://kinatrel.example";
const product = "https://kbeacon.example";
const axe = await readFile("node_modules/axe-core/axe.min.js", "utf8");

test("the production install journey works on mobile with the public static payload", async ({
  browser,
}) => {
  test.skip(
    !prebuilt,
    "Run make browser to build the production-shaped fixture",
  );
  const destinations = new Map();
  for (const [origin, brand] of [
    [company, "company"],
    [product, "product"],
  ]) {
    const root = resolve(prebuilt, brand, ".vercel/output");
    const { routes } = JSON.parse(
      await readFile(root + "/config.json", "utf8"),
    );
    destinations.set(origin, {
      files: resolve(root, "static"),
      headers: routes[0].headers,
    });
  }

  const ordinary = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const blocked = [];
  try {
    await ordinary.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      const destination = destinations.get(url.origin);
      if (destination && route.request().method() === "GET") {
        const resource = resolve(
          destination.files,
          "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""),
        );
        if (resource.startsWith(destination.files + sep)) {
          await route.fulfill({ path: resource, headers: destination.headers });
          return;
        }
      }
      blocked.push(url.href);
      await route.abort();
    });
    const page = await ordinary.newPage();
    await page.goto(company + "/#instruments");
    await page.getByRole("link", { name: "Explore KBeacon" }).click();
    await expect(page).toHaveURL(product + "/");
    await page.getByRole("link", { name: "Run locally" }).click();
    await expect(page).toHaveURL(product + "/kbeacon/install/");
    const main = page.getByRole("main");
    await expect(
      main.getByRole("heading", { name: "Run KBeacon locally" }),
    ).toBeVisible();
    for (const [label, arch] of [
      ["x86_64", "amd64"],
      ["ARM64", "arm64"],
    ]) {
      const archive = await main
        .getByRole("link", { name: "Download " + label, exact: true })
        .getAttribute("href");
      expect(archive).toMatch(
        new RegExp(
          "/releases/download/v([0-9.]+)/kbeacon-\\1-linux-" +
            arch +
            "\\.tar\\.gz$",
        ),
      );
      await expect(
        main.getByRole("link", { name: label + " signature" }),
      ).toHaveAttribute("href", archive + ".sigstore.json");
    }
    await expect(main.locator("pre").first()).toContainText(
      "cosign verify-blob",
    );
    await expect(main.locator("form")).toHaveCount(0);
    await page.evaluate(axe);
    expect(
      await page.evaluate(async () => {
        await document.fonts.ready;
        const { violations } = await window.axe.run();
        return {
          violations: violations.map(({ id }) => id),
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      }),
    ).toEqual({ violations: [], overflow: false });
    expect(blocked).toEqual([]);
  } finally {
    await ordinary.close();
  }
});
