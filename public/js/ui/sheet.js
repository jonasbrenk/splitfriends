// Bottom sheet for small pickers. Drag down or tap the backdrop to close.
import { el, html } from './html.js';

const root = () => document.getElementById('overlay');

// The overlay follows the visual viewport, so an open keyboard pushes sheets up instead of covering them.
const vv = window.visualViewport;
if (vv) {
  const sync = () => {
    const s = document.documentElement.style;
    s.setProperty('--vv-top', `${vv.offsetTop}px`);
    s.setProperty('--vv-h', `${vv.height}px`);
    document.documentElement.classList.toggle('kb-open', window.innerHeight - vv.height > 120);
  };
  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
  sync();
}

// While a sheet is open the page behind is frozen: no scrolling, and iOS cannot shift it when a field gets focus.
let locks = 0;
let lockedY = 0;
const stopTouch = (e) => {
  if (!e.target.closest('.sheet-body')) e.preventDefault();
};
function lockPage() {
  if (locks++) return;
  lockedY = scrollY;
  Object.assign(document.body.style, { position: 'fixed', top: `${-lockedY}px`, left: '0', right: '0' });
  root().addEventListener('touchmove', stopTouch, { passive: false });
}
function unlockPage() {
  if (--locks) return;
  Object.assign(document.body.style, { position: '', top: '', left: '', right: '' });
  scrollTo(0, lockedY);
  root().removeEventListener('touchmove', stopTouch);
}

/**
 * iOS opens the keyboard only for a focus() inside the tap, on a visible field. The sheet's field is still
 * off-screen then, so a hidden helper field takes the focus first and hands it over once the sheet is in place.
 */
function keyboardProxy() {
  const p = document.createElement('input');
  p.setAttribute('aria-hidden', 'true');
  p.tabIndex = -1;
  p.className = 'kb-proxy';
  document.body.append(p);
  p.focus({ preventScroll: true });
  return p;
}

/**
 * @param {{title?: string, body: any, done?: string, mount?: (el: HTMLElement, close: Function) => void}} opts
 * @returns {Promise<void>} resolves when closed
 */
export function openSheet({ title = '', body, done = '', mount, cls = '', focus = null }) {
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
      // Keyboard goes down together with the sheet.
      if (node.contains(document.activeElement)) document.activeElement.blur();
      node.classList.remove('open');
      sheet.style.transform = '';
      setTimeout(() => {
        node.remove();
        unlockPage();
        resolve();
      }, 320);
    };

    node.querySelector('.sheet-backdrop').addEventListener('click', close);
    node.querySelector('[data-done]')?.addEventListener('click', close);
    dragToClose(sheet, close);
    lockPage();
    root().append(node);
    const proxy = focus && keyboardProxy();
    mount?.(node, close);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('open')));
    if (proxy) {
      const target = node.querySelector(focus);
      const handOver = () => {
        target?.focus({ preventScroll: true });
        proxy.remove();
      };
      sheet.addEventListener('transitionend', handOver, { once: true });
      setTimeout(handOver, 500);
    }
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
