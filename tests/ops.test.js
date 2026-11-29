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
