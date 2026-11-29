// Demo groups for the test server (Tailnet/localhost only; the profile hides the button elsewhere).
import { store } from './store.js';

export const isTestHost = () => /\.ts\.net$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);

const eq = (ids) => ({ mode: 'equal', values: Object.fromEntries(ids.map((id) => [id, 1])) });

function group(def) {
  const g = store.createGroup({ name: def.name, emoji: def.emoji, color: def.color, photo: null, currency: def.currency, others: def.others });
  const [me, ...rest] = g.members.map((m) => m.id);
  const id = { me, ...Object.fromEntries(def.others.map((n, i) => [n, rest[i]])) };
  for (const [date, title, category, amount, payer, who, extra = {}] of def.expenses) {
    const ids = (who ?? Object.keys(id)).map((k) => id[k]);
    store.saveExpense(g.id, {
      title, category, amount: Math.round(amount * 100), currency: extra.currency ?? def.currency, rate: extra.rate ?? 1,
      date, paidBy: id[payer], split: extra.split ? extra.split(id) : eq(ids), note: '', photo: null,
    });
  }
  for (const [date, from, to, amount] of def.payments ?? []) store.addPayment(g.id, { from: id[from], to: id[to], amount: Math.round(amount * 100), date });
}

export function seedDemo() {
  const notMe = ['Chavez', 'Luis W.', 'Annick S.'];
  group({
    name: 'Gundi Gustavs', emoji: '🦙', color: 'terracotta', currency: 'PEN', others: notMe,
    expenses: [
      ['2026-11-21', 'Uber Flughafen', 'transport', 61.06, 'me'],
      ['2026-11-21', 'Geheimer Garten', 'stay', 131, 'Luis W.'],
      ['2026-11-22', 'Supermarkt + Taco', 'groceries', 77, 'Chavez'],
      ['2026-11-22', 'Bier & Wasser', 'drinks', 18.87, 'me'],
      ['2026-11-22', 'Bargeld', 'cash', 425, 'Luis W.'],
      ['2026-11-23', 'Pita', 'food', 25, 'Luis W.', null, { split: (id) => ({ mode: 'exact', values: { [id.me]: 15, [id['Luis W.']]: 10 } }) }],
      ['2026-11-23', 'Essen Markt Lima', 'groceries', 50, 'Chavez', ['me', 'Chavez', 'Luis W.']],
      ['2026-11-23', 'Hostel Barranco Viajero', 'stay', 114, 'Chavez', ['me', 'Chavez', 'Luis W.']],
      ['2026-11-23', 'Uber Hostel', 'transport', 10.9, 'me', ['me', 'Chavez', 'Luis W.']],
      ['2026-11-25', 'Hostel Ica', 'stay', 240, 'Annick S.', null, { split: (id) => ({ mode: 'percent', values: { [id.me]: 20, [id.Chavez]: 20, [id['Luis W.']]: 30, [id['Annick S.']]: 30 } }) }],
      ['2026-11-26', 'Buggy Ride', 'fun', 100, 'Chavez'],
      ['2026-11-26', 'Sandboarding', 'fun', 40, 'me', null, { currency: 'USD', rate: 3.755 }],
      ['2026-11-26', 'Essen Huacachina', 'food', 64, 'Annick S.', ['Chavez', 'Luis W.', 'Annick S.']],
      ['2026-11-27', 'Gundi cambio Indrive', 'transport', 50, 'Chavez'],
      ['2026-11-27', 'Einkauf', 'groceries', 38.5, 'Annick S.', ['Luis W.', 'Annick S.']],
      ['2026-11-27', 'Indrive Ica', 'transport', 10, 'Luis W.'],
      ['2026-11-27', 'Restaurant La Muna', 'food', 100, 'Chavez'],
      ['2026-11-27', 'La Muna Annick & Luis', 'food', 32, 'Annick S.', ['Luis W.', 'Annick S.']],
      ['2026-11-27', 'Indrive zurück', 'transport', 10, 'Chavez'],
      ['2026-11-28', 'Indrive Busstation', 'transport', 7.6, 'Luis W.'],
      ['2026-11-28', 'Indrive Busterminal', 'transport', 10, 'Luis W.'],
      ['2026-11-29', 'Frühstück', 'food', 48, 'me'],
    ],
    payments: [['2026-11-24', 'me', 'Luis W.', 100]],
  });
  group({
    name: 'Kroatien', emoji: '⛵️', color: 'ocean', currency: 'EUR', others: ['Moritz B.', 'Eric', 'Damian'],
    expenses: [
      ['2026-08-02', 'Apartment Split', 'stay', 640, 'me'],
      ['2026-08-02', 'Fähre Hvar', 'transport', 96, 'Eric'],
      ['2026-08-03', 'Konoba Dinner', 'food', 148.4, 'Moritz B.'],
      ['2026-08-04', 'Bootstour', 'fun', 220, 'Damian'],
      ['2026-08-05', 'Tanken', 'transport', 72.3, 'me'],
      ['2026-08-06', 'Lidl', 'groceries', 94.8, 'me'],
      ['2026-08-07', 'Cocktails', 'drinks', 57, 'Eric'],
    ],
    payments: [['2026-08-12', 'Damian', 'me', 78.4], ['2026-08-14', 'Moritz B.', 'me', 180]],
  });
}
