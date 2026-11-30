import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, applyAll, newGroup, OpError } from '../public/js/core/ops.js';
import { balances } from '../public/js/core/balances.js';

const at = '2026-11-29T10:00:00.000Z';
const base = () =>
  newGroup({ id: 'grp000001', name: ' Trip ', emoji: '🦙', color: 'ocean', currency: 'PEN', at, members: [{ id: 'aaaaaa', name: 'A' }, { id: 'bbbbbb', name: 'B' }] });
const exp = (id, extra = {}) => ({
  id: `op${id}xxxx`, at, type: 'expense.save',
  input: { id: `ex${id}xxxx`, title: 'Taxi', category: 'transport', amount: 1000, currency: 'PEN', rate: 1, date: '2026-11-28', paidBy: 'aaaaaa', split: { mode: 'equal', values: { aaaaaa: 1, bbbbbb: 1 } }, ...extra },
});

test('expense ops build the same expense as before and log it', () => {
  const g = base();
  assert.equal(g.name, 'Trip');
  apply(g, exp(1), 'aaaaaa');
  assert.deepEqual(balances(g), { aaaaaa: 500, bbbbbb: -500 });
  assert.equal(g.log[0].action, 'add');
  apply(g, exp(2, { id: 'ex1xxxx', amount: 2000 }), 'bbbbbb');
  assert.equal(g.expenses.length, 1);
  assert.equal(g.log[1].action, 'edit');
  assert.equal(g.expenses[0].createdBy, 'aaaaaa');
});

test('invalid ops are rejected without changing the group', () => {
  const g = base();
  assert.throws(() => apply(g, exp(3, { paidBy: 'zzzzzz' }), 'aaaaaa'), OpError);
  assert.throws(() => apply(g, exp(4, { amount: -5 }), 'aaaaaa'), OpError);
  assert.throws(() => apply(g, exp(5, { split: { mode: 'exact', values: { aaaaaa: 1 } } }), 'aaaaaa'), OpError);
  assert.throws(() => apply(g, { id: 'op6xxxx', at, type: 'group.update', patch: { photo: 'javascript:x' } }, 'aaaaaa'), OpError);
  assert.equal(g.expenses.length, 0);
  const after = applyAll(g, [exp(7, { paidBy: 'nope00' }), exp(8)], 'aaaaaa');
  assert.equal(after.expenses.length, 1);
  assert.equal(g.expenses.length, 0);
});

test('currency is locked once there are expenses', () => {
  const g = base();
  apply(g, { id: 'op9xxxx', at, type: 'group.update', patch: { currency: 'EUR' } }, 'aaaaaa');
  assert.equal(g.currency, 'EUR');
  apply(g, exp(10, { currency: 'EUR' }), 'aaaaaa');
  assert.throws(() => apply(g, { id: 'op11xxxx', at, type: 'group.update', patch: { currency: 'USD' } }, 'aaaaaa'), OpError);
});

test('group currency change converts every entry at its own rate, originals kept', async () => {
  const { newGroup, apply } = await import('../public/js/core/ops.js');
  const { balances } = await import('../public/js/core/balances.js');
  const g = newGroup({ id: 'grp001', name: 'T', emoji: '🙂', color: 'ocean', currency: 'PEN', members: [{ id: 'aaaaaa', name: 'A' }, { id: 'bbbbbb', name: 'B' }], at: 'x' });
  const eq = { mode: 'equal', values: { aaaaaa: 1, bbbbbb: 1 } };
  apply(g, { id: 'op0001', at: 'x', type: 'expense.save', input: { id: 'exp001', title: 'Taxi', category: 'transport', amount: 10000, currency: 'PEN', rate: 1, date: '2026-11-20', paidBy: 'aaaaaa', split: eq } }, 'aaaaaa');
  apply(g, { id: 'op0002', at: 'x', type: 'expense.save', input: { id: 'exp002', title: 'Board', category: 'fun', amount: 4000, currency: 'EUR', rate: 4, date: '2026-11-21', paidBy: 'bbbbbb', split: eq } }, 'aaaaaa');
  apply(g, { id: 'op0003', at: 'x', type: 'payment.add', input: { id: 'pay001', from: 'bbbbbb', to: 'aaaaaa', amount: 2000, date: '2026-11-22' } }, 'aaaaaa');
  assert.throws(() => apply(g, { id: 'op0004', at: 'x', type: 'group.update', patch: { currency: 'EUR', rates: { exp001: 0.25 } } }, 'aaaaaa'));
  assert.equal(g.currency, 'PEN');
  apply(g, { id: 'op0005', at: 'x', type: 'group.update', patch: { currency: 'EUR', rates: { exp001: 0.25, pay001: 0.25 } } }, 'aaaaaa');
  assert.equal(g.currency, 'EUR');
  const [taxi, board, pay] = g.expenses;
  assert.deepEqual([taxi.amount, taxi.currency, taxi.base], [10000, 'PEN', 2500]);
  assert.deepEqual([board.amount, board.currency, board.rate, board.base], [4000, 'EUR', 1, 4000]);
  assert.deepEqual([pay.amount, pay.currency, pay.base, pay.shares.aaaaaa], [2000, 'PEN', 500, 500]);
  const b = balances(g);
  assert.equal(b.aaaaaa + b.bbbbbb, 0);
  assert.equal(b.aaaaaa, 2500 - 1250 - 2000 - 500); // paid taxi, own share, own board share, received payment
});

test('payment in another currency counts at its rate', () => {
  const g = newGroup({ id: 'grouppayfx01', name: 'T', emoji: 'x', color: 'ocean', currency: 'PEN', members: [{ id: 'memberaaaaaa', name: 'A' }, { id: 'memberbbbbbb', name: 'B' }], at: 't' });
  apply(g, { id: 'oppayfx00001', at: 't', type: 'payment.add', input: { id: 'payfx0000001', from: 'memberaaaaaa', to: 'memberbbbbbb', amount: 1000, date: '2026-11-30', currency: 'EUR', rate: 4 } }, 'memberaaaaaa');
  const p = g.expenses[0];
  assert.equal(p.currency, 'EUR');
  assert.equal(p.amount, 1000);
  assert.equal(balances(g).memberaaaaaa, 4000);
  assert.throws(() => apply(g, { id: 'oppayfx00002', at: 't', type: 'payment.add', input: { id: 'payfx0000002', from: 'memberaaaaaa', to: 'memberbbbbbb', amount: 1000, date: '2026-11-30', currency: 'EUR' } }, 'memberaaaaaa'));
});
