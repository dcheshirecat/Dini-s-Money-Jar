import { useState } from 'react';
import { View } from 'react-native';
import { JarBuddy, Mood, Scene, Sky } from '../art';
import { byNewest, categoryOf, fmt, fromDateStr, longDate, monthName, periodEnd, periodOf, postRecurring, skipRecurring, summarize, upcoming } from '../data';
import { Appear, GrowBar, Press, useCount } from '../motion';
import { useStore } from '../store';
import { C, KIND } from '../theme';
import { Badge, Button, Card, Empty, EntryRow, Heading, T, u } from '../ui';

const LINES: Record<Mood, string[]> = {
  sleepy: ['Zzz… set a fun budget to wake me up.', 'Five more minutes…'],
  happy: ['So shiny in here!', 'Plenty of fun left. What shall we do?', 'Wheee!', 'I feel full. In a good way.'],
  okay: ["We're doing nicely.", 'Still jingling!', 'Steady as we go.'],
  worried: ["Getting a bit roomy in here…", 'Just a few coins left. Choose a good one!', 'I can hear an echo.'],
  empty: ['All out for this month. Rest day?', 'Only cobwebs. We start fresh soon!', "That's okay. New month, new coins."],
};
function moodFor(budget: number, left: number): Mood {
  if (!budget) return 'sleepy';
  const f = left / budget;
  return f <= 0 ? 'empty' : f < 0.2 ? 'worried' : f < 0.55 ? 'okay' : 'happy';
}

export function JarHero() {
  const { data, period, today, open } = useStore();
  const s = summarize(data, period);
  const mood = moodFor(s.funBudget, s.funLeft);
  const [line, setLine] = useState(0);
  const count = useCount(s.funBudget ? Math.abs(s.funLeft) : 0);
  const current = period === periodOf(today);
  const days = Math.round((fromDateStr(periodEnd(period)).getTime() - fromDateStr(today).getTime()) / 86400000) + 1;
  const over = s.funLeft < 0;
  const lines = LINES[mood];
  return (
    <View style={{ alignItems: 'center', paddingBottom: 48 }}>
      <Sky />
      <View style={{ alignItems: 'center', paddingTop: 2, minHeight: 104 }}>
        {s.funBudget ? (
          <>
            <T w="medium" c={C.lilac}>{over ? 'Over the fun budget by' : 'Fun money left'}</T>
            <T v="hero" w="bold" c={over ? '#FF9DBC' : '#fff'} accessibilityLabel={fmt(Math.abs(s.funLeft))}>{fmt(count)}</T>
            <T v="small" w="medium" c={C.lilac}>
              {current && !over && s.funLeft > 0 ? `${fmt(Math.floor(s.funLeft / days))} a day for ${days} ${days === 1 ? 'day' : 'days'}` : `${fmt(s.fun)} spent of ${fmt(s.funBudget)}`}
            </T>
          </>
        ) : (
          <>
            <T v="h1" w="bold" c="#fff" style={{ textAlign: 'center' }}>Fill {monthName(period)}&apos;s jar</T>
            <Press onPress={() => open({ type: 'plan' })} style={{ marginTop: 10, backgroundColor: C.gold, borderRadius: 18, paddingHorizontal: 20, minHeight: 48, justifyContent: 'center' }}>
              <T w="semi">Set a fun budget</T>
            </Press>
          </>
        )}
      </View>
      <Appear key={`${mood}-${line}`} from={8} style={{ backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7, marginTop: 10, marginBottom: 8, maxWidth: 300 }}>
        <T v="small" w="medium" style={{ textAlign: 'center' }}>{lines[line % lines.length]}</T>
        <View style={{ position: 'absolute', bottom: -5, left: '50%', marginLeft: -6, width: 12, height: 12, backgroundColor: '#fff', transform: [{ rotate: '45deg' }], borderRadius: 2 }} />
      </Appear>
      <JarBuddy key={period} frac={s.funBudget ? s.funLeft / s.funBudget : 0} mood={mood} onPress={() => setLine(l => l + 1)}
        label={s.funBudget ? `Jar holding ${fmt(Math.max(0, s.funLeft))} of ${fmt(s.funBudget)}` : 'Sleeping empty jar'} />
    </View>
  );
}

export function Upcoming({ i = 0 }: { i?: number }) {
  const { data, period, today, update, open } = useStore();
  const list = upcoming(data, period, today);
  if (!list.length) return null;
  return (
    <Card i={i}>
      <Heading action="Manage" onAction={() => open({ type: 'recurringList' })}>Coming up</Heading>
      {list.map(({ recurring: r, date }) => {
        const cat = categoryOf(data, r.kind, r.category);
        const name = r.note || cat.label;
        return (
          <View key={r.id} style={{ gap: 6 }}>
            <View style={u.row}>
              <Badge cat={cat} />
              <View style={{ flex: 1 }}><T w="medium" numberOfLines={1}>{name}</T><T v="small" c={C.muted}>{longDate(date, today)}</T></View>
              <T w="semi" c={r.kind === 'income' ? C.green : C.ink}>{fmt(r.kind === 'income' ? r.amount : -r.amount, { plus: true })}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 18, paddingLeft: 52 }}>
              {period === periodOf(today) && <Press hitSlop={8} onPress={() => update(d => postRecurring(d, r, period, today), `${name} added today.`)}><T v="small" w="semi" c={C.violet}>Add it now</T></Press>}
              <Press hitSlop={8} onPress={() => update(d => skipRecurring(d, r, period), `${name} skipped for ${monthName(period)}.`)}><T v="small" w="semi" c={C.muted}>Skip this month</T></Press>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

export function CategoryBars({ kind }: { kind: 'fun' | 'reg' }) {
  const { data, period } = useStore();
  const s = summarize(data, period);
  const plans = kind === 'reg' ? data.months[period]?.regBudgets ?? {} : {};
  const cats = kind === 'fun' ? data.funCategories : data.regCategories;
  const known = new Set(cats.map(c => c.key));
  const rows = cats.map((c, i) => ({
    c, plan: plans[c.key] ?? 0,
    spent: s.entries.filter(e => e.kind === kind && (e.category === c.key || (i === cats.length - 1 && !known.has(e.category)))).reduce((t, e) => t + e.amount, 0),
  })).filter(r => r.spent || r.plan).sort((a, b) => b.spent - a.spent);
  const max = Math.max(...rows.map(r => r.spent), 1);
  return (
    <>
      {rows.map(({ c, plan, spent }, i) => {
        const over = plan > 0 && spent > plan;
        return (
          <View key={c.key} style={u.row}>
            <Badge cat={c} size={38} />
            <View style={{ flex: 1, gap: 5 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <T v="small" w="medium" style={{ flex: 1 }} numberOfLines={1}>{c.label}</T>
                <T v="small" w="semi">{fmt(spent)}{plan ? <T v="small" c={C.muted}> of {fmt(plan)}</T> : null}</T>
              </View>
              <GrowBar frac={plan ? spent / plan : spent / max} color={KIND[kind].color} delay={i * 60} />
              {over && <T v="tiny" w="semi" c={C.pinkDeep}>{fmt(spent - plan)} over plan</T>}
            </View>
          </View>
        );
      })}
    </>
  );
}

export function HomeBody() {
  const { data, period, today, setTab, open } = useStore();
  const s = summarize(data, period);
  const recent = [...s.entries].sort(byNewest).slice(0, 5);
  return (
    <>
      <Upcoming />
      <Card i={1}>
        <Heading action={recent.length ? 'See all' : undefined} onAction={() => setTab('money')}>Latest</Heading>
        {recent.length ? recent.map(e => <EntryRow key={e.id} entry={e} showDate={longDate(e.date, today)} />)
          : <Empty art={<Scene name="receipt" />} title="Nothing here yet" body={`Tap + to log your first entry for ${monthName(period)}.`} />}
      </Card>
      {s.fun > 0 && <Card i={2}><Heading>Where the fun went</Heading><CategoryBars kind="fun" /></Card>}
      {s.funBudget > 0 && <Button kind="soft" icon="target" label="Change budgets" onPress={() => open({ type: 'plan' })} />}
    </>
  );
}
