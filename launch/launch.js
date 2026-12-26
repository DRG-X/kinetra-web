import "./interactions.mjs";

const pause = document.querySelector("[data-pause]");
const sync = () => {
  pause.textContent = pause.hasAttribute("data-play")
    ? "Play motion"
    : "Pause motion";
};
new MutationObserver(sync).observe(pause, {
  attributes: true,
  attributeFilter: ["data-play"],
});
sync();
for (const group of document.querySelectorAll(".install-options")) {
  const sections = [...group.querySelectorAll("section")];
  const controls = document.createElement("div");
  controls.className = "tabs";
  const select = (index) =>
    sections.forEach((s, i) => {
      s.hidden = i !== index;
      controls.children[i].setAttribute("aria-pressed", String(i === index));
    });
  sections.forEach((s, i) => {
    const button = document.createElement("button");
    button.textContent = s.querySelector("h3").textContent;
    button.onclick = () => select(i);
    controls.append(button);
  });
  group.prepend(controls);
  select(0);
}
const filter = document.querySelector("#filter");
if (filter) {
  filter.parentNode.hidden = false;
  filter.oninput = () => {
    let count = 0;
    for (const row of document.querySelectorAll(".catalog a")) {
      row.hidden = !row.textContent
        .toLowerCase()
        .includes(filter.value.trim().toLowerCase());
      if (!row.hidden) count++;
    }
    document.querySelector("#results").textContent = count
      ? ""
      : "No matching rules. Try a rule ID or symptom.";
  };
}
