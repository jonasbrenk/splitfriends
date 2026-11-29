// Receipt viewer: the photo in a framed box inside the safe areas (never under the notch).
// Only the photo zooms: pinch, drag when zoomed, double tap toggles. The page itself never zooms.
// Tap outside the frame or × closes; optional "Entfernen" resolves with 'remove'.
import { el, html } from './html.js';
import { icon } from './icons.js';

const MAX = 5;

/** Pinch/drag/double-tap zoom for `img` inside `frame`. */
function zoomable(frame, img) {
  let s = 1;
  let x = 0;
  let y = 0;
  const pts = new Map();
  let start = null; // gesture start: { s, x, y, d, cx, cy }
  let lastTap = 0;

  const clamp = () => {
    s = Math.min(MAX, Math.max(1, s));
    // The photo may not be dragged further than its zoomed overhang.
    const mx = ((s - 1) * frame.clientWidth) / 2;
    const my = ((s - 1) * frame.clientHeight) / 2;
    x = Math.min(mx, Math.max(-mx, x));
    y = Math.min(my, Math.max(-my, y));
  };
  const apply = (animate) => {
    img.style.transition = animate ? 'transform 0.3s var(--ease)' : 'none';
    img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  };
  const centre = () => {
    const [a, b = a] = [...pts.values()];
    return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };
  const begin = () => {
    start = { s, x, y, ...centre() };
  };

  frame.addEventListener('pointerdown', (e) => {
    frame.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    begin();
    if (pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 300) {
        // Double tap: zoom in on that point, or back out.
        const r = frame.getBoundingClientRect();
        const px = e.clientX - (r.left + r.width / 2);
        const py = e.clientY - (r.top + r.height / 2);
        if (s > 1) [s, x, y] = [1, 0, 0];
        else [s, x, y] = [2.5, -px * 1.5, -py * 1.5];
        clamp();
        apply(true);
        lastTap = 0;
        return;
      }
      lastTap = now;
    }
  });
  frame.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const c = centre();
    if (pts.size >= 2) {
      const r = frame.getBoundingClientRect();
      const ox = start.cx - (r.left + r.width / 2);
      const oy = start.cy - (r.top + r.height / 2);
      const k = Math.min(MAX, Math.max(1, (start.s * c.d) / start.d)) / start.s;
      // Zoom around the fingers' midpoint and follow it.
      s = start.s * k;
      x = ox - (ox - start.x) * k + (c.cx - start.cx);
      y = oy - (oy - start.y) * k + (c.cy - start.cy);
    } else if (start.s > 1) {
      x = start.x + (c.cx - start.cx);
      y = start.y + (c.cy - start.cy);
    }
    clamp();
    apply(false);
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    if (pts.size) begin();
    else start = null;
  };
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);
}

export function openPhoto(src, { remove = false } = {}) {
  return new Promise((resolve) => {
    const node = el(html`
      <div class="viewer" role="dialog" aria-label="Beleg">
        <div class="viewer-bar">
          <button class="icon-btn glass" data-close aria-label="Schließen">${icon('close')}</button>
          ${remove ? html`<button class="btn small danger" data-remove>Entfernen</button>` : ''}
        </div>
        <div class="viewer-frame"><img src="${src}" alt="Beleg" draggable="false"></div>
      </div>`);
    const close = (value) => {
      node.classList.remove('open');
      setTimeout(() => node.remove(), 250);
      resolve(value);
    };
    node.addEventListener('click', (e) => {
      if (e.target.closest('[data-remove]')) close('remove');
      else if (e.target.closest('[data-close]') || !e.target.closest('.viewer-frame')) close();
    });
    zoomable(node.querySelector('.viewer-frame'), node.querySelector('img'));
    document.body.append(node);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('open')));
  });
}
