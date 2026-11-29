// Group settings: look, currency, members, sharing.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar, groupTile, owed, GROUP_COLORS } from '../ui/bits.js';
import { balances } from '../core/balances.js';
import { store } from '../store.js';
import { openSheet } from '../ui/sheet.js';
import { pickEmoji, pickCurrency, promptText } from '../ui/pickers.js';
import { pickPhoto } from '../ui/photo.js';
import { toast } from '../ui/toast.js';
import { notFound } from './group.js';

export function swatches(selected) {
  return html`<div class="swatches" role="radiogroup" aria-label="Farbe">
    ${Object.entries(GROUP_COLORS).map(
      ([k, [c, dark]]) => html`<button class="swatch ${k === selected ? 'on' : ''}" style="--c:${c};--c-dark:${dark}" data-color="${k}" role="radio" aria-checked="${k === selected}" aria-label="${k}"></button>`,
    )}
  </div>`;
}

function memberSheet(g, m) {
  const me = store.me(g.id);
  const bal = balances(g)[m.id] ?? 0;
  return openSheet({
    title: m.name,
    body: html`
      <ul class="list card">
        <li><button class="row" data-act="rename">${icon('pencil')}<span class="row-main row-title">Umbenennen</span></button></li>
        ${m.archived
          ? html`<li><button class="row" data-act="restore">${icon('userPlus')}<span class="row-main row-title">Wiederherstellen</span></button></li>`
          : html`<li><button class="row danger-text" data-act="archive" ${bal !== 0 || m.id === me ? 'disabled' : ''}>
              ${icon('trash')}<span class="row-main"><span class="row-title">Entfernen</span>${bal !== 0 ? html`<span class="sub">Erst ausgleichen</span>` : ''}</span>
            </button></li>`}
      </ul>`,
    mount(node, close) {
      node.querySelectorAll('[data-act]').forEach((b) =>
        b.addEventListener('click', async () => {
          const act = b.dataset.act;
          close();
          if (act === 'rename') {
            const name = await promptText({ title: 'Name', value: m.name });
            if (name) store.updateMember(g.id, m.id, { name });
          }
          if (act === 'archive') store.updateMember(g.id, m.id, { archived: true });
          if (act === 'restore') store.updateMember(g.id, m.id, { archived: false });
        }),
      );
    },
  });
}

export default {
  live: true,
  render({ params }) {
    const g = store.group(params.id);
    if (!g) return notFound;
    const me = store.me(g.id);
    const bal = balances(g);
    const members = [...g.members].sort((a, b) => a.archived - b.archived);
    const hasExpenses = g.expenses.some((e) => !e.deleted);

    return html`
      <div class="screen settings">
        <header class="bar">
          <a class="icon-btn" href="/g/${g.id}" data-back="/g/${g.id}" aria-label="Zurück">${icon('back')}</a>
          <h2 class="bar-title">Gruppe</h2>
          <span class="icon-btn ghost"></span>
        </header>

        <div class="look">
          <button class="look-tile" data-photo aria-label="Foto">
            ${groupTile(g, 'xl')}
            <span class="look-cam">${icon('camera')}</span>
          </button>
          ${g.photo ? html`<button class="link" data-photo-remove>Foto entfernen</button>` : ''}
        </div>

        <ul class="list card">
          <li class="row"><input class="field-plain" data-name value="${g.name}" aria-label="Name" enterkeyhint="done"></li>
          <li><button class="row" data-emoji><span class="row-main row-title">Symbol</span><span class="row-end big-emoji">${g.emoji}</span>${icon('chevron', 'row-chevron')}</button></li>
          <li class="row col">${swatches(g.color)}</li>
          <li>
            <label class="row">
              <span class="row-main"><span class="row-title">Schulden vereinfachen</span><span class="sub">Weniger Überweisungen</span></span>
              <input type="checkbox" class="switch" data-simplify ${g.simplify === false ? '' : 'checked'}>
            </label>
          </li>
          <li>
            <button class="row" data-currency ${hasExpenses ? 'disabled' : ''}>
              <span class="row-main"><span class="row-title">Gruppenwährung</span><span class="sub">Alle Schulden werden darin berechnet</span></span><span class="row-end sub">${g.currency}</span>${hasExpenses ? '' : icon('chevron', 'row-chevron')}
            </button>
          </li>
        </ul>

        <h3 class="section-head">Personen</h3>
        <ul class="list card">
          ${members.map(
            (m) => html`
              <li>
                <button class="row ${m.archived ? 'dim' : ''}" data-member="${m.id}">
                  ${avatar(m, 'sm')}
                  <span class="row-main"><span class="row-title">${m.name}${m.id === me ? html` <span class="tag">Du</span>` : ''}</span></span>
                  <span class="row-end">${bal[m.id] ? owed(bal[m.id], g.currency, m.id === me) : ''}</span>
                </button>
              </li>`,
          )}
          <li><button class="row accent-text" data-add>${icon('userPlus')}<span class="row-main row-title">Person hinzufügen</span></button></li>
        </ul>

        <h3 class="section-head">Einladen</h3>
        <ul class="list card">
          <li><button class="row accent-text" data-share>${icon('share')}<span class="row-main row-title">Link teilen</span></button></li>
        </ul>
      </div>`;
  },

  mount(root, { params }) {
    const g = store.group(params.id);
    if (!g) return;
    const on = (sel, fn) => root.querySelector(sel)?.addEventListener('click', fn);

    on('[data-photo]', async () => {
      const photo = await pickPhoto({ aspect: 4 / 3 });
      if (photo) store.updateGroup(g.id, { photo });
    });
    on('[data-photo-remove]', () => store.updateGroup(g.id, { photo: null }));
    on('[data-emoji]', async () => {
      const emoji = await pickEmoji(g.emoji);
      if (emoji) store.updateGroup(g.id, { emoji });
    });
    on('[data-currency]', async () => {
      const currency = await pickCurrency(g.currency, g.currency);
      if (currency) store.updateGroup(g.id, { currency });
    });
    on('[data-add]', async () => {
      const name = await promptText({ title: 'Person hinzufügen', placeholder: 'Name', done: 'Hinzufügen' });
      if (name) store.addMember(g.id, name);
    });
    on('[data-share]', async () => {
      let url;
      try {
        url = await store.invite(g.id);
      } catch {
        toast('Keine Verbindung');
        return;
      }
      if (navigator.share) {
        navigator.share({ title: g.name, url }).catch(() => {});
      } else {
        await navigator.clipboard.writeText(url);
        toast('Link kopiert');
      }
    });

    const name = root.querySelector('[data-name]');
    const saveName = () => name.value.trim() && name.value.trim() !== g.name && store.updateGroup(g.id, { name: name.value.trim() });
    name.addEventListener('change', saveName);
    name.addEventListener('keydown', (e) => e.key === 'Enter' && name.blur());

    root.querySelector('[data-simplify]').addEventListener('change', (e) => store.updateGroup(g.id, { simplify: e.target.checked }));
    root.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => store.updateGroup(g.id, { color: b.dataset.color })));
    root.querySelectorAll('[data-member]').forEach((b) => b.addEventListener('click', () => memberSheet(g, store.member(g, b.dataset.member))));
  },
};
