import { useEffect, useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import {
  addDays, Entry, fmt, goalSaved, INCOME_SOURCES, Kind, longDate, monthName, newId, parseAmount, periodOf, periodStart, summarize,
} from '../data';
import { useStore } from '../store';
import { C, KIND } from '../theme';
import { Button, Chip, DateGrid, Field, Icon, Keypad, pressKey, Segmented, Sheet, T, u, useDismiss } from '../ui';
import { Press } from '../motion';

type Props = { sid: number; entry?: Entry; kind?: Kind; category?: string; date?: string };

export function KindPicker({ value, onChange }: { value: Kind; onChange: (k: Kind) => void }) {
  return <Segmented value={value} onChange={onChange} options={(['fun', 'reg', 'income', 'save'] as Kind[]).map(k => ({ key: k, label: KIND[k].label, color: k === 'save' ? C.goldDeep : KIND[k].text }))} />;
}
export function useCategories(kind: Kind) {
  const { data } = useStore();
  if (kind === 'fun') return data.funCategories;
  if (kind === 'reg') return data.regCategories;
  if (kind === 'income') return INCOME_SOURCES;
  return data.goals.filter(g => !g.archived).map(g => ({ key: g.id, label: g.name, color: g.color, icon: g.icon }));
}
export function CategoryChips({ kind, value, onChange }: { kind: Kind; value: string; onChange: (k: string) => void }) {
  const cats = useCategories(kind);
  const { open } = useStore();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -18, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
      {cats.map(c => <Chip key={c.key} label={c.label} icon={c.icon} color={c.color} on={c.key === value} onPress={() => onChange(c.key)} />)}
      {kind === 'save' && <Chip label="New goal" icon="plus" on={false} onPress={() => open({ type: 'goal' })} />}
    </ScrollView>
  );
}
/** The first category when nothing valid is picked yet, e.g. after switching type or adding a first goal. */
export function usePickedCategory(kind: Kind, initial?: string) {
  const cats = useCategories(kind);
  const [picked, setPicked] = useState(initial ?? '');
  const category = cats.some(c => c.key === picked) ? picked : cats[0]?.key ?? '';
  return [category, setPicked] as const;
}

export function EntrySheet(p: Props) {
  return <Sheet sid={p.sid} title={p.entry ? 'Edit entry' : 'Add to the jar'}><Form {...p} /></Sheet>;
}

function Form({ entry, kind: startKind, category: startCat, date: startDate }: Props) {
  const { data, today, period, update, celebrate } = useStore();
  const dismiss = useDismiss();
  const [kind, setKind] = useState<Kind>(entry?.kind ?? startKind ?? 'fun');
  const [category, setCategory] = usePickedCategory(kind, entry?.category ?? startCat);
  const [amt, setAmt] = useState(entry ? `${Math.abs(entry.amount)}` : '');
  const [out, setOut] = useState(!!entry && entry.kind === 'save' && entry.amount < 0);
  const [note, setNote] = useState(entry?.note ?? '');
  const [date, setDate] = useState(entry?.date ?? startDate ?? (period === periodOf(today) ? today : periodStart(period)));
  const [picking, setPicking] = useState(false);
  const [typing, setTyping] = useState(false);
  useEffect(() => { const s = Keyboard.addListener('keyboardDidHide', () => setTyping(false)); return () => s.remove(); }, []);

  const amount = parseAmount(amt) ?? 0;
  // Moving an entry to another date moves it to that date's month; otherwise it stays where it was.
  const target = entry && entry.date === date ? entry.period : periodOf(date);
  const inGoal = kind === 'save' && category
    ? goalSaved(data, category) - (entry?.kind === 'save' && entry.category === category ? entry.amount : 0) : 0;
  const tooMuch = kind === 'save' && out && amount > inGoal;
  const ready = amount > 0 && !!category && !tooMuch;

  function save() {
    if (!ready) return;
    const next: Entry = {
      id: entry?.id ?? newId(), kind, category, note: note.trim(), date, period: target,
      amount: kind === 'save' && out ? -amount : amount,
      ...(entry?.recurringId ? { recurringId: entry.recurringId } : {}),
    };
    const goal = kind === 'save' ? data.goals.find(g => g.id === category) : undefined;
    const reached = !!goal && goal.target > 0 && !out && goalSaved(data, category) < goal.target && inGoal + amount >= goal.target;
    const left = summarize(data, target).funLeft - amount;
    const message = entry ? 'Entry updated.'
      : reached ? `${goal!.name} is fully funded!`
      : kind === 'income' ? `${fmt(amount)} came in. Lovely!`
      : kind === 'save' ? (out ? `${fmt(amount)} taken out.` : `${fmt(amount)} tucked away.`)
      : kind === 'fun' && data.months[target]?.funBudget ? (left >= 0 ? `Logged. ${fmt(left)} of fun left.` : `Logged. ${fmt(-left)} over your fun budget.`)
      : `${fmt(amount)} logged.`;
    dismiss(() => {
      update(d => ({ ...d, entries: entry ? d.entries.map(e => (e.id === entry.id ? next : e)) : [next, ...d.entries] }), message);
      if (reached) celebrate('confetti');
      else if (!entry && kind === 'income') celebrate('coins');
    });
  }
  function remove() {
    dismiss(() => update(d => ({ ...d, entries: d.entries.filter(e => e.id !== entry!.id) }), 'Entry deleted.'));
  }

  return (
    <>
      <KindPicker value={kind} onChange={setKind} />
      <View style={{ alignItems: 'center' }}>
        <T v="hero" w="bold" c={amount ? KIND[kind].text : C.lilac} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Amount ${amt || 0} shekels`}>₪{amt || '0'}</T>
        {tooMuch && <T v="small" c={C.pinkDeep}>Only {fmt(inGoal)} is saved there.</T>}
      </View>
      {kind === 'save' && (
        <Segmented value={out ? 'out' : 'in'} onChange={k => setOut(k === 'out')} options={[{ key: 'in', label: 'Put in' }, { key: 'out', label: 'Take out' }]} />
      )}
      <CategoryChips kind={kind} value={category} onChange={setCategory} />
      <View style={u.row}>
        <Press onPress={() => { Keyboard.dismiss(); setPicking(x => !x); }} accessibilityLabel={`Date: ${longDate(date, today)}`} style={[u.field, u.row, { gap: 6, paddingVertical: 0, height: 48 }]}>
          <Icon name="calendar" size={18} color={C.violet} />
          <T v="small" w="semi">{longDate(date, today)}</T>
        </Press>
        <Field value={note} onChangeText={setNote} placeholder="Note (optional)" maxLength={140} onFocus={() => { setTyping(true); setPicking(false); }} onBlur={() => setTyping(false)} style={{ flex: 1, minWidth: 0, height: 48 }} />
      </View>
      {picking && (
        <View style={u.row}>
          {[0, -1, -2].map(n => <Chip key={n} label={longDate(addDays(today, n), today)} on={date === addDays(today, n)} onPress={() => { setDate(addDays(today, n)); setPicking(false); }} />)}
        </View>
      )}
      {picking ? <DateGrid value={date} onPick={d => { setDate(d); setPicking(false); }} /> : typing ? null : <Keypad onKey={k => setAmt(a => pressKey(a, k))} />}
      {target !== period && <T v="small" c={C.muted} style={{ textAlign: 'center' }}>This counts towards {monthName(target, true)}.</T>}
      <View style={u.row}>
        {entry && <Button label="Delete" kind="danger" icon="trash-can-outline" onPress={remove} />}
        <Button label={entry ? 'Save changes' : amount ? `Add ${fmt(amount)}` : 'Enter an amount'} icon={ready ? 'check' : undefined} disabled={!ready} onPress={save} style={{ flex: 1 }} />
      </View>
    </>
  );
}
