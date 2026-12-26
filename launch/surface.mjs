// A shallow surface on a coarse grid. Both the wave solver and its lighting
// shader run on the CPU, so the arm and particle field keep their GL contexts.
const layers = new Map();
const visible = [];
const film = document.querySelector(".film");
const reach = document.querySelector(".reach");
const demo = document.querySelector(".demo");
const product = document.body.classList.contains("product");
const crest = product ? [185, 240, 222] : [182, 211, 255];
const trough = product ? [40, 118, 111] : [40, 80, 178];
const step = 1000 / 60;
let pixels, height, velocity, width, rows, cell;
let previous, cursor, frame, clock;

// Show the same wave field in adjoining scenes during the scroll handoff.
// Each layer sits between its own section background and the artwork.
function layer(parent, top) {
  if (!layers.has(parent)) {
    const canvas = document.createElement("canvas");
    canvas.className = "wake";
    canvas.setAttribute("aria-hidden", "true");
    layers.set(parent, canvas.getContext("2d"));
  }
  const context = layers.get(parent);
  if (!context) return;
  const { canvas } = context;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== rows) canvas.height = rows;
  canvas.style.top = -top + "px";
  parent.prepend(canvas);
  visible.push(context);
}

function place() {
  if (
    !height ||
    width !== Math.ceil(innerWidth / cell) ||
    rows !== Math.ceil(innerHeight / cell)
  ) {
    cell = Math.max(3, Math.sqrt((innerWidth * innerHeight) / 120000));
    width = Math.ceil(innerWidth / cell);
    rows = Math.ceil(innerHeight / cell);
    height = new Float32Array(width * rows);
    velocity = new Float32Array(width * rows);
    pixels = new ImageData(width, rows);
  }
  const bounds = film?.getBoundingClientRect();
  const dark = (reach || demo)?.getBoundingClientRect();
  const veil = parseFloat(film?.style.getPropertyValue("--veil")) || 0;
  if (!film || bounds.bottom < innerHeight) layer(document.body, -scrollY);
  if (film && bounds.bottom > 0 && (veil || !film.closest(".rolling")))
    layer(film, bounds.top);
  if (dark && dark.top < innerHeight && dark.bottom > 0 && veil < 100)
    layer(reach || demo, dark.top);
}

// Deposit a continuous trough along the stroke. Integrate over distance so
// a high polling rate mouse displaces the same water as a slower one.
function displace(from, to) {
  const dx = (to.x - from.x) / cell;
  const dy = (to.y - from.y) / cell;
  const distance = Math.hypot(dx, dy);
  const speed = Math.min(
    1,
    (distance * cell) / Math.max(8, to.time - from.time) / 1.2,
  );
  const radius = Math.max(4, (27 + speed * 18) / cell);
  if (!distance) return;
  const count = Math.ceil(distance / (0.32 * radius));
  const depth = ((0.42 + speed * 0.65) * distance) / count;
  for (let n = 0; n < count; n++) {
    const x = from.x / cell + (dx * (n + 0.5)) / count;
    const y = from.y / cell + (dy * (n + 0.5)) / count;
    for (
      let j = Math.max(1, Math.ceil(y - radius));
      j <= y + radius && j < rows - 1;
      j++
    ) {
      for (
        let i = Math.max(1, Math.ceil(x - radius));
        i <= x + radius && i < width - 1;
        i++
      ) {
        const k = 1 - ((i - x) ** 2 + (j - y) ** 2) / (radius * radius);
        if (k > 0) height[j * width + i] -= depth * k * k * k * (3.8 * k - 2.8);
      }
    }
  }
}

function propagate() {
  // Fixed timestep, Courant number below 1/sqrt(2) for the five-point stencil.
  const c2 = (1.95 / cell) ** 2;
  for (let y = 1; y < rows - 1; y++) {
    const end = (y + 1) * width - 1;
    for (let i = y * width + 1; i < end; i++) {
      const laplacian =
        height[i - 1] +
        height[i + 1] +
        height[i - width] +
        height[i + width] -
        4 * height[i];
      velocity[i] = (velocity[i] + c2 * laplacian) * 0.955;
    }
  }
  for (let i = 0; i < height.length; i++)
    height[i] = (height[i] + velocity[i]) * 0.989;
}

function shade(fade) {
  // Raking light across the local surface normal. Opposite faces catch
  // a cool highlight and a tinted shadow. A flat surface has zero alpha.
  const data = pixels.data;
  for (let i = width + 1; i < height.length - width - 1; i++) {
    const dx = height[i + 1] - height[i - 1];
    const dy = height[i + width] - height[i - width];
    const light = dx * 0.62 + dy * 0.78;
    // The softer cross-light keeps diagonal strokes visible.
    const slope = dx * dx + dy * dy;
    const strength = Math.abs(light) + 0.26 * Math.sqrt(slope);
    const color = light > 0 ? crest : trough;
    data[i * 4] = color[0];
    data[i * 4 + 1] = color[1];
    data[i * 4 + 2] = color[2];
    data[i * 4 + 3] = (fade * 53 * strength) / (strength + 1.56);
  }
  for (const context of visible) context.putImageData(pixels, 0, 0);
}

function render(now) {
  const age = now - cursor.time;
  if (age > 1750) return clearSurface();
  clock = Math.max(clock, now - step * 3);
  if (clock <= now) {
    while (clock <= now) {
      propagate();
      clock += step;
    }
    if (previous && cursor !== previous) {
      displace(previous, cursor);
      previous = cursor;
    }
    shade(Math.min(1, (1750 - age) / 600));
  }
  frame = requestAnimationFrame(render);
}

export function leaveSurface() {
  previous = null;
}

export function moveSurface(x, y, time) {
  if (!previous || time - cursor.time > 170) {
    cursor = previous = { x, y, time };
    return;
  }
  if (x === cursor.x && y === cursor.y) return;
  cursor = { x, y, time };
  if (!frame) {
    place();
    if (!visible.length) return;
    clock = performance.now() - step;
    frame = requestAnimationFrame(render);
  }
}

export function clearSurface() {
  cursor = previous = null;
  if (!frame) return;
  cancelAnimationFrame(frame);
  frame = 0;
  for (const context of visible) {
    context.canvas.remove();
    context.clearRect(0, 0, width, rows);
  }
  visible.length = 0;
  height.fill(0);
  velocity.fill(0);
}
