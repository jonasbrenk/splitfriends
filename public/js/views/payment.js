// Record a payment between two members. Full-screen sheet.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar, dayLabel, shortDate } from '../ui/bits.js';
import { formatAmount, formatMoney, parseAmount } from '../core/money.js';
import { today } from '../core/expense.js';
import { store } from '../store.js';
import { back } from '../router.js';
import { pickMember } from '../ui/pickers.js';
import { toast } from '../ui/toast.js';
import { notFound } from './group.js';
import { autosize } from '../ui/motion.js';

export default {
  kind: 'sheet',
  render({ params }) {
    const g = store.group(params.id);
    if (!g) return notFound;
    return html`
      <div class="screen sheet-screen payment">
        <header class="bar sheet-bar">
          <button class="icon-btn" data-back="/g/${g.id}/salden" aria-label="Abbrechen">${icon('close')}</button>
          <h2 class="bar-title">Zahlung</h2>
          <button class="icon-btn filled save" data-save aria-label="Speichern" disabled>${icon('check')}</button>
        </header>
        <div class="pay"></div>
      </div>`;
  },

  mount(root, { params, query }) {
    const g = store.group(params.id);
    if (!g) return;
    const me = store.me(g.id);
    const active = g.members.filter((m) => !m.archived);
    const d = {
      from: query.get('von') ?? me ?? active[0].id,
      to: query.get('an') ?? active.find((m) => m.id !== (query.get('von') ?? me))?.id,
      text: query.get('betrag') ? formatAmount(Number(query.get('betrag'))) : '',
      date: today(),
    };
    const pay = root.querySelector('.pay');
    const save = root.querySelector('[data-save]');
    const nm = (id) => (id === me ? 'Du' : store.member(g, id).name);

    const valid = () => !!parseAmount(d.text) && d.from !== d.to;

    const render = () => {
      const sentence = d.from === me ? `Du hast ${nm(d.to)} bezahlt` : d.to === me ? `${nm(d.from)} hat dich bezahlt` : `${nm(d.from)} hat ${nm(d.to)} bezahlt`;
      pay.innerHTML = html`
        <div class="pay-people">
          <button class="pay-person" data-who="from">${avatar(store.member(g, d.from), 'xl')}<span>${nm(d.from)}</span></button>
          <span class="pay-arrow">${icon('arrow')}</span>
          <button class="pay-person" data-who="to">${avatar(store.member(g, d.to), 'xl')}<span>${nm(d.to)}</span></button>
        </div>
        <p class="pay-sentence">${sentence}</p>
        <div class="amount-hero">
          <span class="cur-chip static">${g.currency}</span>
          <input class="amount-input" inputmode="decimal" placeholder="0,00" value="${d.text}" aria-label="Betrag" autocomplete="off">
        </div>
        <div class="meta-row center">
          <label class="chip soft date-chip">${icon('calendar')}<span>${d.date === today() ? 'Heute' : dayLabel(d.date) === 'Gestern' ? 'Gestern' : shortDate(d.date)}</span>
            <input type="date" value="${d.date}" max="${today()}" aria-label="Datum">
          </label>
        </div>`;
      save.disabled = !valid();
      autosize(pay.querySelector('.amount-input'));
      pay.querySelector('.amount-input').addEventListener('input', (e) => {
        d.text = e.target.value;
        save.disabled = !valid();
      });
      pay.querySelectorAll('[data-who]').forEach((b) =>
        b.addEventListener('click', async () => {
          const who = b.dataset.who;
          const id = await pickMember(active, d[who], who === 'from' ? 'Wer hat bezahlt?' : 'An wen?', (m) => nm(m.id));
          if (id) {
            d[who] = id;
            render();
          }
        }),
      );
      pay.querySelector('input[type=date]').addEventListener('change', (e) => {
        if (e.target.value) {
          d.date = e.target.value;
          render();
        }
      });
    };

    save.addEventListener('click', () => {
      if (!valid()) return;
      const amount = parseAmount(d.text);
      const e = store.addPayment(g.id, { from: d.from, to: d.to, amount, date: d.date });
      sessionStorage.setItem('sf-flash', e.id);
      back(`/g/${g.id}/salden`);
      toast(`${formatMoney(amount, g.currency)} erfasst`);
    });

    render();
  },
};
