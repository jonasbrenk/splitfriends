// Full-screen photo viewer. Tap to close; optional "Entfernen" resolves with 'remove'.
import { el, html } from './html.js';
import { icon } from './icons.js';

export function openPhoto(src, { remove = false } = {}) {
  return new Promise((resolve) => {
    const node = el(html`
      <div class="viewer" role="dialog" aria-label="Beleg">
        <img src="${src}" alt="Beleg">
        <div class="viewer-bar">
          <button class="icon-btn glass" data-close aria-label="Schließen">${icon('close')}</button>
          ${remove ? html`<button class="btn small danger" data-remove>Entfernen</button>` : ''}
        </div>
      </div>`);
    const close = (value) => {
      node.classList.remove('open');
      setTimeout(() => node.remove(), 250);
      resolve(value);
    };
    node.addEventListener('click', (e) => {
      if (e.target.closest('[data-remove]')) close('remove');
      else close();
    });
    document.body.append(node);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('open')));
  });
}
