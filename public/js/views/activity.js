// Activity log of a group, newest first.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar, memberName, dayLabel, owedInline } from '../ui/bits.js';
import { formatMoney } from '../core/money.js';
import { ownEffect } from '../core/balances.js';
import { store } from '../store.js';
import { notFound } from './group.js';

const VERB = { add: 'hinzugefügt', edit: 'bearbeitet', delete: 'gelöscht', restore: 'wiederhergestellt' };

export default {
  live: true,
  render({ params }) {
    const g = store.group(params.id);
    if (!g) return notFound;
    const me = store.me(g.id);
    const name = (id) => memberName(g, id, me);
    const entries = [...g.log].sort((a, b) => b.at.localeCompare(a.at));
    const days = [];
    for (const l of entries) {
      const day = new Date(l.at).toLocaleDateString('sv-SE');
      if (days.at(-1)?.day !== day) days.push({ day, items: [] });
      days.at(-1).items.push(l);
    }

    const line = (l) => {
      const e = store.expense(g, l.expenseId);
      if (!e) return '';
      const who = html`<b>${name(l.by)}</b>`;
      const has = l.by === me ? 'hast' : 'hat';
      const what = e.type === 'payment'
        ? html`die Zahlung ${name(e.paidBy)} → ${name(Object.keys(e.shares)[0])} über ${formatMoney(e.amount, e.currency)}`
        : html`„${e.title}“`;
      const fx = me && l.action !== 'delete' && e.type === 'expense' ? ownEffect(e, me) : null;
      const time = new Date(l.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      return html`
        <li>
          <a class="row log-row" href="/g/${g.id}/a/${e.id}">
            ${avatar(store.member(g, l.by), 'sm')}
            <span class="row-main">
              <span class="log-text">${who} ${has} ${what} ${VERB[l.action]}</span>
              <span class="sub">${time}${fx?.involved && fx.net ? html` · ${owedInline(fx.net, e.currency === g.currency ? null : e.currency)}` : ''}</span>
            </span>
          </a>
        </li>`;
    };

    return html`
      <div class="screen">
        <header class="bar">
          <a class="icon-btn" href="/g/${g.id}" data-back="/g/${g.id}" aria-label="Zurück">${icon('back')}</a>
          <h2 class="bar-title">Verlauf</h2>
          <span class="icon-btn ghost"></span>
        </header>
        ${days.map(
          (d) => html`
            <section class="day">
              <h3 class="day-head">${dayLabel(d.day)}</h3>
              <ul class="list card">${d.items.map(line)}</ul>
            </section>`,
        )}
      </div>`;
  },
};
