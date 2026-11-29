// Single toast at the bottom, optionally with an action (e.g. undo).
import { el, html } from './html.js';

let current = null;

export function toast(text, { action, onAction, ms = 4500 } = {}) {
  current?.dismiss();
  const node = el(html`
    <div class="toast" role="status">
      <span>${text}</span>
      ${action ? html`<button class="link strong">${action}</button>` : ''}
    </div>
  `);
  const dismiss = () => {
    node.classList.remove('show');
    setTimeout(() => node.remove(), 300);
    if (current?.node === node) current = null;
  };
  node.querySelector('button')?.addEventListener('click', () => {
    onAction?.();
    dismiss();
  });
  document.body.append(node);
  requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('show')));
  const timer = setTimeout(dismiss, ms);
  current = { node, dismiss: () => (clearTimeout(timer), dismiss()) };
}
