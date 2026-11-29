// Confirmation sheet for anything destructive: a short question, an optional line of context, a red button.
import { html } from './html.js';
import { openSheet } from './sheet.js';

/** Resolves true when confirmed, false when the sheet is closed any other way. */
export function confirmDanger({ title, text = '', ok = 'Löschen' }) {
  let yes = false;
  return openSheet({
    title,
    cls: 'confirm',
    body: html`
      ${text ? html`<p class="sheet-text">${text}</p>` : ''}
      <div class="confirm-actions">
        <button class="btn ghost" data-cancel>Abbrechen</button>
        <button class="btn danger" data-ok>${ok}</button>
      </div>`,
    mount(node, close) {
      node.querySelector('[data-ok]').addEventListener('click', () => {
        yes = true;
        close();
      });
      node.querySelector('[data-cancel]').addEventListener('click', close);
    },
  }).then(() => yes);
}
