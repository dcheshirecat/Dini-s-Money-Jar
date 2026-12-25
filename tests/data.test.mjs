import assert from 'node:assert/strict';
import test from 'node:test';
import * as D from '../src/data.ts';

const legacy = {
  funCategories: [{ key: 'crafts', label: 'Crafts & Art', color: '#ff8a80' }, { key: 'mine', label: 'שלי', color: '#fff' }],
  regCategories: [{ key: 'grocery', label: 'Groceries', color: '#4ecdc4' }],
  months: {
    '2026-04': { funBudget: 600, funExpenses: [
      { id: '1', amount: 45.5, category: 'crafts', note: 'yarn', createdAt: '2026-04-20T09:00:00.000Z' },
      { id: '1', amount: 10, category: 'mine', note: '', createdAt: '2026-07-20T09:00:00.000Z' } ],
      savingsEnabled: true, savingsSetAside: 200, regBudgets: { grocery: 900 },
      income: [{ id: '2', amount: 5000, source: 'Salary', note: '', createdAt: '2026-05-01T09:00:00.000Z' }],
      regExpenses: [{ id: '3', amount: 300, category: 'grocery', note: '', createdAt: '2026-05-02T09:00:00.000Z' }] },
    '2026-05': { funBudget: 500, funExpenses: [], savingsEnabled: false, savingsSetAside: 99, income: [], regExpenses: [], regBudgets: {} },
  },
};

test('monthly-format data keeps every total', () => {
  const d = D.readData(JSON.stringify(legacy), '2026-12-25');
  const s = D.summarize(d, '2026-04');
  assert.deepEqual([s.fun, s.reg, s.income, s.save, s.funBudget, s.funLeft, s.balance], [55.5, 300, 5000, 200, 600, 544.5, 4444.5]);
  assert.equal(D.planOf(d, '2026-04').regBudgets.grocery, 900);
  assert.equal(D.goalSaved(d, D.LEGACY_GOAL_ID), 200);
  assert.equal(D.summarize(d, '2026-05').save, 0);
  assert.equal(new Set(d.entries.map(e => e.id)).size, 5);
  assert.equal(d.funCategories[1].label, 'שלי');
});
test('first-ever format and fun-only format load', () => {
  const a = D.readData(JSON.stringify({ monthKey: '2026-01', budget: 300, expenses: [{ id: 'x', amount: 20, category: 'fun', note: '', createdAt: '2026-01-20T10:00:00Z' }] }), '2026-02-20');
  assert.equal(D.summarize(a, '2026-01').funLeft, 280);
  const b = D.readData(JSON.stringify({ categories: legacy.funCategories, months: { '2026-01': { budget: 100, expenses: [] } } }), '2026-02-20');
  assert.equal(D.planOf(b, '2026-01').funBudget, 100);
});
test('junk is refused, never treated as an empty app', () => {
  for (const bad of ['', '{', '[]', '"x"', '{}', '{"version":2}', '{"hello":1}']) assert.throws(() => D.readData(bad, '2026-01-20'), undefined, bad);
});
test('backup round-trips', () => {
  const d = D.readData(JSON.stringify(legacy), '2026-12-25');
  assert.deepEqual(D.readData(D.makeBackup(d, 'now'), '2026-12-25'), d);
});
test('budget months run 15th to 14th', () => {
  assert.equal(D.periodOf('2026-01-14'), '2025-12');
  assert.equal(D.periodOf('2026-01-15'), '2026-01');
  assert.equal(D.periodEnd('2025-12'), '2026-01-14');
  assert.equal(D.periodDays('2026-02').length, 28);
  assert.equal(D.shiftPeriod('2026-01', -1), '2025-12');
});
test('amounts', () => {
  assert.deepEqual(['12,50', '12.5', '1,250', '1,250.75', '₪ 40', '', 'abc', '-5', '1.2.3'].map(D.parseAmount), [12.5, 12.5, 1250, 1250.75, 40, null, null, null, null]);
  assert.equal(D.fmt(-1234.5), '−₪1,234.50');
  assert.equal(D.fmt(-0.001), '₪0');
});
const rent = { id: 'r', kind: 'reg', amount: 3000, category: 'housing', note: '', day: 1, active: true, startPeriod: '2026-10' };
test('recurring posts once per month, catches up, and respects deletes', () => {
  let d = { ...D.emptyData(), recurring: [rent] };
  assert.equal(D.postDue(d, '2026-10-31'), d);
  d = D.postDue(d, '2026-12-25'); // Nov 1 and Dec 1; Jan 1 still to come
  assert.deepEqual(d.entries.map(e => [e.date, e.period]), [['2026-12-01', '2026-11'], ['2026-11-01', '2026-10']]);
  assert.equal(D.postDue(d, '2026-12-25'), d);
  assert.deepEqual(D.upcoming(d, '2026-12', '2026-12-25').map(u => u.date), ['2027-01-01']);
  d = D.postDue({ ...d, entries: [] }, '2026-12-25');
  assert.equal(d.entries.length, 0);
  d = D.skipRecurring(d, rent, '2026-12');
  assert.equal(D.postDue(d, '2027-01-05').entries.length, 0);
});
test('day 31 lands on the last day of short months', () => {
  assert.equal(D.occurrence('2027-02', 31), '2027-02-28');
  assert.equal(D.firstPeriod(20, '2026-12-25'), '2027-01');
  assert.equal(D.firstPeriod(1, '2026-12-25'), '2026-12');
});
test('deleting a category moves its entries', () => {
  const d = { ...D.emptyData(), recurring: [rent], entries: [{ id: 'a', kind: 'reg', amount: 5, category: 'housing', note: '', date: '2026-12-20', period: '2026-12' }] };
  const n = D.removeCategory(d, 'reg', 'housing');
  assert.equal(n.entries[0].category, 'other-r');
  assert.equal(n.recurring[0].category, 'other-r');
  assert.equal(D.summarize(n, '2026-12').reg, 5);
});
test('csv quotes notes and disarms formulas', () => {
  const d = { ...D.emptyData(), entries: [{ id: 'a', kind: 'fun', amount: 5, category: 'crafts', note: '=1+1, "hi"', date: '2026-12-20', period: '2026-12' }] };
  assert.match(D.makeCsv(d), /"'=1\+1, ""hi""",-5\.00/);
});
