// Full-screen sheets (new group, new expense, payment …) close by dragging them down, like iOS modals.
// Starts only at the top of the page; while dragging, the sheet follows the finger instead of the iOS bounce.
import { skipTransition, preview } from '../router.js';

const CLOSE_AT = 110; // px dragged, or a quick flick
const app = () => document.getElementById('app');

export function swipeToClose() {
  let y0 = null;
  let x0 = 0;
  let dy = 0;
  let t0 = 0;
  let dragging = false;
  let screen = null;
  let under = null;

  // The page the sheet closes to, drawn behind it while dragging (like iOS shows the page below a modal).
  const showUnder = () => {
    under = document.createElement('div');
    under.id = 'under';
    under.setAttribute('aria-hidden', 'true');
    under.innerHTML = preview(screen.querySelector('[data-back]').dataset.back || '/');
    app().before(under);
  };
  const removeUnder = () => {
    under?.remove();
    under = null;
  };

  const reset = () => {
    y0 = null;
    dragging = false;
    dy = 0;
  };

  addEventListener('touchstart', (e) => {
    reset();
    if (app().dataset.kind !== 'sheet' || scrollY > 0 || e.touches.length > 1) return;
    if (document.querySelector('.sheet-wrap, .viewer, .cropper')) return; // a picker or photo is open on top
    screen = app().querySelector('.screen');
    if (!screen?.querySelector('[data-back]')) return; // nothing to close to (e.g. login)
    y0 = e.touches[0].clientY;
    x0 = e.touches[0].clientX;
    t0 = Date.now();
  }, { passive: true });

  addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const t = e.touches[0];
    dy = t.clientY - y0;
    if (!dragging) {
      // Only a mainly downward drag at the top of the page; everything else scrolls as usual.
      if (dy < 8 || Math.abs(t.clientX - x0) > dy || scrollY > 0) {
        if (dy < -4 || Math.abs(t.clientX - x0) > 12) reset();
        return;
      }
      dragging = true;
      document.activeElement?.blur?.();
      showUnder();
      document.documentElement.classList.add('sheet-dragging');
      screen.style.transition = 'none';
    }
    e.preventDefault(); // no bounce: the sheet itself moves
    const d = Math.max(0, dy - 8);
    screen.style.transform = `translateY(${d}px)`;
    under?.style.setProperty('--dim', String(Math.max(0, 0.25 * (1 - d / innerHeight))));
  }, { passive: false });

  const end = () => {
    if (!dragging) return reset();
    const fast = dy > 40 && dy / (Date.now() - t0) > 0.6;
    const s = screen;
    s.style.transition = 'transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)';
    if (dy > CLOSE_AT || fast) {
      s.style.transform = 'translateY(100vh)';
      setTimeout(() => {
        skipTransition();
        s.querySelector('[data-back]')?.click(); // same as the × (drafts etc. behave the same)
        document.documentElement.classList.remove('sheet-dragging');
        removeUnder();
      }, 260);
    } else {
      s.style.transform = '';
      setTimeout(() => {
        document.documentElement.classList.remove('sheet-dragging');
        removeUnder();
      }, 280);
    }
    reset();
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);
}
