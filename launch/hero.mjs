// Preserve the small, tested renderer and use Three.js for frame-rate-independent interpolation.
import { rolldown } from "rolldown";
import { readFile, copyFile } from "node:fs/promises";
const source = await readFile("assets/arm.mjs", "utf8");
const previous = "current + (goal - current) * (1 - Math.exp(-12 * dt))";
if (!source.includes(previous)) throw new Error("Review hero interpolation");
const bundle = await rolldown({
  input: "assets/arm.mjs",
  plugins: [
    {
      name: "hero-damping",
      transform(code, id) {
        if (id.endsWith("/assets/arm.mjs"))
          return (
            "import {damp} from 'three/src/math/MathUtils.js';\n" +
            code.replace(previous, "damp(current,goal,12,dt)")
          );
      },
    },
  ],
});
await bundle.write({
  file: process.argv[2] + "/assets/arm.mjs",
  format: "es",
  minify: true,
});
await bundle.close();
await copyFile(
  "node_modules/three/LICENSE",
  process.argv[2] + "/assets/three-license.txt",
);
