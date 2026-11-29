// Small shared UI pieces: avatars, group tiles, amounts, dates.
import { html } from './html.js';
import { hash } from '../core/split.js';
import { formatMoney, formatAmount } from '../core/money.js';
import { category } from '../core/categories.js';
import { icon } from './icons.js';

/** Group colours: [light accent, dark-mode accent]. Also used for the status bar. */
export const GROUP_COLORS = {
  terracotta: ['#D9653B', '#F08A5D'],
  ocean: ['#2F6FD0', '#5B95F0'],
  forest: ['#2E8B57', '#4CC17E'],
  plum: ['#8E44AD', '#B57BD6'],
  sun: ['#D99A1E', '#F2BE4B'],
  rose: ['#D24C78', '#F07DA2'],
  teal: ['#14877A', '#35C2B0'],
  slate: ['#4B5563', '#9CA3AF'],
};

const HUES = [12, 32, 150, 190, 215, 255, 285, 330];

export function initials(name) {
  const parts = name.replace(/\./g, '').trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function avatar(member, size = '') {
  const h = HUES[hash(member.name) % HUES.length];
  return html`<span class="av ${size}" style="--h:${h}" aria-hidden="true">${initials(member.name)}</span>`;
}

export function groupTile(g, cls = '') {
  const style = `--g:${GROUP_COLORS[g.color]?.[0]};--g-dark:${GROUP_COLORS[g.color]?.[1]}`;
  return g.photo
    ? html`<span class="tile ${cls}" style="${style}"><img src="${g.photo}" alt=""></span>`
    : html`<span class="tile ${cls}" style="${style}">${g.emoji}</span>`;
}

export function catTile(id, cls = '') {
  if (id === null) return html`<span class="cat cat-payment ${cls}">${icon('cash')}</span>`;
  const c = category(id);
  return html`<span class="cat cat-${c.id} ${cls}">${icon(c.icon)}</span>`;
}

const money = (cents, currency) => (currency ? formatMoney(Math.abs(cents), currency) : formatAmount(Math.abs(cents)));

/** "du bekommst" / "du schuldest" (or "bekommt" / "schuldet") for a balance. */
export function owedLabel(cents, you = true) {
  if (you) return cents > 0 ? 'du bekommst' : 'du schuldest';
  return cents > 0 ? 'bekommt' : 'schuldet';
}

/** Stacked label + amount for row ends, coloured, never signed. currency=null: plain number. */
export function owed(cents, currency = null, you = true) {
  if (cents === 0) return html`<span class="sub">ausgeglichen</span>`;
  const tone = cents > 0 ? 'pos' : 'neg';
  return html`<span class="eff-label ${tone}">${owedLabel(cents, you)}</span><span class="amt ${tone}">${money(cents, currency)}</span>`;
}

/** Inline: "du bekommst 7,50 PEN" with the amount coloured. */
export function owedInline(cents, currency = null, you = true) {
  const tone = cents > 0 ? 'pos' : 'neg';
  return html`${owedLabel(cents, you)} <span class="amt ${tone}">${money(cents, currency)}</span>`;
}

export const memberName = (g, id, meId) =>
  id === meId ? 'Du' : (g.members.find((m) => m.id === id)?.name ?? '?');

const DAY = 86400000;
const dateOf = (iso) => new Date(`${iso}T12:00:00`);

export function dayLabel(iso) {
  const d = dateOf(iso);
  const now = new Date();
  const diff = Math.round((dateOf(now.toLocaleDateString('sv-SE')) - d) / DAY);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Gestern';
  const opts = { weekday: 'long', day: 'numeric', month: 'long' };
  if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('de-DE', opts);
}

export function shortDate(iso) {
  const d = dateOf(iso);
  const opts = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('de-DE', opts);
}

export function timeLabel(isoTime) {
  const d = new Date(isoTime);
  const day = dayLabel(d.toLocaleDateString('sv-SE'));
  const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}
