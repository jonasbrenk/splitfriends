// Reusable picker sheets. Each resolves with the chosen value, or undefined when dismissed.
import { html } from './html.js';
import { icon } from './icons.js';
import { avatar, catTile } from './bits.js';
import { openSheet } from './sheet.js';
import { CATEGORIES } from '../core/categories.js';
import { CURRENCIES, currencyName } from '../core/money.js';

function pick(opts, attach) {
  let value;
  return openSheet({
    ...opts,
    mount(node, close) {
      node.querySelectorAll('[data-value]').forEach((b) =>
        b.addEventListener('click', () => {
          value = b.dataset.value;
          close();
        }),
      );
      attach?.(node, close, (v) => (value = v));
    },
  }).then(() => value);
}

const check = (on) => (on ? html`<span class="pick-check">${icon('check')}</span>` : '');

export function pickMember(members, selected, title, label = (m) => m.name) {
  return pick({
    title,
    body: html`<ul class="list pick">
      ${members.map(
        (m) => html`<li><button class="row" data-value="${m.id}">
          ${avatar(m)}<span class="row-main row-title">${label(m)}</span>${check(m.id === selected)}
        </button></li>`,
      )}
    </ul>`,
  });
}

export function pickCategory(selected) {
  return pick({
    title: 'Kategorie',
    body: html`<div class="cat-grid">
      ${CATEGORIES.map(
        (c) => html`<button class="cat-pick ${c.id === selected ? 'on' : ''}" data-value="${c.id}">
          ${catTile(c.id, 'lg')}<span>${c.name}</span>
        </button>`,
      )}
    </div>`,
  });
}

const RECENT = 'sf-recent-currencies';
const recentCurrencies = () => JSON.parse(localStorage.getItem(RECENT) ?? '[]');

function rememberCurrency(c) {
  localStorage.setItem(RECENT, JSON.stringify([c, ...recentCurrencies().filter((x) => x !== c)].slice(0, 5)));
}

/** Searchable list of all currencies; the group currency and recent ones on top. */
export function pickCurrency(selected, first) {
  // An old group may still use a replaced currency: it stays on top; recent picks only if still current.
  const top = [...new Set([first, ...recentCurrencies().filter((c) => CURRENCIES.includes(c))].filter(Boolean))];
  const item = (c) => html`<li data-search="${`${c} ${currencyName(c)}`.toLowerCase()}"><button class="row" data-value="${c}">
    <span class="row-main row-title">${currencyName(c)}</span><span class="sub cur-code">${c}</span>${check(c === selected)}
  </button></li>`;
  return pick(
    {
      title: 'Währung',
      cls: 'tall',
      body: html`
        <label class="search">${icon('search')}<input type="search" placeholder="Suchen" autocomplete="off" enterkeyhint="search"><button type="button" class="search-clear" aria-label="Suche leeren">${icon('close')}</button></label>
        <div class="cur-lists">
          <h3 class="section-head">Zuletzt</h3>
          <ul class="list pick">${top.map(item)}</ul>
          <h3 class="section-head">Alle</h3>
          <ul class="list pick">${CURRENCIES.map(item)}</ul>
        </div>
        <p class="empty small" hidden>Nichts gefunden</p>`,
    },
    (node) => {
      const input = node.querySelector('input');
      const lists = node.querySelector('.cur-lists');
      const empty = node.querySelector('.empty');
      const all = node.querySelector('.cur-lists > ul:last-of-type');
      const items = [...all.children]; // alphabetical
      // Best hits first: code (EUR), then name start (Euro), then a word in the name (Schweizer Franken for
      // "fr"), then the name anywhere. A single letter only matches starts, else almost everything matches.
      const score = (li, q) => {
        const [code, ...words] = li.dataset.search.split(' ');
        const name = words.join(' ');
        if (code === q) return 0;
        if (code.startsWith(q)) return 1;
        if (name.startsWith(q)) return 2;
        if (words.some((w) => w.startsWith(q) || w.split('-').some((p) => p.startsWith(q)))) return 3;
        return q.length > 1 && name.includes(q) ? 4 : -1;
      };
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        lists.classList.toggle('searching', !!q);
        const ranked = items
          .map((li, i) => ({ li, i, s: q ? score(li, q) : 0 }))
          .sort((a, b) => (a.s < 0) - (b.s < 0) || a.s - b.s || a.i - b.i);
        for (const { li, s } of ranked) li.hidden = s < 0;
        all.append(...ranked.map((r) => r.li));
        empty.hidden = ranked.some((r) => r.s >= 0);
        node.querySelector('.sheet-body').scrollTop = 0;
      });
      node.querySelectorAll('[data-value]').forEach((b) => b.addEventListener('click', () => rememberCurrency(b.dataset.value)));
    },
  );
}

const EMOJIS = ['🏖️', '⛵️', '🏔️', '🦙', '🏕️', '✈️', '🚐', '🏠', '🍕', '🍻', '🎉', '⚽️', '🎿', '🌴', '🗺️', '💸', '🎸', '🐶', '🌮', '☕️', '🚲', '🎮', '❤️', '⭐️'];

export function pickEmoji(selected) {
  return pick({
    title: 'Symbol',
    body: html`<div class="emoji-grid">
      ${EMOJIS.map((e) => html`<button class="${e === selected ? 'on' : ''}" data-value="${e}">${e}</button>`)}
    </div>`,
  });
}

/** Single text field. Resolves with the trimmed text (only when confirmed). */
export function promptText({ title, value = '', placeholder = '', inputmode = 'text', done = 'Fertig' }) {
  return pick(
    {
      title,
      cancel: true,
      focus: 'input',
      body: html`<form class="prompt stack">
        <input class="field" value="${value}" placeholder="${placeholder}" inputmode="${inputmode}" enterkeyhint="done" autocomplete="off">
        <button class="btn primary block" type="submit">${done}</button>
      </form>`,
    },
    (node, close, set) => {
      const input = node.querySelector('input');
      node.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        set(input.value.trim());
        close();
      });
    },
  );
}
