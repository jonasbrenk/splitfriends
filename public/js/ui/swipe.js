// Swipe a list row left to reveal a delete action (iOS style). Deleting always needs the tap.

export function swipeRows(root, onDelete) {
  let open = null;
  const closeOpen = () => {
    if (open) open.style.transform = '';
    open = null;
  };

  for (const row of root.querySelectorAll('.swipe')) {
    const content = row.querySelector('.swipe-content');
    const width = 88;
    let x0;
    let y0;
    let dx = 0;
    let mode = null; // null | 'h' | 'v'
    let base = 0;

    row.querySelector('.swipe-action').addEventListener('click', () => onDelete(row.dataset.id, row));

    content.addEventListener('touchstart', (e) => {
      if (open && open !== content) closeOpen();
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      base = open === content ? -width : 0;
      mode = null;
      dx = 0;
    }, { passive: true });

    content.addEventListener('touchmove', (e) => {
      const mx = e.touches[0].clientX - x0;
      const my = e.touches[0].clientY - y0;
      if (!mode && Math.hypot(mx, my) > 8) mode = Math.abs(mx) > Math.abs(my) ? 'h' : 'v';
      if (mode !== 'h') return;
      // Rubber band beyond the button width.
      const raw = Math.min(0, base + mx);
      dx = raw < -width ? -width + (raw + width) * 0.25 : raw;
      content.style.transition = 'none';
      content.style.transform = `translateX(${dx}px)`;
    }, { passive: true });

    content.addEventListener('touchend', () => {
      if (mode !== 'h') return;
      content.style.transition = '';
      if (dx < -width / 2) {
        content.style.transform = `translateX(-${width}px)`;
        open = content;
      } else {
        content.style.transform = '';
        if (open === content) open = null;
      }
    });

    // A swiped row should not also follow its link.
    content.addEventListener('click', (e) => {
      if (mode === 'h' || open === content) {
        e.preventDefault();
        e.stopPropagation();
        closeOpen();
        mode = null;
      }
    }, true);
  }
}
