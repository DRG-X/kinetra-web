import { particles } from "./particles.mjs";

const story = document.querySelector("#mission");
const find = (selector) => story.querySelector(selector);
const film = find(".film"),
  field = find(".field"),
  canvas = find(".field canvas");
const stage = find(".stage"),
  armCopy = find(".mechanics .message"),
  bearing = find(".bearing"),
  reachCopy = find(".reach .message");
const title = find(".title-block"),
  marks = find(".registration"),
  advance = find(".advance"),
  counter = find(".scale b");
const encoder = find("#encoder");
const pause = find("[data-pause]");
const portrait = matchMedia("(max-aspect-ratio:1/1), (max-width:700px)");
const compact = matchMedia("(max-height:540px)");

// React Bits ScrollFloat-JS-CSS adapted for two typeset lines and a shared
// scroll clock. Leave the heading as real text and stagger by line.
function smoothstep(from, to, value) {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
}
function float(message, progress) {
  message.style.pointerEvents = progress > 0.5 ? "auto" : "none";
  message.style.opacity = smoothstep(0, 0.7, progress);
  message.style.transform = `translateY(${40 * (1 - progress)}px)`;
  [...message.querySelectorAll("h2 > span")].forEach((line, index) => {
    const k = 1 - smoothstep(index * 0.18, 1, progress);
    line.style.transform = `translateY(${k * 65}%) scaleY(${1 + k * 0.23})`;
  });
}

let running = story.classList.contains("rolling"),
  phase = 0,
  frame = 0,
  last = 0,
  clock = 0,
  draw,
  dirty = true,
  engaged = false;
let targetX = 0,
  targetY = 0,
  x = 0,
  y = 0,
  power = 0,
  over = false;
const schedule = () => {
  if (!frame && !document.hidden) frame = requestAnimationFrame(update);
};
function invalidate() {
  dirty = true;
  schedule();
}
function compose() {
  dirty = false;
  const height = film.clientHeight;
  phase = Math.max(0, -story.getBoundingClientRect().top / height);
  const narrow = portrait.matches;
  const width = film.clientWidth;
  const modelWidth = Math.min(
    width * (narrow ? 0.92 : 0.51),
    height * (narrow ? 0.43 : 0.75),
  );
  const exit = smoothstep(0, 0.63, phase);
  const focus = smoothstep(0.34, 1, phase);
  const shift = smoothstep(1.18, 1.85, phase);
  const cut = smoothstep(2.22, 2.92, phase);
  const chapter = phase < 0.78 ? 1 : phase < 2.57 ? 2 : 3;
  if (counter.textContent !== "0" + chapter)
    counter.textContent = "0" + chapter;
  story.style.setProperty(
    "--position",
    Math.min(100, (phase / 3.1) * 100) + "%",
  );
  film.classList.toggle("dark", cut > 0.88);
  film.classList.toggle("rising", cut > 0.11);
  const destination = ["#arm", "#augmentation", "#main"][chapter - 1];
  if (advance.hash !== destination) {
    advance.setAttribute("href", destination);
    advance.lastElementChild.textContent = [
      "Scroll to explore",
      "Augmentation",
      "Products",
    ][chapter - 1];
  }
  title.style.opacity = marks.style.opacity = 1 - exit;
  title.style.transform = `translateY(${-exit * 13}vh) scale(${1 - exit * 0.15})`;
  // Zoom out from the elbow. Keep the ring over its projected position
  // until the rotating housing is visible.
  const scale = (narrow ? 1.09 : 1.17) + (1 - focus) * 0.55;
  const elbowX = modelWidth * 0.33 * scale;
  const elbowY = -(modelWidth * 0.264 + 22) * scale;
  const travel = smoothstep(0, 0.54, phase);
  const dx = (narrow ? 0 : -0.205 * width) * travel + elbowX * focus;
  const dy = (narrow ? -0.14 : 0.01) * height * travel + elbowY * focus;
  field.style.transform = `translate(${dx}px,${dy}px)`;
  field.style.opacity = 1 - smoothstep(0.55, 0.96, phase);
  if (!draw)
    field.style.setProperty(
      "--fallback-scale",
      1 - smoothstep(0.06, 0.94, phase) * 0.83,
    );
  stage.hidden = phase < 0.23 || cut === 1;
  stage.inert = phase < 0.85 || cut > 0.05;
  stage.style.opacity = focus;
  const sx = -elbowX * (1 - focus) - (narrow ? 0 : width * 0.22 * shift);
  const sy = -elbowY * (1 - focus) - (narrow ? height * 0.16 * shift : 0);
  stage.style.transform = `translate(${sx}px,${sy}px) scale(${scale + (1 - scale) * shift})`;
  stage.style.maskImage =
    focus === 1
      ? "none"
      : `radial-gradient(circle farthest-corner at 83% 17%, black ${focus * 100}%, transparent ${focus * 100 + 16}%)`;
  stage.querySelector("figcaption").style.opacity = smoothstep(
    0.83,
    1.03,
    phase,
  );
  float(armCopy, smoothstep(1.35, 1.95, phase));
  film.style.setProperty("--veil", (1 - cut) * 100 + "%");
  bearing.style.transform = `scale(${1.85 - smoothstep(2.34, 3.12, phase) * 0.85}) rotate(${(1 - cut) * -19}deg)`;
  encoder.style.transform = `rotate(${-140 + 215 * smoothstep(2.49, 3.28, phase)}deg)`;
  float(reachCopy, smoothstep(2.54, 3.03, phase));
}
function update(now) {
  frame = 0;
  const scrubbing = running && dirty;
  if (scrubbing) compose();
  if (!running && dirty)
    film.classList.toggle(
      "dark",
      bearing.closest(".reach").getBoundingClientRect().top < 68,
    );
  dirty = false;
  if (
    !engaged ||
    phase >= 0.96 ||
    pause.hasAttribute("data-play") ||
    document.hidden ||
    draw === null
  )
    return;
  if (!running && story.getBoundingClientRect().top < -innerHeight) return;
  // Follow active input at display speed, cap idle motion at 30 fps.
  const tracking = over && Math.hypot(targetX - x, targetY - y) > 0.025;
  if (!scrubbing && !tracking && last && now - last < 31) return schedule();
  const dt = Math.min(0.07, (now - last) / 1000);
  last = now;
  clock += dt;
  if (!draw) {
    draw = particles(canvas) || null;
    if (!draw) {
      return;
    }
  }
  schedule();
  const blend = 1 - Math.exp(-7 * dt);
  x += (targetX - x) * blend;
  y += (targetY - y) * blend;
  power += (Number(over) - power) * blend;
  draw(
    clock,
    x,
    y,
    power,
    Math.max(-1, Math.min(1, x)),
    Math.max(-1, Math.min(1, y)),
    smoothstep(0.06, 0.94, phase),
  );
  field.classList.add("live");
}
function resize() {
  const width = Math.min(
    1550,
    Math.round(field.clientWidth * Math.max(1.25, devicePixelRatio)),
  );
  if (canvas.width !== width) canvas.width = canvas.height = width;
  invalidate();
}
function setup() {
  const active = !pause.hasAttribute("data-play") && !compact.matches;
  if (running !== active) {
    const top = story.getBoundingClientRect().top;
    const previous = story.offsetHeight + top;
    const position = running ? phase : -top / find(".intro").offsetHeight;
    running = active;
    story.classList.toggle("rolling", running);
    if (!running) {
      for (const el of story.querySelectorAll("[style]:not(.letter)"))
        el.removeAttribute("style");
      story.style.removeProperty("--position");
      stage.hidden = stage.inert = false;
      film.classList.remove("dark", "rising");
      counter.textContent = "01";
      advance.setAttribute("href", "#arm");
      advance.lastElementChild.textContent = "Scroll to explore";
    }
    if (previous <= innerHeight)
      window.scrollBy({
        top: story.offsetHeight + top - previous,
        behavior: "instant",
      });
    else if (position > 0.65)
      document
        .querySelector(
          position > (running ? 1.55 : 2.5) ? "#augmentation" : "#arm",
        )
        .scrollIntoView({ behavior: "instant" });
    if (!running) phase = 0;
    else compose();
  }
  if (pause.hasAttribute("data-play")) field.classList.remove("live");
  resize();
}
// Paint the poster first. Initialize the GPU scene once someone explores it.
function engage() {
  if (!engaged && phase < 0.96 && !pause.hasAttribute("data-play")) {
    engaged = true;
    schedule();
  }
}
window.addEventListener("pointerdown", engage, { passive: true });
window.addEventListener(
  "pointermove",
  (e) => {
    if (
      phase >= 0.96 ||
      e.pointerType === "touch" ||
      pause.hasAttribute("data-play")
    )
      return;
    const bounds = field.getBoundingClientRect();
    targetX = ((e.clientX - bounds.left) / bounds.width - 0.5) / 0.36;
    targetY = (0.5 - (e.clientY - bounds.top) / bounds.height) / 0.36;
    over = true;
    engage();
  },
  { passive: true },
);
document.documentElement.addEventListener("pointerleave", () => {
  targetX = targetY = 0;
  over = false;
});
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  field.classList.remove("live");
  draw = null;
  invalidate();
});
canvas.addEventListener("webglcontextrestored", () => {
  draw = undefined;
  invalidate();
});
document.addEventListener("visibilitychange", invalidate);
window.addEventListener("scroll", invalidate, { passive: true });
window.addEventListener("resize", resize);
new MutationObserver(setup).observe(pause, {
  attributes: true,
  attributeFilter: ["data-play"],
});
compact.addEventListener("change", setup);

setup();
