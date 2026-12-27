import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const [tools, directory, file, output] = process.argv.slice(2);
if (!tools || !directory || !file || !output || !/^[a-z-]+\.html$/.test(file)) {
  throw new Error(
    "Pass the audit tools directory, static output, page and JSON report path",
  );
}
const requireTool = createRequire(resolve(tools, "package.json"));
const { default: lighthouse } = await import(
  pathToFileURL(requireTool.resolve("lighthouse"))
);
const puppeteer = requireTool("puppeteer-core");
const root = resolve(directory);
// Lighthouse reads robots.txt via CDP outside page interception. Serve the
// exact generated file on ephemeral loopback for release builds.
const robots = await readFile(resolve(root, "robots.txt")).catch(() => null);
const headers = await readFile(resolve(root, "_headers"), "utf8").catch(
  () => null,
);
const server = robots
  ? createServer((request, response) => {
      if (request.url === "/robots.txt") {
        response.writeHead(200, { "Content-Type": "text/plain" });
        response.end(robots);
      } else {
        response.writeHead(404);
        response.end();
      }
    })
  : null;
if (server)
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = server
  ? "http://127.0.0.1:" + server.address().port
  : "https://kbeacon.test";
const types = new Map([
  [".html", "text/html"],
  [".css", "text/css"],
  [".js", "text/javascript"],
  [".mjs", "text/javascript"],
  [".json", "application/json"],
  [".webp", "image/webp"],
  [".png", "image/png"],
  [".txt", "text/plain"],
  [".woff2", "font/woff2"],
  [".svg", "image/svg+xml"],
]);
const browser = await puppeteer.launch({
  executablePath: process.env.ROSLENS_CHROMIUM ?? "/usr/bin/chromium",
  headless: true,
  args: ["--disable-background-networking", "--no-first-run"],
});
const foreign = new Set();
const errors = [];
try {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("request", async (request) => {
    const url = new URL(request.url());
    if (url.origin !== origin) {
      foreign.add(url.origin);
      await request.abort();
      return;
    }
    const path = resolve(root, `.${url.pathname}`);
    const contentType = types.get(extname(path));
    const body =
      path.startsWith(root + sep) && contentType
        ? await readFile(path).catch(() => null)
        : null;
    await request.respond(
      body
        ? {
            status: 200,
            contentType,
            body,
            headers: headers
              ? {
                  "Content-Security-Policy": headers
                    .split("\n")[1]
                    .split(": ")[1],
                }
              : {},
          }
        : { status: 404, contentType: "text/plain", body: "Unknown asset" },
    );
  });
  const report = await lighthouse(
    origin + "/" + file,
    {
      logLevel: "error",
      disableStorageReset: true,
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
    },
    undefined,
    page,
  );
  if (!report || report.lhr.runtimeError || foreign.size || errors.length) {
    throw new Error(
      JSON.stringify({
        runtime: report?.lhr.runtimeError,
        foreign: [...foreign],
        errors,
      }),
    );
  }
  const { lhr } = report;
  await writeFile(output, JSON.stringify(lhr, null, 2) + "\n");
  console.log(
    JSON.stringify(
      {
        lighthouse: lhr.lighthouseVersion,
        scores: Object.fromEntries(
          Object.entries(lhr.categories).map(([name, category]) => [
            name,
            Math.round(100 * category.score),
          ]),
        ),
        metrics: Object.fromEntries(
          [
            "first-contentful-paint",
            "largest-contentful-paint",
            "total-blocking-time",
            "cumulative-layout-shift",
            "speed-index",
          ].map((id) => [id, lhr.audits[id]?.displayValue]),
        ),
        warnings: lhr.runWarnings,
        diagnostics: Object.fromEntries(
          [
            "cls-culprits-insight",
            "lcp-breakdown-insight",
            "lcp-discovery-insight",
            "robots-txt",
          ]
            .filter(
              (id) => lhr.audits[id]?.score !== 1 && lhr.audits[id]?.details,
            )
            .map((id) => [id, lhr.audits[id].details.items?.slice(0, 4)]),
        ),
      },
      null,
      2,
    ),
  );
  if (headers) {
    for (const [name, category] of Object.entries(lhr.categories)) {
      if (Math.round(100 * category.score) < (name === "performance" ? 90 : 95))
        process.exitCode = 1;
    }
  }
} finally {
  server?.close();
  await browser.close();
}
