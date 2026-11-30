// Record a payment between two members. Full-screen sheet.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar, dayLabel, shortDate, shortName } from '../ui/bits.js';
import { formatAmount, formatMoney, parseAmount } from '../core/money.js';
import { today } from '../core/expense.js';
import { store } from '../store.js';
import { back } from '../router.js';
import { pickMember, pickCurrency, promptText } from '../ui/pickers.js';
import { getRate } from '../core/rates.js';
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
      currency: g.currency,
      rate: 1,
      rateTouched: false,
    };
    const pay = root.querySelector('.pay');
    const save = root.querySelector('[data-save]');
    const nm = (id) => (id === me ? 'Du' : shortName(g, id));

    const valid = () => !!parseAmount(d.text) && d.from !== d.to && d.rate > 0;
    const foreign = () => d.currency !== g.currency;
    // In another currency: "≈ amount in group currency", tap to type the rate.
    const fxText = () => {
      if (!d.rate) return 'Kurs eingeben';
      const a = parseAmount(d.text);
      return `≈ ${a ? formatMoney(Math.round(a * d.rate), g.currency) : `– ${g.currency}`}`;
    };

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
          <button class="cur-chip" data-cur aria-label="Währung">${d.currency}</button>
          <input class="amount-input" inputmode="decimal" placeholder="0,00" value="${d.text}" aria-label="Betrag" autocomplete="off">
        </div>
        <button class="fx-line link ${d.rate ? '' : 'bad'}" ${foreign() ? '' : 'hidden'}><span>${fxText()}</span>${icon('pencil', 'inline')}</button>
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
        pay.querySelector('.fx-line span').textContent = fxText();
      });
      pay.querySelector('[data-cur]').addEventListener('click', async () => {
        const c = await pickCurrency(d.currency, g.currency);
        if (c && c !== d.currency) {
          d.currency = c;
          d.rateTouched = false;
          d.rate = c === g.currency ? 1 : await getRate(c, g.currency, d.date).catch(() => null);
          render();
        }
      });
      pay.querySelector('.fx-line').addEventListener('click', async () => {
        const t = await promptText({ title: `Kurs: 1 ${d.currency} = … ${g.currency}`, value: d.rate ? String(d.rate).replace('.', ',') : '', inputmode: 'decimal' });
        const r = t && Number(t.replace(',', '.'));
        if (r > 0) {
          d.rate = r;
          d.rateTouched = true;
          render();
        }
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
          // The rate of that day, unless typed in by hand.
          if (foreign() && !d.rateTouched) {
            getRate(d.currency, g.currency, d.date).then((r) => {
              if (r) {
                d.rate = r;
                render();
              }
            }, () => {});
          }
        }
      });
    };

    save.addEventListener('click', () => {
      if (!valid()) return;
      const amount = parseAmount(d.text);
      const e = store.addPayment(g.id, { from: d.from, to: d.to, amount, date: d.date, ...(foreign() ? { currency: d.currency, rate: d.rate } : {}) });
      sessionStorage.setItem('sf-flash', e.id);
      back(`/g/${g.id}/salden`);
      toast(`${formatMoney(amount, d.currency)} erfasst`);
    });

    render();
  },
};
