// Group screen with three tabs: Ausgaben, Salden, Statistik.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar, catTile, owed, memberName, dayLabel, GROUP_COLORS } from '../ui/bits.js';
import { formatMoney } from '../core/money.js';
import { balances, ownEffect, transfers as groupTransfers, live, stats } from '../core/balances.js';
import { CATEGORIES } from '../core/categories.js';
import { store } from '../store.js';
import { navigate } from '../router.js';
import { toast } from '../ui/toast.js';
import { swipeRows } from '../ui/swipe.js';
import { countUp } from '../ui/motion.js';

const TABS = [
  ['', 'Ausgaben'],
  ['salden', 'Salden'],
  ['statistik', 'Statistik'],
];

let statsMine = false;

export const notFound = html`
  <div class="screen">
    <header class="bar"><a class="icon-btn" href="/" data-back="/">${icon('back')}</a></header>
    <div class="empty"><div class="empty-emoji">🔍</div><p>Gruppe nicht gefunden</p></div>
  </div>`;

/* ---------- header ---------- */

function header(g, me) {
  const color = GROUP_COLORS[g.color] ?? GROUP_COLORS.slate;
  const active = g.members.filter((m) => !m.archived);
  return html`
    <header class="g-head ${g.photo ? 'has-photo' : ''}" style="--g:${color[0]};--g-dark:${color[1]}">
      <div class="g-cover" aria-hidden="true">${g.photo ? html`<img src="${g.photo}" alt="">` : html`<span class="g-emoji">${g.emoji}</span>`}</div>
      <div class="g-title">
        <h1>${g.name}</h1>
        <a class="g-people" href="/g/${g.id}/einstellungen">
          <span class="av-stack">${active.slice(0, 4).map((m) => avatar(m, 'xs'))}</span>
          ${active.length === 1 ? '1 Person' : `${active.length} Personen`}
        </a>
      </div>
    </header>
    <nav class="g-bar ${g.photo ? 'on-photo' : ''}">
      <div class="g-bar-bg" aria-hidden="true">
        <div class="g-head g-head-ghost ${g.photo ? 'has-photo' : ''}" style="--g:${color[0]};--g-dark:${color[1]}">
          <div class="g-cover">${g.photo ? html`<img src="${g.photo}" alt="">` : html`<span class="g-emoji">${g.emoji}</span>`}</div>
        </div>
      </div>
      <a class="icon-btn glass" href="/" data-back="/" aria-label="Zurück">${icon('back')}</a>
      <span class="compact-title" aria-hidden="true">${g.name}</span>
      <a class="icon-btn glass" href="/g/${g.id}/verlauf" aria-label="Verlauf">${icon('clock')}</a>
      <a class="icon-btn glass" href="/g/${g.id}/einstellungen" aria-label="Einstellungen">${icon('more')}</a>
    </nav>
    ${me ? summary(g, me) : ''}`;
}

function summary(g, me) {
  const bal = balances(g);
  const b = bal[me] ?? 0;
  const mine = groupTransfers(g).filter((t) => t.from === me || t.to === me);
  const shown = mine.slice(0, 3);
  const label = b > 0 ? 'Du bekommst' : b < 0 ? 'Du schuldest' : 'Du bist ausgeglichen';
  return html`
    <div class="g-summary">
      <div>
        <div class="sub">${label}</div>
        ${b !== 0
          ? html`<div class="g-summary-amt ${b > 0 ? 'pos' : 'neg'}" data-count="${Math.abs(b)}" data-cur="${g.currency}" data-key="g-${g.id}">${formatMoney(Math.abs(b), g.currency)}</div>`
          : ''}
      </div>
      ${shown.length
        ? html`<div class="g-settle">
            ${shown.map((t) => {
              const other = store.member(g, t.from === me ? t.to : t.from);
              return html`<a href="/g/${g.id}/zahlung?von=${t.from}&an=${t.to}&betrag=${t.amount}">
                ${avatar(other, 'sm')}
                <span class="grow">${t.from === me ? `an ${other.name}` : `von ${other.name}`}</span>
                <span class="amt-plain">${formatMoney(t.amount, g.currency)}</span>
                ${icon('chevron', 'row-chevron')}
              </a>`;
            })}
            ${mine.length > shown.length ? html`<a class="more" href="/g/${g.id}/salden" data-replace data-dir="tab">Alle anzeigen</a>` : ''}
          </div>`
        : ''}
    </div>`;
}

function tabs(g, tab) {
  return html`
    <div class="tabs-wrap">
      <div class="segmented" role="tablist" style="--i:${TABS.findIndex(([t]) => t === tab)}">
        <span class="segmented-thumb"></span>
        ${TABS.map(([t, label]) => html`<a role="tab" aria-selected="${t === tab}" href="/g/${g.id}${t ? `/${t}` : ''}" data-replace data-dir="tab">${label}</a>`)}
      </div>
    </div>`;
}

/* ---------- Ausgaben ---------- */

function expenseRow(g, e, me) {
  const payer = memberName(g, e.paidBy, me);
  let title;
  let sub;
  if (e.type === 'payment') {
    const to = Object.keys(e.shares)[0];
    title = html`${payer} ${icon('arrow', 'inline')} ${memberName(g, to, me)}`;
    sub = 'Zahlung';
  } else {
    title = e.title;
    const paid = formatMoney(e.amount, e.currency);
    sub = e.paidBy === me ? `Du zahltest ${paid}` : `${payer} zahlte ${paid}`;
  }
  // A row speaks one currency: the expense's own. Totals and balances are in the group currency.
  const fx = me ? ownEffect(e, me) : { involved: false, net: 0 };
  let right;
  const to = e.type === 'payment' ? Object.keys(e.shares)[0] : null;
  if (e.type === 'payment' && (e.paidBy === me || to === me))
    right = html`<span class="eff-label">${e.paidBy === me ? 'gezahlt' : 'erhalten'}</span><span class="amt">${formatMoney(e.amount, e.currency)}</span>`;
  else if (!fx.involved) right = html`<span class="sub">nicht beteiligt</span>`;
  else right = owed(fx.net, e.currency);

  return html`
    <li class="swipe" data-id="${e.id}">
      <button class="swipe-action" aria-label="Löschen">${icon('trash')}</button>
      <a class="swipe-content row ${fx.involved ? '' : 'dim'}" href="/g/${g.id}/a/${e.id}">
        ${catTile(e.type === 'payment' ? null : e.category)}
        <span class="row-main">
          <span class="row-title">${title}</span>
          <span class="sub">${sub}</span>
        </span>
        <span class="row-end">${right}</span>
      </a>
    </li>`;
}

function expensesTab(g, me) {
  const list = live(g).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  if (!list.length) {
    return html`<div class="empty"><div class="empty-emoji">🧾</div><p>Noch keine Ausgaben</p></div>`;
  }
  const days = [];
  for (const e of list) {
    if (days.at(-1)?.date !== e.date) days.push({ date: e.date, items: [] });
    days.at(-1).items.push(e);
  }
  return html`${days.map(
    (d) => html`
      <section class="day">
        <h3 class="day-head">${dayLabel(d.date)}</h3>
        <ul class="list card">${d.items.map((e) => expenseRow(g, e, me))}</ul>
      </section>`,
  )}`;
}

/* ---------- Salden ---------- */

function balancesTab(g, me) {
  const bal = balances(g);
  const transfers = groupTransfers(g).sort((a, b) => (b.from === me || b.to === me) - (a.from === me || a.to === me));
  const people = g.members.filter((m) => !m.archived || bal[m.id] !== 0);
  const max = Math.max(1, ...Object.values(bal).map(Math.abs));
  const name = (id) => memberName(g, id, me);

  return html`
    ${transfers.length
      ? html`
        <h3 class="section-head">Ausgleichen</h3>
        <ul class="list card">
          ${transfers.map(
            (t) => html`
              <li>
                <a class="row transfer ${t.from === me || t.to === me ? 'mine' : ''}" href="/g/${g.id}/zahlung?von=${t.from}&an=${t.to}&betrag=${t.amount}">
                  <span class="av-stack">${avatar(store.member(g, t.from), 'sm')}${avatar(store.member(g, t.to), 'sm')}</span>
                  <span class="row-main">
                    <span class="row-title">${name(t.from)} ${icon('arrow', 'inline muted')} ${name(t.to)}</span>
                  </span>
                  <span class="row-end strong">${formatMoney(t.amount, g.currency)}</span>
                  ${icon('chevron', 'row-chevron')}
                </a>
              </li>`,
          )}
        </ul>`
      : html`<div class="empty small"><div class="empty-emoji">🎉</div><p>Alles ausgeglichen</p></div>`}

    <h3 class="section-head">Salden</h3>
    <ul class="list card bars">
      ${people.map((m) => {
        const v = bal[m.id];
        const w = (Math.abs(v) / max) * 50;
        return html`
          <li class="bar-row">
            ${avatar(m, 'sm')}
            <span class="bar-name">${m.id === me ? 'Du' : m.name}</span>
            <span class="bar-track">
              <span class="bar-fill ${v >= 0 ? 'pos' : 'neg'}" style="--w:${w}%"></span>
            </span>
            <span class="row-end bar-amt">${owed(v, g.currency, m.id === me)}</span>
          </li>`;
      })}
    </ul>`;
}

/* ---------- Statistik ---------- */

function statsTab(g, me) {
  const mine = statsMine && me;
  const s = stats(g, mine ? me : null);
  const cur = g.currency;
  const cats = CATEGORIES.map((c) => [c, s.byCategory[c.id] ?? 0]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...cats.map(([, v]) => v));
  const days = Object.entries(s.byDay).sort(([a], [b]) => a.localeCompare(b));
  const maxDay = Math.max(1, ...days.map(([, v]) => v));
  const people = g.members.filter((m) => s.paid[m.id] || s.consumed[m.id]);
  const maxP = Math.max(1, ...people.flatMap((m) => [s.paid[m.id] ?? 0, s.consumed[m.id] ?? 0]));
  const count = live(g).filter((e) => e.type === 'expense' && (!mine || e.shares[me])).length;

  return html`
    ${me
      ? html`<div class="segmented small stats-toggle" style="--i:${mine ? 1 : 0}">
          <span class="segmented-thumb" style="view-transition-name:seg-thumb-2"></span>
          <button aria-selected="${!mine}" data-mine="0">Gruppe</button>
          <button aria-selected="${!!mine}" data-mine="1">Ich</button>
        </div>`
      : ''}
    <div class="stat-total">
      <div class="sub">${mine ? 'Dein Anteil' : 'Gesamtausgaben'}</div>
      <div class="stat-total-amt">${formatMoney(s.total, cur)}</div>
      <div class="sub">${count} Ausgaben</div>
    </div>

    ${cats.length
      ? html`
        <h3 class="section-head">Kategorien</h3>
        <ul class="list card">
          ${cats.map(
            ([c, v]) => html`
              <li class="cat-row">
                ${catTile(c.id, 'sm')}
                <span class="cat-row-main">
                  <span class="cat-row-top"><span>${c.name}</span><span class="strong">${formatMoney(v, cur)}</span></span>
                  <span class="meter"><span class="meter-fill cat-${c.id}-fill" style="--w:${(v / maxCat) * 100}%"></span></span>
                </span>
                <span class="sub pct">${Math.round((v / s.total) * 100)}&nbsp;%</span>
              </li>`,
          )}
        </ul>`
      : ''}

    ${days.length > 1
      ? html`
        <h3 class="section-head">Pro Tag</h3>
        <div class="card cols">
          ${days.map(([d, v]) => {
            const dt = new Date(`${d}T12:00:00`);
            return html`
              <div class="col" title="${formatMoney(v, cur)}">
                <span class="col-val">${Math.round(v / 100)}</span>
                <span class="col-bar" style="--h:${(v / maxDay) * 100}%"></span>
                <span class="col-label">${dt.getDate()}.${dt.getMonth() + 1}.</span>
              </div>`;
          })}
        </div>`
      : ''}

    ${!mine && people.length
      ? html`
        <h3 class="section-head">Bezahlt und Anteil</h3>
        <ul class="list card">
          ${people.map(
            (m) => html`
              <li class="pp-row">
                ${avatar(m, 'sm')}
                <span class="pp-main">
                  <span class="pp-name">${m.id === me ? 'Du' : m.name}</span>
                  <span class="pp-bars">
                    <span class="meter thin"><span class="meter-fill accent" style="--w:${((s.paid[m.id] ?? 0) / maxP) * 100}%"></span></span>
                    <span class="meter thin"><span class="meter-fill muted" style="--w:${((s.consumed[m.id] ?? 0) / maxP) * 100}%"></span></span>
                  </span>
                </span>
                <span class="pp-vals">
                  <span>${formatMoney(s.paid[m.id] ?? 0, cur)}</span>
                  <span class="sub">${formatMoney(s.consumed[m.id] ?? 0, cur)}</span>
                </span>
              </li>`,
          )}
        </ul>
        <div class="legend"><span><i class="dot accent"></i>bezahlt</span><span><i class="dot muted"></i>Anteil</span></div>`
      : ''}`;
}

/* ---------- view ---------- */

function tabBody(g, me, tab) {
  return tab === 'salden' ? balancesTab(g, me) : tab === 'statistik' ? statsTab(g, me) : expensesTab(g, me);
}

export function groupView(tab) {
  return {
    live: true,
    theme: ({ params }) => {
      const g = store.group(params.id);
      return g ? (GROUP_COLORS[g.color] ?? GROUP_COLORS.slate)[matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0] : null;
    },
    render({ params }) {
      const g = store.group(params.id);
      if (!g) return notFound;
      const me = store.me(g.id);
      const body = tabBody(g, me, tab);
      return html`
        <div class="screen group tab-${tab || 'ausgaben'}">
          ${header(g, me)}
          ${tabs(g, tab)}
          <div class="tab-body">${body}</div>
          <a class="fab" href="/g/${g.id}/neu">${icon('plus')}<span>Ausgabe</span></a>
        </div>`;
    },
    mount(root, { params }) {
      const g = store.group(params.id);
      if (!g) return;
      countUp(root);
      const screen = root.querySelector('.screen');
      const tabsWrap = root.querySelector('.tabs-wrap');
      const seg = tabsWrap.querySelector('.segmented');
      const bodyEl = root.querySelector('.tab-body');

      // Briefly highlight a just-saved row.
      const flash = sessionStorage.getItem('sf-flash');
      if (flash) {
        sessionStorage.removeItem('sf-flash');
        root.querySelector(`.swipe[data-id="${flash}"]`)?.classList.add('flash');
      }

      // Everything scrolls normally. --t fades the large title out before it reaches the bar; --q turns the
      // bar solid only once the header is completely under it.
      const bar = root.querySelector('.g-bar');
      const head = root.querySelector('.g-head');
      const title = root.querySelector('.g-title');
      const clamp = (v) => Math.min(1, Math.max(0, v));
      let frame = 0;
      const onScroll = () => {
        if (document.body.style.position === 'fixed') return; // page frozen behind a sheet
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const barH = bar.offsetHeight;
          const t = clamp((scrollY - (title.offsetTop - barH - 36)) / 36);
          // The bar keeps the top of the header image as its background; it greys out as the header goes (--d),
          // the name appears once the header is completely under the bar (--q).
          const range = head.offsetHeight - barH;
          const d = clamp(scrollY / range);
          const q = scrollY >= range - 1 ? 1 : 0;
          root.style.setProperty('--head-h', `${head.offsetHeight}px`);
          root.style.setProperty('--d', d.toFixed(3));
          root.style.setProperty('--t', t.toFixed(3));
          root.style.setProperty('--q', q);
          bar.classList.toggle('scrolled', q === 1);
        });
      };
      onScroll();
      addEventListener('scroll', onScroll, { passive: true });

      const wireBody = () => {
        swipeRows(bodyEl, (id, row) => {
          row.classList.add('removing');
          setTimeout(() => {
            store.setDeleted(g.id, id, true);
            toast('Gelöscht', { action: 'Rückgängig', onAction: () => store.setDeleted(g.id, id, false) });
          }, 220);
        });
        bodyEl.querySelectorAll('[data-mine]').forEach((b) =>
          b.addEventListener('click', () => {
            statsMine = b.dataset.mine === '1';
            showTab(current);
          }),
        );
      };

      // Tabs switch in place: header, photo and scroll position stay; only the content below changes.
      let current = tab;
      const showTab = (t) => {
        const fresh = store.group(params.id);
        if (!fresh) return;
        const switching = t !== current;
        current = t;
        const i = TABS.findIndex(([x]) => x === t);
        seg.style.setProperty('--i', i);
        seg.querySelectorAll('[role=tab]').forEach((a, k) => a.setAttribute('aria-selected', String(k === i)));
        screen.className = `screen group tab-${t || 'ausgaben'}`;
        history.replaceState(history.state, '', `/g/${fresh.id}${t ? `/${t}` : ''}`);
        // If the list was scrolled, start the new tab right below the sticky tabs.
        const top = bodyEl.offsetTop - tabsWrap.offsetHeight - bar.offsetHeight; // sticky offsetTop moves, the body's doesn't
        if (switching && scrollY > top) scrollTo(0, top);
        bodyEl.innerHTML = tabBody(fresh, store.me(fresh.id), t);
        if (switching) {
          bodyEl.classList.remove('tab-in');
          void bodyEl.offsetWidth;
          bodyEl.classList.add('tab-in');
        }
        wireBody();
      };
      seg.querySelectorAll('[role=tab]').forEach((a, k) =>
        a.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (TABS[k][0] !== current) showTab(TABS[k][0]);
        }),
      );
      wireBody();
      return () => {
        removeEventListener('scroll', onScroll);
        cancelAnimationFrame(frame);
      };
    },
  };
}
