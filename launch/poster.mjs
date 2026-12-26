// Regenerate the no-script and reduced-motion still after editing the shader.
// Run from the repo root with ROSLENS_CHROMIUM set to a local Chrome binary.
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.ROSLENS_CHROMIUM,
  chromiumSandbox: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const source = await readFile("launch/particles.mjs", "utf8");
  const image = await page.evaluate(async (source) => {
    const module = URL.createObjectURL(
      new Blob([source], { type: "text/javascript" }),
    );
    const { particles } = await import(module);
    const canvas = document.createElement("canvas");
    const output = document.createElement("canvas");
    output.width = output.height = canvas.width = canvas.height = 1200;
    const draw = particles(canvas);
    if (!draw) throw new Error("The particle renderer requires WebGL");
    draw(0, 0, 0, 0, 0, 0, 0);
    const context = output.getContext("2d");
    context.fillStyle = "#f4f5f7";
    context.fillRect(0, 0, 1200, 1200);
    context.drawImage(canvas, 0, 0);
    return output.toDataURL("image/webp", 0.88);
  }, source);
  await writeFile(
    "launch/field.webp",
    Buffer.from(image.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
}
