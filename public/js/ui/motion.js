// Small motion helpers. All respect prefers-reduced-motion.
import { formatMoney } from '../core/money.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const last = new Map();

/** Animate [data-count] amounts from their last shown value to the new one. */
export function countUp(root) {
  for (const node of root.querySelectorAll('[data-count]')) {
    const to = Number(node.dataset.count);
    const key = node.dataset.key;
    const from = last.get(key);
    last.set(key, to);
    if (from === undefined || from === to || reduced.matches) continue;
    const cur = node.dataset.cur;
    const t0 = performance.now();
    const dur = 600;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - (1 - p) ** 3;
      node.textContent = formatMoney(Math.round(from + (to - from) * e), cur);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

/** Grow a large amount input with its content, so currency chip and number stay centred. */
export function autosize(input) {
  const fit = () => {
    const n = (input.value || input.placeholder).length;
    input.style.width = `${Math.max(3, n) * 0.6 + 0.2}em`;
  };
  input.addEventListener('input', fit);
  fit();
}
