// Bottom sheet for small pickers. Drag down or tap the backdrop to close.
import { el, html } from './html.js';

const root = () => document.getElementById('overlay');

/**
 * @param {{title?: string, body: any, done?: string, mount?: (el: HTMLElement, close: Function) => void}} opts
 * @returns {Promise<void>} resolves when closed
 */
export function openSheet({ title = '', body, done = '', mount, cls = '' }) {
  return new Promise((resolve) => {
    const node = el(html`
      <div class="sheet-wrap">
        <div class="sheet-backdrop"></div>
        <section class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
          <div class="sheet-grip"></div>
          ${title || done
            ? html`<header class="sheet-head">
                <h2>${title}</h2>
                ${done ? html`<button class="link strong" data-done>${done}</button>` : ''}
              </header>`
            : ''}
          <div class="sheet-body">${body}</div>
        </section>
      </div>
    `);
    const sheet = node.querySelector('.sheet');
    let closed = false;

    const close = () => {
      if (closed) return;
      closed = true;
      node.classList.remove('open');
      sheet.style.transform = '';
      setTimeout(() => {
        node.remove();
        resolve();
      }, 320);
    };

    node.querySelector('.sheet-backdrop').addEventListener('click', close);
    node.querySelector('[data-done]')?.addEventListener('click', close);
    dragToClose(sheet, close);
    root().append(node);
    mount?.(node, close);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('open')));
  });
}

function dragToClose(sheet, close) {
  let y0 = null;
  let dy = 0;
  let t0 = 0;
  const handle = (e) => e.target.closest('.sheet-grip, .sheet-head') || sheet.querySelector('.sheet-body').scrollTop <= 0;
  sheet.addEventListener('touchstart', (e) => {
    if (e.target.closest('input, textarea') || !handle(e)) return;
    y0 = e.touches[0].clientY;
    dy = 0;
    t0 = performance.now();
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (dy > 0) {
      sheet.style.transition = 'none';
      sheet.style.transform = `translateY(${dy}px)`;
    }
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (y0 === null) return;
    sheet.style.transition = '';
    const fast = dy / (performance.now() - t0) > 0.5;
    if (dy > 120 || (fast && dy > 30)) close();
    else sheet.style.transform = '';
    y0 = null;
  });
}
