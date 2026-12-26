import { prepareDraft } from "./draft.mjs";

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = new EventTarget();
const pause = document.querySelector('[data-pause]');

function setPaused(value, deferArm = false) {
  motion.paused = value;
  root.toggleAttribute('data-paused', value && !deferArm);
  if (pause) {
    pause.hidden = false;
    pause.toggleAttribute('data-play', value);
    pause.title = value ? 'Play motion' : 'Pause motion';
    pause.setAttribute('aria-label', pause.title);
  }
  motion.dispatchEvent(new Event('change'));
}
// The company sequence handles mobile rendering and stops each scene offscreen.
const narrative = document.querySelector('.film');
const deferArm = pause && !reduced.matches &&
  ((!narrative && matchMedia('(pointer: coarse), (max-width: 700px)').matches) || navigator.connection?.saveData);
setPaused(Boolean(reduced.matches || deferArm), deferArm);
pause?.addEventListener('click', () => setPaused(!motion.paused));
reduced.addEventListener('change', event => setPaused(event.matches));

const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');
menu.hidden = false;
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}
menu.addEventListener('click', () => {
  const opening = !navigation.classList.contains('open');
  toggleMenu(opening);
  if (opening) navigation.querySelector('a').focus();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
navigation.addEventListener('focusout', event => {
  if (!navigation.contains(event.relatedTarget) && event.relatedTarget !== menu) toggleMenu(false);
});

const stage = document.querySelector('.stage');
if (stage) {
  const scan = stage.querySelector('[data-scan]');
  import('./arm.mjs').then(({ mountArm }) => {
    mountArm(stage, motion, setPaused);
    scan.hidden = false;
  }).catch(() => {
    // The static poster is part of the page even when modules cannot load.
    scan.hidden = true;
    stage.classList.remove('rendered');
  });
}

// Scroll effects only animate visible content. Reading and deep linking
// continue to work if observation, scripting or motion is unavailable.
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!motion.paused) target.classList.add('arrive');
    }
  });
  document.querySelectorAll('.story, .console, .capture-heading, .product-image, .text-page section:not(#draft-output), .instructions li, .text-page article')
    .forEach(block => observer.observe(block));
}

const demo = document.querySelector('#fixture-evidence');
const selectors = [...document.querySelectorAll('[data-scenario]')];

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

if (demo) {
  function show(scenario) {
    selectors.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.scenario === scenario)));
    try {
      const data = JSON.parse(demo.dataset.captures)[scenario];
      const rows = element('dl', '', 'endpoints');
      for (const endpoint of data.endpoints) {
        const pair = element('div', '');
        pair.append(element('dt', endpoint.kind === 'pub' ? 'Publisher' : 'Subscriber'),
          element('dd', endpoint.node, 'mono'), element('dd', endpoint.reliability.toUpperCase(), 'policy'));
        rows.append(pair);
      }
      const title = element('p', data.result?.id || 'No reliability mismatch', data.result ? 'finding error' : 'finding');
      const text = data.result?.summary || 'The recorded endpoints offer and request compatible reliability.';
      const signal = element('div', '', 'signal');
      signal.setAttribute('aria-hidden', 'true');
      signal.append(element('i', ''), element('i', ''));
      demo.classList.toggle('fault', Boolean(data.result));
      demo.replaceChildren(element('p', data.topic, 'topic mono'), signal, rows, title, element('p', text, 'detail'));
    } catch {
      demo.replaceChildren(element('p', 'The fixture could not be loaded. Read the engineering note for the walkthrough.'));
    }
  }
  selectors.forEach((button) => button.addEventListener('click', () => show(button.dataset.scenario)));
  show('fault');
}

const form = document.querySelector('#feedback-form');
if (form) {
  const output = document.querySelector('#draft-output');
  const draft = document.querySelector('#draft');
  const status = document.querySelector('#draft-status');
  form.addEventListener('input', () => {
    draft.value = '';
    output.hidden = true;
    status.textContent = '';
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    const message = prepareDraft(fields.get('kind'), fields.get('details'), form.dataset.product);
    if (!message) {
      status.textContent = 'Describe a workflow or scenario to prepare a draft.';
      document.querySelector('#details').focus();
      return;
    }
    draft.value = message;
    output.hidden = false;
    status.textContent = 'Draft ready for review.';
    draft.focus();
  });
  document.querySelector('#copy-draft').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = 'Draft copied.';
    } catch {
      draft.select();
      status.textContent = 'Draft selected. Copy it with your keyboard or browser menu.';
    }
  });
}

for (const pre of document.querySelectorAll('pre')) {
  const copy = element('button', 'Copy', 'copy');
  copy.type = 'button';
  const code = pre.querySelector('code');
  let reset;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Selected';
    }
    clearTimeout(reset);
    reset = setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
  });
  pre.prepend(copy);
}

for (const figure of document.querySelectorAll('.product-image')) {
  const img = figure.querySelector('img');
  const expand = element('button', '', 'expand');
  expand.type = 'button';
  expand.setAttribute('aria-label', 'Enlarge dashboard capture');
  img.replaceWith(expand);
  expand.append(img);

  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Dashboard capture');
  const close = element('button', 'Close', 'close');
  const full = img.cloneNode();
  full.removeAttribute('srcset');
  dialog.append(close);
  document.body.append(dialog);
  expand.addEventListener('click', () => {
    dialog.append(full);
    dialog.showModal();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}
