// Reserve the scroll sequence before the browser paints the opening scene.
document.currentScript.parentElement.classList.toggle(
  "rolling",
  matchMedia("(height > 540px) and (prefers-reduced-motion: no-preference)")
    .matches && !navigator.connection?.saveData,
);
