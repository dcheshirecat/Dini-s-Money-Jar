// Pure data logic: no React, no storage. Everything here is covered by tests/data.test.mjs.

export type Kind = 'fun' | 'reg' | 'income' | 'save';
export type Category = { key: string; label: string; color: string; icon: string };
export type Entry = {
  id: string;
  kind: Kind;
  /** Always positive, except savings taken back out of a goal, which are negative. */
  amount: number;
  /** Category key for fun/reg, source name for income, goal id for save. */
  category: string;
  note: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** The budget month this entry counts towards, YYYY-MM. */
  period: string;
  recurringId?: string;
};
export type Goal = { id: string; name: string; target: number; color: string; icon: string; archived?: boolean };
export type Recurring = {
  id: string;
  kind: Kind;
  amount: number;
  category: string;
  note: string;
  day: number;
  active: boolean;
  startPeriod: string;
};
export type MonthPlan = {
  funBudget: number;
  regBudgets: Record<string, number>;
  /** Recurring items already added to (or skipped for) this month. */
  handled: string[];
};
export type AppData = {
  version: 2;
  funCategories: Category[];
  regCategories: Category[];
  goals: Goal[];
  recurring: Recurring[];
  entries: Entry[];
  months: Record<string, MonthPlan>;
};

/** Budget months run from the 15th to the 14th of the next month. */
export const PERIOD_START_DAY = 15;

export const DEFAULT_FUN_CATS: Category[] = [
  { key: 'crafts',  label: 'Crafts & Art',  color: '#ff8a80', icon: 'palette' },
  { key: 'fun',     label: 'Entertainment', color: '#ffd166', icon: 'ticket' },
  { key: 'dining',  label: 'Dining Out',    color: '#ff9f6e', icon: 'silverware-fork-knife' },
  { key: 'shop',    label: 'Shopping',      color: '#9d9dff', icon: 'shopping' },
  { key: 'other-f', label: 'Other',         color: '#c3acff', icon: 'star' },
];
export const DEFAULT_REG_CATS: Category[] = [
  { key: 'grocery',  label: 'Groceries',      color: '#6fdcd4', icon: 'basket' },
  { key: 'transit',  label: 'Transport',      color: '#8fd694', icon: 'bus' },
  { key: 'housing',  label: 'Housing / Rent', color: '#8fa6ff', icon: 'home' },
  { key: 'utils',    label: 'Utilities',      color: '#7cc4f8', icon: 'flash' },
  { key: 'medical',  label: 'Medical',        color: '#f7a1c0', icon: 'medical-bag' },
  { key: 'personal', label: 'Personal Care',  color: '#dba3e6', icon: 'heart' },
  { key: 'other-r',  label: 'Other',          color: '#b3c0c7', icon: 'dots-horizontal' },
];
export const INCOME_SOURCES: Category[] = [
  { key: 'Salary',     label: 'Salary',     color: '#9be3b4', icon: 'briefcase' },
  { key: 'Disability', label: 'Disability', color: '#9be3b4', icon: 'shield-check' },
  { key: 'Freelance',  label: 'Freelance',  color: '#9be3b4', icon: 'laptop' },
  { key: 'Gift',       label: 'Gift',       color: '#9be3b4', icon: 'gift' },
  { key: 'Transfer',   label: 'Transfer',   color: '#9be3b4', icon: 'swap-horizontal' },
  { key: 'Other',      label: 'Other',      color: '#9be3b4', icon: 'cash' },
];

// ── Dates and budget months ──────────────────────────────────────────────────
const pad = (n: number) => `${n}`.padStart(2, '0');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function toDateStr(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Noon avoids any daylight-saving edge. */
export function fromDateStr(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDays(s: string, n: number) {
  const d = fromDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}
export function periodOf(date: string) {
  const period = date.slice(0, 7);
  return Number(date.slice(8, 10)) < PERIOD_START_DAY ? shiftPeriod(period, -1) : period;
}
export function shiftPeriod(period: string, delta: number) {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function periodStart(period: string) { return `${period}-${pad(PERIOD_START_DAY)}`; }
export function periodEnd(period: string) { return addDays(periodStart(shiftPeriod(period, 1)), -1); }
export function periodDays(period: string) {
  const out: string[] = [];
  const end = periodEnd(period);
  for (let d = periodStart(period); d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function monthName(period: string, withYear = false) {
  const [y, m] = period.split('-').map(Number);
  return withYear ? `${MONTHS[m - 1]} ${y}` : MONTHS[m - 1];
}
export function shortDate(date: string) {
  const d = fromDateStr(date);
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
}
export function longDate(date: string, today?: string) {
  if (today && date === today) return 'Today';
  if (today && date === addDays(today, -1)) return 'Yesterday';
  if (today && date === addDays(today, 1)) return 'Tomorrow';
  const d = fromDateStr(date);
  return `${WEEKDAYS[d.getDay()].slice(0, 3)}, ${shortDate(date)}`;
}
export function periodRange(period: string) {
  return `${shortDate(periodStart(period))} – ${shortDate(periodEnd(period))}`;
}
export function ordinal(n: number) {
  const s = n % 100 > 10 && n % 100 < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

// ── Money ────────────────────────────────────────────────────────────────────
export function fmt(v: number, opts: { round?: boolean; plus?: boolean } = {}) {
  const abs = opts.round ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 100) / 100;
  const text = abs % 1 === 0 ? `${abs}` : abs.toFixed(2);
  const [whole, dec] = text.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = abs === 0 ? '' : v < 0 ? '−' : opts.plus ? '+' : '';
  return `${sign}₪${grouped}${dec ? `.${dec}` : ''}`;
}
/** Accepts "12.50", "12,50", "1,250" and "1,250.75". Returns null if it is not an amount. */
export function parseAmount(raw: string): number | null {
  let t = raw.replace(/[₪\s]/g, '');
  if (!t) return null;
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Math.round(Number(t) * 100) / 100;
}
const sum = (xs: Entry[]) => Math.round(xs.reduce((t, e) => t + e.amount, 0) * 100) / 100;

// ── Empty + migration ────────────────────────────────────────────────────────
export function emptyPlan(): MonthPlan { return { funBudget: 0, regBudgets: {}, handled: [] }; }
export function emptyData(): AppData {
  return {
    version: 2, funCategories: DEFAULT_FUN_CATS, regCategories: DEFAULT_REG_CATS,
    goals: [], recurring: [], entries: [], months: {},
  };
}
let idCounter = 0;
export function newId(prefix = 'e') { return `${prefix}-${Date.now().toString(36)}-${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`; }

const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v.filter(isObj) : []);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const money = (v: unknown) => { const n = typeof v === 'string' ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) ? n : 0; };
const KINDS: Kind[] = ['fun', 'reg', 'income', 'save'];

function cleanCats(raw: unknown, defaults: Category[], fallbackIcon: string): Category[] {
  const cats = arr(raw).filter(c => str(c.key) && str(c.label)).map(c => ({
    key: c.key, label: c.label, color: str(c.color, '#c3acff'),
    icon: str(c.icon) || (defaults.find(d => d.key === c.key)?.icon ?? fallbackIcon),
  }));
  return cats.length ? cats : defaults;
}
function cleanBudgets(raw: unknown) {
  const out: Record<string, number> = {};
  if (isObj(raw)) for (const [k, v] of Object.entries(raw)) if (money(v) > 0) out[k] = money(v);
  return out;
}
function legacyDate(iso: unknown, period: string) {
  const d = new Date(str(iso));
  return Number.isNaN(d.getTime()) ? periodStart(period) : toDateStr(d);
}

export const LEGACY_GOAL_ID = 'goal-savings-jar';

/**
 * Turns anything the app has ever saved into the current format:
 * the very first version (one budget), the monthly version, or a version-2 file.
 * Throws when the content is not Money Jar data at all.
 */
export function readData(raw: string, today: string): AppData {
  const p = JSON.parse(raw);
  if (!isObj(p)) throw new Error('Not Money Jar data');
  if (p.app === 'dinis-money-jar' && isObj(p.data)) return readV2(p.data);
  if (p.version === 2) return readV2(p);
  return readLegacy(p, today);
}

function readV2(p: Record<string, any>): AppData {
  if (!Array.isArray(p.entries) || !isObj(p.months)) throw new Error('Not Money Jar data');
  const months: Record<string, MonthPlan> = {};
  for (const [k, v] of Object.entries(p.months)) {
    if (!PERIOD_RE.test(k) || !isObj(v)) continue;
    months[k] = {
      funBudget: Math.max(0, money(v.funBudget)), regBudgets: cleanBudgets(v.regBudgets),
      handled: Array.isArray(v.handled) ? v.handled.filter((x: unknown) => typeof x === 'string') : [],
    };
  }
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const e of arr(p.entries)) {
    if (!KINDS.includes(e.kind) || !DATE_RE.test(str(e.date)) || money(e.amount) === 0) continue;
    const id = str(e.id) && !seen.has(e.id) ? e.id : newId();
    seen.add(id);
    entries.push({
      id, kind: e.kind, amount: money(e.amount), category: str(e.category), note: str(e.note), date: e.date,
      period: PERIOD_RE.test(str(e.period)) ? e.period : periodOf(e.date),
      ...(str(e.recurringId) ? { recurringId: e.recurringId } : {}),
    });
  }
  return {
    version: 2,
    funCategories: cleanCats(p.funCategories, DEFAULT_FUN_CATS, 'star'),
    regCategories: cleanCats(p.regCategories, DEFAULT_REG_CATS, 'tag'),
    goals: arr(p.goals).filter(g => str(g.id) && str(g.name)).map(g => ({
      id: g.id, name: g.name, target: Math.max(0, money(g.target)), color: str(g.color, '#ffd166'),
      icon: str(g.icon, 'star'), ...(g.archived ? { archived: true } : {}),
    })),
    recurring: arr(p.recurring).filter(r => str(r.id) && KINDS.includes(r.kind) && money(r.amount) > 0 && PERIOD_RE.test(str(r.startPeriod))).map(r => ({
      id: r.id, kind: r.kind, amount: money(r.amount), category: str(r.category), note: str(r.note),
      day: Math.min(31, Math.max(1, Math.round(money(r.day)) || 1)), active: r.active !== false, startPeriod: r.startPeriod,
    })),
    entries, months,
  };
}

function readLegacy(p: Record<string, any>, today: string): AppData {
  const current = periodOf(today);
  let rawMonths: Record<string, any>;
  if (isObj(p.months)) rawMonths = p.months;
  else if ('budget' in p || 'expenses' in p) rawMonths = { [str(p.monthKey, current)]: { budget: p.budget, expenses: p.expenses } };
  else if (p.funCategories || p.categories) rawMonths = {};
  else throw new Error('Not Money Jar data');

  const data = emptyData();
  data.funCategories = cleanCats(p.funCategories ?? p.categories, DEFAULT_FUN_CATS, 'star');
  data.regCategories = cleanCats(p.regCategories, DEFAULT_REG_CATS, 'tag');
  data.entries = [];
  data.months = {};
  let hasSavings = false;

  for (const [period, m] of Object.entries(rawMonths)) {
    if (!PERIOD_RE.test(period) || !isObj(m)) continue;
    data.months[period] = {
      funBudget: Math.max(0, money(m.funBudget ?? m.budget)),
      regBudgets: cleanBudgets(m.regBudgets ?? m.categoryBudgets), handled: [],
    };
    const push = (list: unknown, kind: Kind, field: string) => arr(list).forEach((e, i) => {
      if (money(e.amount) === 0) return;
      data.entries.push({
        id: `old-${period}-${kind}-${i}-${str(e.id)}`, kind, amount: money(e.amount),
        category: str(e[field], kind === 'income' ? 'Other' : ''), note: str(e.note),
        // Keep the month it was logged under, so every past total stays exactly the same.
        date: legacyDate(e.createdAt, period), period,
      });
    });
    push(m.funExpenses ?? m.expenses, 'fun', 'category');
    push(m.regExpenses, 'reg', 'category');
    push(m.income, 'income', 'source');
    if (m.savingsEnabled && money(m.savingsSetAside) > 0) {
      hasSavings = true;
      data.entries.push({
        id: `old-${period}-save`, kind: 'save', amount: money(m.savingsSetAside), category: LEGACY_GOAL_ID,
        note: 'Set aside this month', date: periodStart(period), period,
      });
    }
  }
  if (hasSavings) data.goals = [{ id: LEGACY_GOAL_ID, name: 'Savings jar', target: 0, color: '#ffd166', icon: 'piggy-bank' }];
  return data;
}

// ── Totals ───────────────────────────────────────────────────────────────────
export function planOf(data: AppData, period: string): MonthPlan { return data.months[period] ?? emptyPlan(); }
export function summarize(data: AppData, period: string) {
  const entries = data.entries.filter(e => e.period === period);
  const of = (k: Kind) => sum(entries.filter(e => e.kind === k));
  const fun = of('fun'), reg = of('reg'), income = of('income'), save = of('save');
  const { funBudget } = planOf(data, period);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    entries, fun, reg, income, save, funBudget,
    funLeft: r2(funBudget - fun),
    balance: r2(income - reg - fun - save),
    /** What remains if the whole fun budget gets spent. */
    afterFun: r2(income - reg - save - Math.max(funBudget, fun)),
  };
}
export function goalSaved(data: AppData, goalId: string) {
  return sum(data.entries.filter(e => e.kind === 'save' && e.category === goalId));
}
/** What an entry does to the balance: income adds, everything else takes away. */
export function signed(e: { kind: Kind; amount: number }) { return e.kind === 'income' ? e.amount : -e.amount; }
export function byNewest(a: Entry, b: Entry) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); }

export function categoryOf(data: AppData, kind: Kind, key: string): Category {
  if (kind === 'save') {
    const g = data.goals.find(x => x.id === key);
    return g ? { key, label: g.name, color: g.color, icon: g.icon } : { key, label: 'Savings', color: '#ffd166', icon: 'piggy-bank' };
  }
  const list = kind === 'fun' ? data.funCategories : kind === 'reg' ? data.regCategories : INCOME_SOURCES;
  return list.find(c => c.key === key) ?? { key, label: kind === 'income' && key ? key : 'Other', color: '#c3acff', icon: 'tag' };
}

// ── Recurring ────────────────────────────────────────────────────────────────
/** The date a recurring item falls on inside a budget month (short months use their last day). */
export function occurrence(period: string, day: number) {
  const month = day >= PERIOD_START_DAY ? period : shiftPeriod(period, 1);
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0, 12).getDate();
  return `${month}-${pad(Math.min(day, last))}`;
}
/** First month a new or resumed item should apply to: this one unless its day has already passed. */
export function firstPeriod(day: number, today: string) {
  const p = periodOf(today);
  return occurrence(p, day) >= today ? p : shiftPeriod(p, 1);
}
function withHandled(data: AppData, period: string, id: string): AppData {
  const plan = planOf(data, period);
  return { ...data, months: { ...data.months, [period]: { ...plan, handled: [...plan.handled, id] } } };
}
export function postRecurring(data: AppData, r: Recurring, period: string, date: string): AppData {
  const entry: Entry = {
    id: `rec-${r.id}-${period}-${newId('p')}`, kind: r.kind, amount: r.amount, category: r.category,
    note: r.note, date, period, recurringId: r.id,
  };
  return { ...withHandled(data, period, r.id), entries: [entry, ...data.entries] };
}
export function skipRecurring(data: AppData, r: Recurring, period: string) { return withHandled(data, period, r.id); }

/** Adds every recurring item whose day has arrived. Returns the same object when there is nothing to do. */
export function postDue(data: AppData, today: string): AppData {
  const current = periodOf(today);
  let next = data;
  for (const r of data.recurring) {
    if (!r.active) continue;
    for (let p = r.startPeriod, guard = 0; p <= current && guard < 240; p = shiftPeriod(p, 1), guard++) {
      const date = occurrence(p, r.day);
      if (date <= today && !planOf(next, p).handled.includes(r.id)) next = postRecurring(next, r, p, date);
    }
  }
  return next;
}
export function upcoming(data: AppData, period: string, today: string) {
  if (period < periodOf(today)) return [];
  const handled = planOf(data, period).handled;
  return data.recurring
    .filter(r => r.active && r.startPeriod <= period && !handled.includes(r.id))
    .map(r => ({ recurring: r, date: occurrence(period, r.day) }))
    .filter(x => x.date > today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ── Edits ────────────────────────────────────────────────────────────────────
export function removeCategory(data: AppData, kind: 'fun' | 'reg', key: string): AppData {
  const field = kind === 'fun' ? 'funCategories' : 'regCategories';
  const rest = data[field].filter(c => c.key !== key);
  if (!rest.length || rest.length === data[field].length) return data;
  const to = moveTarget(data, kind, key)!.key;
  const move = <T extends { kind: Kind; category: string }>(x: T): T => (x.kind === kind && x.category === key ? { ...x, category: to } : x);
  const months: Record<string, MonthPlan> = {};
  for (const [p, m] of Object.entries(data.months)) {
    const regBudgets = { ...m.regBudgets };
    if (kind === 'reg') delete regBudgets[key];
    months[p] = { ...m, regBudgets };
  }
  return { ...data, [field]: rest, entries: data.entries.map(move), recurring: data.recurring.map(move), months };
}
/** Where a deleted category's entries go: "Other" when there is one, otherwise the first that is left. */
export function moveTarget(data: AppData, kind: 'fun' | 'reg', key: string): Category | undefined {
  const rest = (kind === 'fun' ? data.funCategories : data.regCategories).filter(c => c.key !== key);
  return rest.find(c => c.key.startsWith('other')) ?? rest[0];
}
export function resetMonth(data: AppData, period: string): AppData {
  const months = { ...data.months };
  delete months[period];
  return { ...data, months, entries: data.entries.filter(e => e.period !== period) };
}

// ── Export ───────────────────────────────────────────────────────────────────
export function makeBackup(data: AppData, exportedAt: string) {
  return JSON.stringify({ app: 'dinis-money-jar', exportedAt, data }, null, 1);
}
const cell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; // stop spreadsheets running a note as a formula
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const KIND_LABEL: Record<Kind, string> = { fun: 'Fun', reg: 'Regular', income: 'Income', save: 'Savings' };
export function makeCsv(data: AppData) {
  const rows = [...data.entries].sort((a, b) => a.date.localeCompare(b.date)).map(e => [
    e.date, cell(monthName(e.period, true)), KIND_LABEL[e.kind], cell(categoryOf(data, e.kind, e.category).label),
    cell(e.note), signed(e).toFixed(2),
  ].join(','));
  return '\ufeff' + ['Date,Budget month,Type,Category,Note,Amount', ...rows].join('\r\n');
}
export function makeMonthlyCsv(data: AppData) {
  const periods = [...new Set([...Object.keys(data.months), ...data.entries.map(e => e.period)])].sort();
  const rows = periods.map(p => {
    const s = summarize(data, p);
    return [monthName(p, true), s.income, s.reg, s.funBudget, s.fun, s.save, s.balance].map(v => (typeof v === 'number' ? v.toFixed(2) : v)).join(',');
  });
  return '\ufeff' + ['Budget month,Income,Regular expenses,Fun budget,Fun spent,Savings,Balance', ...rows].join('\r\n');
}
