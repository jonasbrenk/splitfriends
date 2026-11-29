// Small duotone illustrations for empty states, in the app's colours (light and dark via CSS variables).
import { raw } from './html.js';

const ART = {
  // No expenses yet: a receipt with a + badge.
  receipt: `
    <circle class="ill-bg" cx="60" cy="60" r="52"/>
    <path class="ill-paper" d="M38 26h40a3 3 0 0 1 3 3v62l-6-4-6 4-6-4-6 4-6-4-6 4-6-4-4 3V29a3 3 0 0 1 3-3z"/>
    <path class="ill-line" d="M46 42h26M46 52h26M46 62h16"/>
    <circle class="ill-accent" cx="82" cy="80" r="14"/>
    <path class="ill-on" d="M82 73v14M75 80h14"/>`,
  // No groups yet: three friends and a + badge.
  groups: `
    <circle class="ill-bg" cx="60" cy="60" r="52"/>
    <circle class="ill-paper" cx="42" cy="50" r="11"/>
    <path class="ill-paper" d="M24 82a18 18 0 0 1 36 0z"/>
    <circle class="ill-paper" cx="74" cy="46" r="12"/>
    <path class="ill-paper" d="M54 80a20 20 0 0 1 40 0z"/>
    <circle class="ill-accent" cx="86" cy="84" r="13"/>
    <path class="ill-on" d="M86 77.5v13M79.5 84h13"/>`,
  // Nothing found: a magnifier over an empty card.
  search: `
    <circle class="ill-bg" cx="60" cy="60" r="52"/>
    <rect class="ill-paper" x="28" y="34" width="50" height="40" rx="8"/>
    <path class="ill-line" d="M37 47h22M37 57h14"/>
    <circle class="ill-glass" cx="72" cy="66" r="15"/>
    <path class="ill-handle" d="M83 77l10 10"/>`,
  // All settled: a check with a little confetti.
  settled: `
    <circle class="ill-bg" cx="60" cy="60" r="52"/>
    <circle class="ill-accent" cx="60" cy="62" r="24"/>
    <path class="ill-on ill-check" d="M49 62l8 8 15-16"/>
    <rect class="ill-c1" x="28" y="30" width="7" height="7" rx="2" transform="rotate(20 31.5 33.5)"/>
    <rect class="ill-c2" x="86" y="28" width="6" height="6" rx="1.5" transform="rotate(-15 89 31)"/>
    <circle class="ill-c3" cx="92" cy="58" r="3.5"/>
    <circle class="ill-c2" cx="24" cy="66" r="3"/>
    <rect class="ill-c3" x="38" y="90" width="6" height="6" rx="1.5" transform="rotate(35 41 93)"/>
    <circle class="ill-c1" cx="84" cy="92" r="3"/>`,
  // No activity yet: a card with a pulse line.
  activity: `
    <circle class="ill-bg" cx="60" cy="60" r="52"/>
    <rect class="ill-paper" x="24" y="34" width="72" height="52" rx="10"/>
    <path class="ill-pulse" d="M32 62h14l6-14 9 26 7-16 4 4h16"/>`,
};

/** Empty-state illustration by name (receipt, groups, search, settled, activity). */
export function illustration(name) {
  return raw(`<div class="ill" aria-hidden="true"><svg viewBox="0 0 120 120" width="112" height="112">${ART[name]}</svg></div>`);
}
