import { useState } from 'react';
import { View } from 'react-native';
import {
  Category, firstPeriod, fmt, Goal, goalSaved, Kind, longDate, monthName, newId, occurrence, ordinal, parseAmount, periodOf,
  periodRange, planOf, Recurring, removeCategory, moveTarget, shiftPeriod, summarize, categoryOf,
} from '../data';
import { GoalJar, Scene } from '../art';
import { GrowBar, Press } from '../motion';
import { useStore } from '../store';
import { C, CAT_COLORS, CAT_ICONS, KIND } from '../theme';
import { Badge, Button, Chip, Empty, Field, Icon, MoneyField, Sheet, T, u, useDismiss } from '../ui';
import { CategoryChips, KindPicker, usePickedCategory } from './EntrySheet';

// ── Month list (history) ─────────────────────────────────────────────────────
export function MonthsSheet({ sid }: { sid: number }) {
  return <Sheet sid={sid} title="Your months" tall><Months /></Sheet>;
}
function Months() {
  const { data, today, period, setPeriod } = useStore();
  const dismiss = useDismiss();
  const now = periodOf(today);
  const [ahead, setAhead] = useState(period > now);
  const used = [...Object.keys(data.months), ...data.entries.map(e => e.period), period, now].sort();
  let first = shiftPeriod(now, -3);
  if (used[0] < first) first = used[0];
  const lastUsed = used[used.length - 1];
  const far = shiftPeriod(now, ahead ? 7 : 0);
  const last = ahead && lastUsed > far ? lastUsed : far;
  const list: string[] = [];
  for (let p = last; p >= first && list.length < 240; p = shiftPeriod(p, -1)) list.push(p);
  return (
    <>
      {!ahead && <Button kind="soft" icon="chevron-down" label="Show months ahead" onPress={() => setAhead(true)} />}
      {list.map(p => {
        const s = summarize(data, p);
        const on = p === period;
        const blank = !s.entries.length && !s.funBudget;
        return (
          <Press key={p} scale={0.98} onPress={() => dismiss(() => setPeriod(p))} accessibilityState={{ selected: on }}
            style={[u.card, { padding: 14, gap: 8, borderWidth: 2, borderColor: on ? C.violet : C.line }]}>
            <View style={u.row}>
              <View style={{ flex: 1 }}>
                <T w="semi">{monthName(p, true)}{p === now ? ' · now' : ''}</T>
                <T v="small" c={C.muted}>{periodRange(p)}</T>
              </View>
              {!blank && <T w="semi" c={s.balance < 0 ? C.pinkDeep : C.green}>{fmt(s.balance, { plus: true })}</T>}
            </View>
            {blank ? <T v="small" c={C.muted}>Nothing logged.</T> : (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 }}>
                  <T v="small" c={C.muted}>In {fmt(s.income)}</T><T v="small" c={C.muted}>Regular {fmt(s.reg)}</T>
                  {s.save !== 0 && <T v="small" c={C.muted}>Saved {fmt(s.save)}</T>}
                </View>
                <GrowBar frac={s.funBudget ? s.fun / s.funBudget : s.fun ? 1 : 0} color={C.pink} height={8} />
                <T v="small" c={C.muted}>Fun {fmt(s.fun)}{s.funBudget ? ` of ${fmt(s.funBudget)}` : ' (no budget set)'}</T>
              </>
            )}
          </Press>
        );
      })}
    </>
  );
}

// ── Budgets for one month ────────────────────────────────────────────────────
export function PlanSheet({ sid }: { sid: number }) {
  const { period } = useStore();
  return <Sheet sid={sid} title={`${monthName(period)} budgets`} tall><Plan /></Sheet>;
}
const show = (n?: number) => (n ? `${n}` : '');
function Plan() {
  const { data, period, today, update } = useStore();
  const dismiss = useDismiss();
  const plan = planOf(data, period), prev = planOf(data, shiftPeriod(period, -1));
  const [fun, setFun] = useState(show(plan.funBudget));
  const [regs, setRegs] = useState<Record<string, string>>(() => Object.fromEntries(data.regCategories.map(c => [c.key, show(plan.regBudgets[c.key])])));
  const [error, setError] = useState('');
  // The promise to yourself: once a month has begun, its fun budget only goes down.
  const locked = plan.funBudget > 0 && period <= periodOf(today);
  const hasPrev = prev.funBudget > 0 || Object.keys(prev.regBudgets).length > 0;
  const canCopy = hasPrev && !(plan.funBudget || Object.keys(plan.regBudgets).length);

  function copy() {
    if (!locked) setFun(show(prev.funBudget));
    setRegs(Object.fromEntries(data.regCategories.map(c => [c.key, show(prev.regBudgets[c.key])])));
  }
  function save() {
    const f = fun.trim() ? parseAmount(fun) : 0;
    if (f === null) return setError("The fun budget doesn't look like an amount.");
    if (locked && f > plan.funBudget) return setError(`The fun budget is locked at ${fmt(plan.funBudget)}. You can lower it, but not raise it.`);
    if (locked && f <= 0) return setError('A fun budget that has started needs to stay above ₪0.');
    const regBudgets: Record<string, number> = {};
    for (const c of data.regCategories) {
      const raw = regs[c.key]?.trim();
      const n = raw ? parseAmount(raw) : 0;
      if (n === null) return setError(`The plan for ${c.label} doesn't look like an amount.`);
      if (n > 0) regBudgets[c.key] = n;
    }
    dismiss(() => update(d => ({ ...d, months: { ...d.months, [period]: { ...planOf(d, period), funBudget: f, regBudgets } } }), `${monthName(period)} budgets saved.`));
  }
  const total = Object.values(regs).reduce((t, r) => t + (parseAmount(r) ?? 0), 0);
  return (
    <>
      {canCopy && <Button kind="soft" icon="content-copy" label={`Copy ${monthName(shiftPeriod(period, -1))}'s budgets`} onPress={copy} />}
      <View style={[u.card, { backgroundColor: C.pinkTint, borderColor: C.pinkTint }]}>
        <View style={u.row}><Icon name="party-popper" color={C.pinkDeep} /><T v="h2" w="semi" style={{ flex: 1 }}>Fun budget</T>{locked && <Icon name="lock-outline" size={18} color={C.pinkDeep} />}</View>
        <T v="small" c={C.muted}>{locked ? `Locked at ${fmt(plan.funBudget)}. You can lower it, but not raise it.` : 'How much goes in the jar? Once the month starts you can lower this, but not raise it.'}</T>
        <MoneyField value={fun} onChangeText={t => { setFun(t); setError(''); }} placeholder="600" label="Fun budget" style={{ backgroundColor: '#fff' }} />
        {!locked && <View style={u.wrap}>{[250, 500, 750, 1000, 1500, 2000].map(n => <Chip key={n} label={fmt(n)} color={C.gold} on={parseAmount(fun) === n} onPress={() => { setFun(`${n}`); setError(''); }} />)}</View>}
      </View>
      <View style={u.card}>
        <T v="h2" w="semi">Regular spending plan</T>
        <T v="small" c={C.muted}>What you expect to spend on each. Leave blank to skip.{total > 0 ? ` Total ${fmt(total)}.` : ''}</T>
        {data.regCategories.map(c => (
          <View key={c.key} style={u.row}>
            <Badge cat={c} size={38} />
            <T w="medium" style={{ flex: 1 }} numberOfLines={1}>{c.label}</T>
            <MoneyField label={`Plan for ${c.label}`} value={regs[c.key] ?? ''} onChangeText={t => { setRegs(r => ({ ...r, [c.key]: t })); setError(''); }} placeholder="0" style={{ width: 120 }} />
          </View>
        ))}
      </View>
      {!!error && <T w="medium" c={C.pinkDeep}>{error}</T>}
      <Button label="Save budgets" icon="check" onPress={save} />
    </>
  );
}

// ── Recurring ────────────────────────────────────────────────────────────────
export function RecurringListSheet({ sid }: { sid: number }) {
  const { data, open } = useStore();
  const items = [...data.recurring].sort((a, b) => Number(b.active) - Number(a.active) || a.day - b.day);
  return (
    <Sheet sid={sid} title="Repeats every month" tall footer={items.length ? <Button label="Add another" icon="plus" onPress={() => open({ type: 'recurring' })} /> : undefined}>
      {!items.length && <Empty art={<Scene name="repeat" />} title="Set it once" body="Rent, salary, subscriptions, a monthly savings habit. Each one is added by itself when its day comes." action="Add the first one" onAction={() => open({ type: 'recurring' })} />}
      {items.map(r => {
        const cat = categoryOf(data, r.kind, r.category);
        return (
          <Press key={r.id} scale={0.98} onPress={() => open({ type: 'recurring', item: r })} style={[u.card, u.row, { padding: 12, opacity: r.active ? 1 : 0.6 }]}>
            <Badge cat={cat} />
            <View style={{ flex: 1 }}>
              <T w="medium" numberOfLines={1}>{r.note || cat.label}</T>
              <T v="small" c={C.muted}>{r.active ? `${ordinal(r.day)} of the month · ${KIND[r.kind].label}` : 'Paused'}</T>
            </View>
            <T w="semi" c={r.kind === 'income' ? C.green : C.ink}>{fmt(r.kind === 'income' ? r.amount : -r.amount, { plus: true })}</T>
          </Press>
        );
      })}
    </Sheet>
  );
}
export function RecurringSheet({ sid, item }: { sid: number; item?: Recurring }) {
  return <Sheet sid={sid} title={item ? 'Edit repeat' : 'New repeat'} tall><RecurringForm item={item} /></Sheet>;
}
function RecurringForm({ item }: { item?: Recurring }) {
  const { update, today, open, data } = useStore();
  const dismiss = useDismiss();
  const [kind, setKind] = useState<Kind>(item?.kind ?? 'reg');
  const [category, setCategory] = usePickedCategory(kind, item?.category);
  const [amt, setAmt] = useState(show(item?.amount));
  const [note, setNote] = useState(item?.note ?? '');
  const [day, setDay] = useState(item?.day ?? 1);
  const amount = parseAmount(amt) ?? 0;
  const ready = amount > 0 && !!category;
  const first = firstPeriod(day, today);
  function put(r: Recurring, message: string) {
    dismiss(() => update(d => ({ ...d, recurring: item ? d.recurring.map(x => (x.id === r.id ? r : x)) : [...d.recurring, r] }), message));
  }
  function save() {
    if (!ready) return;
    const base = { kind, category, amount, note: note.trim(), day };
    // A changed day starts from its next date, so it never back-fills one that has already gone by.
    if (item) put({ ...item, ...base, startPeriod: day === item.day ? item.startPeriod : first }, 'Repeat updated. Past entries stay as they were.');
    else put({ id: newId('r'), ...base, active: true, startPeriod: first }, `Set! First one: ${longDate(occurrence(first, day), today)}.`);
  }
  return (
    <>
      <KindPicker value={kind} onChange={setKind} />
      <MoneyField value={amt} onChangeText={setAmt} placeholder="Amount" label="Amount" />
      {kind === 'save' && !data.goals.some(g => !g.archived)
        ? <Button kind="soft" icon="plus" label="Make a savings goal first" onPress={() => open({ type: 'goal' })} />
        : <CategoryChips kind={kind} value={category} onChange={setCategory} />}
      <Field value={note} onChangeText={setNote} placeholder="Name, e.g. Rent or Netflix (optional)" maxLength={80} />
      <View style={u.card}>
        <T w="semi">On the {ordinal(day)} of each month</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map(n => (
            <View key={n} style={{ width: `${100 / 7}%`, padding: 2 }}>
              <Press onPress={() => setDay(n)} accessibilityLabel={`Day ${n}`} accessibilityState={{ selected: n === day }} style={{ height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: n === day ? C.violet : C.tint }}>
                <T v="small" w="semi" c={n === day ? '#fff' : C.ink}>{n}</T>
              </Press>
            </View>
          ))}
        </View>
        {day > 28 && <T v="small" c={C.muted}>Shorter months use their last day.</T>}
        {!item && <T v="small" c={C.muted}>First one: {longDate(occurrence(first, day), today)}</T>}
      </View>
      <Button label={item ? 'Save changes' : 'Save repeat'} icon="check" disabled={!ready} onPress={save} />
      {item && (
        <View style={u.row}>
          <Button style={{ flex: 1 }} kind="soft" icon={item.active ? 'pause' : 'play'} label={item.active ? 'Pause' : 'Resume'}
            onPress={() => put({ ...item, active: !item.active, startPeriod: item.active ? item.startPeriod : firstPeriod(item.day, today) }, item.active ? 'Paused.' : 'Back on.')} />
          <Button style={{ flex: 1 }} kind="danger" icon="trash-can-outline" label="Delete"
            onPress={() => dismiss(() => update(d => ({ ...d, recurring: d.recurring.filter(x => x.id !== item.id) }), 'Repeat deleted. Past entries stay.'))} />
        </View>
      )}
    </>
  );
}

// ── Pickers shared by categories and goals ───────────────────────────────────
function LookPicker({ icon, color, onIcon, onColor }: { icon: string; color: string; onIcon: (i: string) => void; onColor: (c: string) => void }) {
  return (
    <>
      <View style={u.wrap}>
        {CAT_COLORS.map((c, i) => (
          <Press key={c} onPress={() => onColor(c)} accessibilityLabel={`Colour ${i + 1}`} accessibilityState={{ selected: c === color }} scale={0.85} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, borderWidth: c === color ? 3 : 0, borderColor: C.ink }} />
        ))}
      </View>
      <View style={u.wrap}>
        {CAT_ICONS.map(n => (
          <Press key={n} onPress={() => onIcon(n)} accessibilityLabel={n.replace(/-/g, ' ')} accessibilityState={{ selected: n === icon }} scale={0.85} style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: n === icon ? color : C.tint }}>
            <Icon name={n} />
          </Press>
        ))}
      </View>
    </>
  );
}

// ── Categories ───────────────────────────────────────────────────────────────
export function CategoriesSheet({ sid, kind }: { sid: number; kind: 'fun' | 'reg' }) {
  const { data, update, ask } = useStore();
  const field = kind === 'fun' ? 'funCategories' : 'regCategories';
  const [draft, setDraft] = useState<Category | null>(null);
  const isNew = !!draft && !draft.key;
  function save() {
    if (!draft?.label.trim()) return;
    const c = { ...draft, label: draft.label.trim(), key: draft.key || newId('c') };
    update(d => ({ ...d, [field]: isNew ? [...d[field], c] : d[field].map(x => (x.key === c.key ? c : x)) }), isNew ? `${c.label} added.` : `${c.label} saved.`);
    setDraft(null);
  }
  function remove(c: Category) {
    const n = data.entries.filter(e => e.kind === kind && e.category === c.key).length;
    const to = moveTarget(data, kind, c.key)!.label;
    ask({
      title: `Delete ${c.label}?`, action: 'Delete', danger: true,
      body: n ? `Its ${n === 1 ? 'entry moves' : `${n} entries move`} to ${to}. No money is lost.` : 'Nothing is logged in it.',
      onYes: () => { setDraft(null); update(d => removeCategory(d, kind, c.key), `${c.label} deleted.`); },
    });
  }
  return (
    <Sheet sid={sid} title={kind === 'fun' ? 'Fun categories' : 'Regular categories'} tall>
      {draft ? (
        <View style={u.card}>
          <View style={u.row}>
            <Badge cat={draft} size={50} />
            <Field value={draft.label} onChangeText={label => setDraft({ ...draft, label })} placeholder="Name" maxLength={30} style={{ flex: 1, minWidth: 0 }} />
          </View>
          <LookPicker icon={draft.icon} color={draft.color} onIcon={icon => setDraft({ ...draft, icon })} onColor={color => setDraft({ ...draft, color })} />
          <View style={u.row}>
            <Button label="Cancel" kind="soft" onPress={() => setDraft(null)} style={{ flex: 1 }} />
            <Button label="Save" icon="check" disabled={!draft.label.trim()} onPress={save} style={{ flex: 1 }} />
          </View>
          {!isNew && data[field].length > 1 && <Button label="Delete category" kind="danger" icon="trash-can-outline" onPress={() => remove(draft)} />}
        </View>
      ) : (
        <>
          {data[field].map(c => (
            <Press key={c.key} scale={0.98} onPress={() => setDraft(c)} accessibilityLabel={`Edit ${c.label}`} style={[u.card, u.row, { padding: 12 }]}>
              <Badge cat={c} /><T w="medium" style={{ flex: 1 }}>{c.label}</T><Icon name="pencil" size={18} color={C.muted} />
            </Press>
          ))}
          <Button label="New category" icon="plus" onPress={() => setDraft({ key: '', label: '', color: CAT_COLORS[data[field].length % CAT_COLORS.length], icon: 'star' })} />
        </>
      )}
    </Sheet>
  );
}

// ── Savings goal ─────────────────────────────────────────────────────────────
export function GoalSheet({ sid, goal }: { sid: number; goal?: Goal }) {
  return <Sheet sid={sid} title={goal ? 'Edit goal' : 'New savings goal'} tall><GoalForm goal={goal} /></Sheet>;
}
function GoalForm({ goal }: { goal?: Goal }) {
  const { data, update, ask } = useStore();
  const dismiss = useDismiss();
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(show(goal?.target));
  const [icon, setIcon] = useState(goal?.icon ?? 'umbrella-beach');
  const [color, setColor] = useState(goal?.color ?? CAT_COLORS[(data.goals.length * 3 + 2) % CAT_COLORS.length]);
  const t = target.trim() ? parseAmount(target) : 0;
  const saved = goal ? goalSaved(data, goal.id) : 0;
  function save() {
    if (!name.trim() || t === null) return;
    const g: Goal = { id: goal?.id ?? newId('g'), name: name.trim(), target: t, icon, color };
    dismiss(() => update(d => ({ ...d, goals: goal ? d.goals.map(x => (x.id === g.id ? g : x)) : [...d.goals, g] }), goal ? 'Goal saved.' : `${g.name} is ready to fill.`));
  }
  function remove() {
    ask({
      title: `Delete ${goal!.name}?`, action: 'Delete', danger: true,
      body: saved ? `It holds ${fmt(saved)}. Past months keep these savings in their records, but the goal goes away. If you spent or moved the money, use Take out first.` : 'It is empty, so nothing else changes.',
      onYes: () => dismiss(() => update(d => ({
        ...d, goals: d.goals.map(x => (x.id === goal!.id ? { ...x, archived: true } : x)),
        recurring: d.recurring.filter(r => !(r.kind === 'save' && r.category === goal!.id)),
      }), `${goal!.name} deleted.`)),
    });
  }
  return (
    <>
      <View style={{ alignItems: 'center' }}><GoalJar frac={t ? saved / t : goal ? 0.6 : 0.45} color={color} size={96} /></View>
      <Field value={name} onChangeText={setName} placeholder="What are you saving for?" maxLength={40} />
      <MoneyField value={target} onChangeText={setTarget} placeholder="Target (blank if open-ended)" label="Target amount" />
      {t === null && <T v="small" c={C.pinkDeep}>That target doesn&apos;t look like an amount.</T>}
      <LookPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      <Button label={goal ? 'Save changes' : 'Create goal'} icon="check" disabled={!name.trim() || t === null} onPress={save} />
      {goal && <Button label="Delete goal" kind="danger" icon="trash-can-outline" onPress={remove} />}
    </>
  );
}
