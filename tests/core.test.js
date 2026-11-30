import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocate, checkSplit, splitShares } from '../public/js/core/split.js';
import { balances, settle } from '../public/js/core/balances.js';
import { parseAmount } from '../public/js/core/money.js';
import { buildExpense, buildPayment } from '../public/js/core/expense.js';
import { suggestCategory } from '../public/js/core/categories.js';

test('allocate sums exactly and is stable', () => {
  const r = allocate(1000, [['a', 1], ['b', 1], ['c', 1]], 'x');
  assert.equal(Object.values(r).reduce((s, v) => s + v, 0), 1000);
  assert.deepEqual(r, allocate(1000, [['a', 1], ['b', 1], ['c', 1]], 'x'));
  assert.equal(Math.max(...Object.values(r)) - Math.min(...Object.values(r)), 1);
});

test('checkSplit', () => {
  assert.deepEqual(checkSplit(1000, { mode: 'exact', values: { a: 400, b: 500 } }), { ok: false, left: 100 });
  assert.equal(checkSplit(1000, { mode: 'percent', values: { a: 33.33, b: 66.67 } }).ok, true);
  assert.equal(checkSplit(1000, { mode: 'equal', values: { a: 0 } }).ok, false);
});

test('shares by weight', () => {
  assert.deepEqual(splitShares(900, { mode: 'shares', values: { a: 2, b: 1 } }), { a: 600, b: 300 });
});

test('foreign currency rescales shares to base', () => {
  const e = buildExpense({ title: 'x', category: 'fun', amount: 8000, currency: 'USD', rate: 3.755, date: '2026-01-01', paidBy: 'a', split: { mode: 'equal', values: { a: 1, b: 1, c: 1 } } }, 'PEN');
  assert.equal(e.base, 30040);
  assert.equal(Object.values(e.shares).reduce((s, v) => s + v, 0), 30040);
});

test('balances sum to zero and settle clears them', () => {
  const g = { members: ['a', 'b', 'c'].map((id) => ({ id })), expenses: [] };
  const split = { mode: 'equal', values: { a: 1, b: 1, c: 1 } };
  g.expenses.push(buildExpense({ title: 'x', category: 'food', amount: 1001, currency: 'EUR', rate: 1, date: 'd', paidBy: 'a', split }, 'EUR'));
  g.expenses.push(buildExpense({ title: 'y', category: 'food', amount: 300, currency: 'EUR', rate: 1, date: 'd', paidBy: 'b', split }, 'EUR'));
  const b = balances(g);
  assert.equal(Object.values(b).reduce((s, v) => s + v, 0), 0);
  for (const t of settle(b)) g.expenses.push(buildPayment({ ...t, currency: 'EUR', date: 'd' }));
  assert.ok(Object.values(balances(g)).every((v) => v === 0));
});

test('parseAmount', () => {
  assert.equal(parseAmount('12,5'), 1250);
  assert.equal(parseAmount('1.234,56'), 123456);
  assert.equal(parseAmount('12.50'), 1250);
  assert.equal(parseAmount('abc'), null);
});

test('suggestCategory', () => {
  assert.equal(suggestCategory('Indrive zum Restaurant'), 'transport');
  assert.equal(suggestCategory('Supermarkt + Taco Bell'), 'groceries');
  assert.equal(suggestCategory('Pizza'), 'food');
  assert.equal(suggestCategory('Geschenk'), null);
});

test('pairwise debts net per pair and agree with balances', async () => {
  const { pairwise } = await import('../public/js/core/balances.js');
  const g = { members: ['a', 'b', 'c'].map((id) => ({ id })), expenses: [] };
  const split = { mode: 'equal', values: { a: 1, b: 1, c: 1 } };
  g.expenses.push(buildExpense({ title: 'x', category: 'food', amount: 900, currency: 'EUR', rate: 1, date: 'd', paidBy: 'a', split }, 'EUR'));
  g.expenses.push(buildExpense({ title: 'y', category: 'food', amount: 600, currency: 'EUR', rate: 1, date: 'd', paidBy: 'b', split }, 'EUR'));
  const p = pairwise(g);
  assert.deepEqual(p.find((t) => t.from === 'c' && t.to === 'a'), { from: 'c', to: 'a', amount: 300 });
  assert.deepEqual(p.find((t) => t.from === 'b' && t.to === 'a'), { from: 'b', to: 'a', amount: 100 });
  const net = {};
  for (const t of p) { net[t.from] = (net[t.from] ?? 0) - t.amount; net[t.to] = (net[t.to] ?? 0) + t.amount; }
  const b = balances(g);
  for (const id of ['a', 'b', 'c']) assert.equal(net[id] ?? 0, b[id]);
});

test('inviteToken finds the token in links, messages and on its own', async () => {
  const { inviteToken } = await import('../public/js/core/invite.js');
  const t = 'abc123def456.Xy_9-abcdefghijkl';
  assert.equal(inviteToken(`https://splittable.example.workers.dev/einladung/${t}`), t);
  assert.equal(inviteToken(`Komm in unsere Gruppe: https://old.example.dev/einladung/${t} 🙂`), t);
  assert.equal(inviteToken(`  ${t}\n`), t);
  assert.equal(inviteToken('https://example.com/g/abc123'), null);
  assert.equal(inviteToken(''), null);
});
