// Create a group. Full-screen sheet.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar, groupTile } from '../ui/bits.js';
import { store } from '../store.js';
import { navigate } from '../router.js';
import { pickEmoji, pickCurrency } from '../ui/pickers.js';
import { pickPhoto } from '../ui/photo.js';
import { swatches } from './settings.js';

const COLORS = ['terracotta', 'ocean', 'forest', 'plum', 'sun', 'rose', 'teal'];

export default {
  kind: 'sheet',
  render() {
    return html`
      <div class="screen sheet-screen new-group">
        <header class="bar sheet-bar">
          <button class="icon-btn" data-back="/" aria-label="Abbrechen">${icon('close')}</button>
          <h2 class="bar-title">Neue Gruppe</h2>
          <button class="icon-btn filled save" data-save aria-label="Erstellen" disabled>${icon('check')}</button>
        </header>
        <div class="form"></div>
      </div>`;
  },

  mount(root) {
    const d = {
      name: '',
      emoji: '🏖️',
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      photo: null,
      currency: 'EUR',
      others: [],
    };
    const form = root.querySelector('.form');
    const save = root.querySelector('[data-save]');
    const valid = () => d.name.trim();

    const render = () => {
      form.innerHTML = html`
        <div class="look">
          <button class="look-tile" data-emoji aria-label="Symbol">${groupTile({ ...d, id: 'new' }, 'xl')}</button>
          <button class="link" data-photo>${icon('camera', 'inline')} Foto</button>
        </div>
        <input class="title-input center" data-name placeholder="Name der Gruppe" value="${d.name}" autocomplete="off" enterkeyhint="next">
        ${swatches(d.color)}
        <ul class="list card">
          <li><button class="row" data-currency><span class="row-main row-title">Währung</span><span class="row-end sub">${d.currency}</span>${icon('chevron', 'row-chevron')}</button></li>
        </ul>
        <h3 class="section-head">Personen</h3>
        <ul class="list card people">
          <li class="row">${avatar(store.user(), 'sm')}<span class="row-main row-title">${store.user().name}</span><span class="tag">Du</span></li>
          ${d.others.map(
            (n, i) => html`<li class="row">${avatar({ name: n }, 'sm')}<span class="row-main row-title">${n}</span><button class="icon-btn small" data-remove="${i}" aria-label="Entfernen">${icon('close')}</button></li>`,
          )}
          <li class="row"><span class="av sm add">${icon('plus')}</span><form class="grow" data-add-form><input class="field-plain" data-other placeholder="Name hinzufügen" autocomplete="off" enterkeyhint="done"></form></li>
        </ul>`;
      save.disabled = !valid();
      wire();
    };

    const wire = () => {
      const q = (s) => form.querySelector(s);
      q('[data-name]').addEventListener('input', (e) => {
        d.name = e.target.value;
        save.disabled = !valid();
      });
      q('[data-add-form]').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = q('[data-other]').value.trim();
        if (!v) return;
        d.others.push(v);
        render();
        form.querySelector('[data-other]').focus({ preventScroll: true });
      });
      form.querySelectorAll('[data-remove]').forEach((b) =>
        b.addEventListener('click', () => {
          d.others.splice(Number(b.dataset.remove), 1);
          render();
        }),
      );
      form.querySelectorAll('[data-color]').forEach((b) =>
        b.addEventListener('click', () => {
          d.color = b.dataset.color;
          render();
        }),
      );
      q('[data-emoji]').addEventListener('click', async () => {
        const emoji = await pickEmoji(d.emoji);
        if (emoji) {
          d.emoji = emoji;
          d.photo = null;
          render();
        }
      });
      q('[data-photo]').addEventListener('click', async () => {
        const photo = await pickPhoto({ aspect: 4 / 3 });
        if (photo) {
          d.photo = photo;
          render();
        }
      });
      q('[data-currency]').addEventListener('click', async () => {
        const c = await pickCurrency(d.currency, d.currency);
        if (c) {
          d.currency = c;
          render();
        }
      });
    };

    save.addEventListener('click', () => {
      if (!valid()) return;
      const pending = form.querySelector('[data-other]').value.trim();
      if (pending) d.others.push(pending);
      const g = store.createGroup({
        name: d.name.trim(),
        emoji: d.emoji,
        color: d.color,
        photo: d.photo,
        currency: d.currency,
        others: d.others,
      });
      navigate(`/g/${g.id}`, { replace: true, dir: 'down' });
    });

    render();
  },
};
