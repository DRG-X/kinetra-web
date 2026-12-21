// Bundle only the private review copy so it works directly from a ZIP after extraction.
// Use the same locked bundler as the dashboard. The hosted site keeps native modules.
import { cp, readFile, readdir, writeFile } from "node:fs/promises";
import { rolldown } from "rolldown";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("dist/", import.meta.url));
const output = fileURLToPath(new URL("review/", import.meta.url));
const bundle = await rolldown({ input: join(source, "assets/site.js") });
await cp(source, output, { recursive: true });
await bundle.write({
  file: join(output, "assets/review.js"),
  format: "iife",
  codeSplitting: false,
});
await bundle.close();

for (const name of await readdir(output)) {
  if (!name.endsWith(".html")) continue;
  const path = join(output, name);
  const page = await readFile(path, "utf8");
  const moduleTag = '<script type="module" src="assets/site.js"></script>';
  if (!page.includes(moduleTag) || !page.includes("noindex,nofollow")) {
    throw new Error("Expected a private preview in dist");
  }
  await writeFile(
    path,
    page.replace(moduleTag, '<script defer src="assets/review.js"></script>'),
  );
}
