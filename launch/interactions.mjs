import { moveSurface, clearSurface, leaveSurface } from "./surface.mjs";

// Adapted from React Bits VariableProximity and Magnet (react-bits-license.txt).
// Read resting geometry first, then write targets once per pointer frame.
// CSS interpolates the return trip even when the pointer has stopped moving.
const fine = matchMedia(
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
);
const root = document.documentElement;
const pause = document.querySelector("[data-pause]");
const allowed = () =>
  fine.matches &&
  !root.hasAttribute("data-paused") &&
  !pause.hasAttribute("data-play");
const headings = [];
let controls;
const edge = Math.exp(-2);
function strengthAt(distance, radius) {
  if (distance >= radius) return 0;
  return (Math.exp(-2 * (distance / radius) ** 2) - edge) / (1 - edge);
}

// Measure the shaped line with its kerning and tracking intact. A constant
// advance per glyph keeps adjacent letters still as the font gets heavier.
function typeset(heading) {
  const signature = heading.matches(".title-block h1");
  const runs = [];
  const size = parseFloat(getComputedStyle(heading).fontSize);
  const scale = heading.getBoundingClientRect().width / heading.offsetWidth;
  const range = document.createRange();
  const lines = heading.closest(".message") ? [...heading.children] : [heading];
  // Preserve the product headline's hard break in its accessible name.
  const label = heading.innerText.replaceAll("\n", " ");
  const nodes = lines.flatMap((line) => [...line.childNodes]);
  for (const text of nodes) {
    if (text.nodeType !== Node.TEXT_NODE || !text.data.trim() || !scale)
      continue;
    const letters = [];
    runs.push(letters);
    const glyphs = Array.from(text.data, (char, index) => {
      if (char === " ") return char;
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      const span = document.createElement("span");
      span.className = "letter";
      // Measure the outer span even at peak pressure. Only the ink moves.
      const ink = document.createElement("span");
      ink.textContent = char;
      span.append(ink);
      span.setAttribute("aria-hidden", "true");
      span.style.width =
        range.getBoundingClientRect().width / (size * scale) + "em";
      letters.push(span);
      return span;
    });
    if (heading.matches(".mark")) {
      const run = document.createElement("span");
      run.className = "brand-name";
      run.append(...glyphs);
      text.replaceWith(run);
    } else if (heading.closest(".opening")) {
      // Preserve natural word boundaries on small screens.
      const run = document.createDocumentFragment();
      let word;
      for (const glyph of glyphs) {
        if (glyph === " ") {
          run.append(" ");
          word = null;
        } else {
          if (!word) {
            word = document.createElement("span");
            word.className = "word";
            run.append(word);
          }
          word.append(glyph);
        }
      }
      text.replaceWith(run);
    } else text.replaceWith(...glyphs);
  }
  if (!runs.length) return;
  heading.setAttribute("aria-label", label);
  const scene = heading.closest(".title-block, .message");
  headings.push({ heading, runs, signature, scene });
}

function install() {
  if (controls || !allowed()) return;
  document
    .querySelectorAll(
      ".title-block h1, .message h2, .showcase h2, .company .mark, .opening h1",
    )
    .forEach(typeset);
  for (const link of document.querySelectorAll("#navigation a, .jump")) {
    const inner = document.createElement("span");
    inner.append(...link.childNodes);
    link.append(inner);
  }
  controls = [
    ...document.querySelectorAll(
      "#navigation a, .jump, .advance, .motion, .explore, [data-scan], .bearing, .joint",
    ),
  ];
}

const active = new Set();
const film = document.querySelector(".film");
let x, y, frame;
function reset() {
  cancelAnimationFrame(frame);
  frame = 0;
  for (const node of active) {
    node.style.removeProperty("--pressure");
    node.style.removeProperty("--spread");
    node.style.removeProperty("--pull-x");
    node.style.removeProperty("--pull-y");
    node.style.removeProperty("--turn");
  }
  active.clear();
}

function update() {
  frame = 0;
  const targets = [];
  for (const { heading, runs, signature, scene } of headings) {
    if (scene?.style.opacity === "0") continue;
    const box = heading.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) continue;
    const radius =
      parseFloat(getComputedStyle(heading).fontSize) *
      (signature ? 1.28 : 1.44);
    if (
      y < box.top - radius ||
      y > box.bottom + radius ||
      x < box.left - radius ||
      x > box.right + radius
    )
      continue;
    // Make room for each heavy glyph across the run. Local repulsion alone
    // would squeeze the next pair of letters together at the edge of the lens.
    for (const letters of runs) {
      let width = 0;
      const pressures = letters.map((letter) => {
        const r = letter.getBoundingClientRect();
        const dx = x - r.left - r.width / 2;
        const dy = y - r.top - r.height / 2;
        const amount = strengthAt(Math.hypot(dx, dy * 0.85), radius);
        width += amount;
        return amount;
      });
      if (!width) continue;
      let offset = -width / 2;
      pressures.forEach((amount, i) => {
        targets.push([
          letters[i],
          amount.toFixed(3),
          (offset + amount / 2).toFixed(3),
        ]);
        offset += amount;
      });
    }
  }

  // Only attract the nearest control. Its contents move, its hit area stays put.
  let winner,
    pullX,
    pullY,
    nearest = 26;
  for (const node of controls) {
    if (node.matches(".bearing") && !film.classList.contains("rising"))
      continue;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height || node.closest("[inert]")) continue;
    const dx = x - rect.left - rect.width / 2;
    const dy = y - rect.top - rect.height / 2;
    const outside = Math.hypot(
      Math.max(0, Math.abs(dx) - rect.width / 2),
      Math.max(0, Math.abs(dy) - rect.height / 2),
    );
    if (outside >= nearest) continue;
    nearest = outside;
    winner = node;
    const amount = 1 - outside / 26;
    pullX = Math.tanh(dx / (rect.width * 0.52)) * amount;
    pullY = Math.tanh(dy / (rect.height * 0.7)) * amount;
  }
  reset();
  for (const [letter, pressure, spread] of targets) {
    active.add(letter);
    letter.style.setProperty("--pressure", pressure);
    letter.style.setProperty("--spread", spread);
  }
  if (winner) {
    active.add(winner);
    winner.style.setProperty("--pull-x", pullX.toFixed(3));
    winner.style.setProperty("--pull-y", pullY.toFixed(3));
    if (winner.matches(".bearing"))
      winner.style.setProperty("--turn", pullX * 18 - pullY * 8 + "deg");
  }
}

function stop() {
  reset();
  clearSurface();
}
function configure() {
  stop();
  if (allowed()) document.fonts.ready.then(install);
}
window.addEventListener(
  "pointermove",
  (event) => {
    if (!controls || !allowed() || event.pointerType === "touch") return;
    x = event.clientX;
    y = event.clientY;
    moveSurface(x, y, event.timeStamp);
    if (!frame) frame = requestAnimationFrame(update);
  },
  { passive: true },
);
for (const name of ["blur", "scroll", "resize", "keydown", "pointercancel"])
  window.addEventListener(name, stop, { passive: true });
root.addEventListener("pointerleave", () => {
  reset();
  leaveSurface();
});
document.addEventListener("visibilitychange", stop);
fine.addEventListener("change", configure);
new MutationObserver(configure).observe(pause, {
  attributes: true,
  attributeFilter: ["data-play"],
});
configure();
