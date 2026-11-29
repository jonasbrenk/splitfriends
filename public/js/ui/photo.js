// Pick an image, choose the frame (drag + pinch/scroll to zoom), shrink it on the device → JPEG data URL.
import { el, html } from './html.js';

/** aspect: width/height of the frame; null = the photo's own shape. Resolves null when cancelled. */
export function pickPhoto({ max = 1000, quality = 0.72, aspect = null } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(await cropImage(file, { max, quality, aspect }));
      } catch {
        resolve(null);
      }
    });
    input.click();
  });
}

/** Opens the frame editor for an image blob. */
export async function cropImage(blob, { max = 1000, quality = 0.72, aspect = null } = {}) {
  const bmp = await createImageBitmap(blob);
  return crop(bmp, { max, quality, aspect: aspect ?? bmp.width / bmp.height });
}

function crop(bmp, { max, quality, aspect }) {
  return new Promise((resolve) => {
    // Preview at most 2400 px (iOS limits canvas size); laid out in full image pixels so the math stays simple.
    const p = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * p);
    canvas.height = Math.round(bmp.height * p);
    canvas.style.width = `${bmp.width}px`;
    canvas.style.height = `${bmp.height}px`;
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);

    const node = el(html`
      <div class="cropper" role="dialog" aria-label="Ausschnitt wählen">
        <div class="crop-stage"><div class="crop-frame"></div></div>
        <div class="crop-bar">
          <button class="btn small ghost-light" data-cancel>Abbrechen</button>
          <button class="btn small primary" data-done>Fertig</button>
        </div>
      </div>`);
    const stage = node.querySelector('.crop-stage');
    const frame = node.querySelector('.crop-frame');
    canvas.className = 'crop-img';
    stage.prepend(canvas);
    document.body.append(node);

    // Frame size in CSS px, centered in the stage.
    const sr = stage.getBoundingClientRect();
    const availW = sr.width - 32;
    const availH = sr.height - 32;
    const fw = Math.min(availW, availH * aspect);
    const fh = fw / aspect;
    Object.assign(frame.style, { width: `${fw}px`, height: `${fh}px` });
    const fx = (sr.width - fw) / 2;
    const fy = (sr.height - fh) / 2;

    // Image transform: screen = offset + image * s. Always covers the frame.
    const minS = Math.max(fw / bmp.width, fh / bmp.height);
    let s = minS;
    let x = fx + (fw - bmp.width * s) / 2;
    let y = fy + (fh - bmp.height * s) / 2;

    const clamp = () => {
      s = Math.min(Math.max(s, minS), minS * 6);
      x = Math.min(fx, Math.max(fx + fw - bmp.width * s, x));
      y = Math.min(fy, Math.max(fy + fh - bmp.height * s, y));
      canvas.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    };
    const zoomAt = (px, py, factor) => {
      const ns = Math.min(Math.max(s * factor, minS), minS * 6);
      x = px - ((px - x) * ns) / s;
      y = py - ((py - y) * ns) / s;
      s = ns;
      clamp();
    };
    clamp();

    const pts = new Map();
    let last = null;
    const gesture = () => {
      const [a, b] = [...pts.values()];
      return b ? { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { cx: a.x, cy: a.y, d: 0 };
    };
    stage.addEventListener('pointerdown', (e) => {
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX - sr.left, y: e.clientY - sr.top });
      last = gesture();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX - sr.left, y: e.clientY - sr.top });
      const g = gesture();
      x += g.cx - last.cx;
      y += g.cy - last.cy;
      if (g.d && last.d) zoomAt(g.cx, g.cy, g.d / last.d);
      else clamp();
      last = g;
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      last = pts.size ? gesture() : null;
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomAt(e.clientX - sr.left, e.clientY - sr.top, Math.exp(-e.deltaY / 300));
    }, { passive: false });

    const close = (value) => {
      node.classList.remove('open');
      setTimeout(() => node.remove(), 250);
      resolve(value);
    };
    node.querySelector('[data-cancel]').addEventListener('click', () => close(null));
    node.querySelector('[data-done]').addEventListener('click', () => {
      // Frame → image pixels.
      const sx = (fx - x) / s;
      const sy = (fy - y) / s;
      const sw = fw / s;
      const sh = fh / s;
      const scale = Math.min(1, max / Math.max(sw, sh));
      const out = document.createElement('canvas');
      out.width = Math.round(sw * scale);
      out.height = Math.round(sh * scale);
      const ctx = out.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, out.width, out.height);
      close(out.toDataURL('image/jpeg', quality));
    });
    requestAnimationFrame(() => node.classList.add('open'));
  });
}
