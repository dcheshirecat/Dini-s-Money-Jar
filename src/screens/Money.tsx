import { useState } from 'react';
import { View } from 'react-native';
import { Scene } from '../art';
import { byNewest, Entry, fmt, Kind, longDate, monthName, planOf, signed, summarize } from '../data';
import { GrowBar, useCount } from '../motion';
import { useStore } from '../store';
import { C, KIND } from '../theme';
import { Card, Chip, Empty, EntryRow, Heading, Icon, T, u } from '../ui';
import { CategoryBars, Upcoming } from './Home';

export function MoneyHero() {
  const { data, period } = useStore();
  const { balance } = summarize(data, period);
  const count = useCount(Math.abs(balance));
  return (
    <View style={{ alignItems: 'center', paddingBottom: 48, paddingTop: 4 }}>
      <T w="medium" c={C.lilac}>{monthName(period)}&apos;s balance</T>
      <T v="hero" w="bold" c={balance < 0 ? '#FF9DBC' : '#fff'} accessibilityLabel={fmt(balance)}>{fmt(balance < 0 ? -count : count)}</T>
      <T v="small" c={C.lilac}>{balance < 0 ? 'More went out than you logged coming in' : 'What came in, minus everything that went out'}</T>
    </View>
  );
}

export function MoneyBody() {
  const { data, period, today, open } = useStore();
  const [filter, setFilter] = useState<Kind | 'all'>('all');
  const s = summarize(data, period);
  const rows: [Kind, number][] = [['income', s.income], ['reg', s.reg], ['fun', s.fun], ['save', s.save]];
  const max = Math.max(...rows.map(r => r[1]), 1);
  const hasReg = s.reg > 0 || Object.keys(planOf(data, period).regBudgets).length > 0;

  const sorted = [...s.entries].sort(byNewest);
  const days: { date: string; items: Entry[]; balance: number }[] = [];
  let running = s.balance;
  for (const e of sorted) {
    if (days[days.length - 1]?.date !== e.date) days.push({ date: e.date, items: [], balance: running });
    days[days.length - 1].items.push(e);
    running -= signed(e);
  }
  const visible = days.map(d => ({ ...d, items: d.items.filter(e => filter === 'all' || e.kind === filter) })).filter(d => d.items.length);

  return (
    <>
      <Card>
        <Heading>In and out</Heading>
        {rows.map(([k, v], i) => (
          <View key={k} style={u.row}>
            <Icon name={KIND[k].icon} color={KIND[k].text} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row' }}><T v="small" w="medium" style={{ flex: 1 }}>{KIND[k].label}</T><T v="small" w="semi">{fmt(k === 'income' ? v : -v, { plus: true })}</T></View>
              <GrowBar frac={v / max} color={KIND[k].color} delay={i * 80} />
            </View>
          </View>
        ))}
        {s.income > 0 && s.funBudget > 0 && (
          <View style={{ backgroundColor: s.afterFun < 0 ? C.pinkTint : C.greenTint, borderRadius: 18, padding: 14 }}>
            <T v="small" w="medium">{s.afterFun < 0
              ? `If you spend the whole fun budget, you'll be ${fmt(-s.afterFun)} short.`
              : `Spend the whole fun budget and you'll still have ${fmt(s.afterFun)}.`}</T>
          </View>
        )}
        {!s.income && s.entries.length > 0 && <T v="small" c={C.muted}>Log your income with + to see the full picture.</T>}
      </Card>
      <Upcoming i={1} />
      <Card i={2}>
        <Heading action={hasReg ? 'Edit plan' : undefined} onAction={() => open({ type: 'plan' })}>Regular spending</Heading>
        {hasReg ? <CategoryBars kind="reg" /> : <T v="small" c={C.muted}>Groceries, transport, rent and other essentials show up here.</T>}
      </Card>
      <Card i={3}>
        <Heading>All entries</Heading>
        {sorted.length > 0 && (
          <View style={u.wrap}>
            <Chip label="All" on={filter === 'all'} onPress={() => setFilter('all')} />
            {(['fun', 'reg', 'income', 'save'] as Kind[]).filter(k => s.entries.some(e => e.kind === k)).map(k => <Chip key={k} label={KIND[k].label} color={KIND[k].tint} on={filter === k} onPress={() => setFilter(k)} />)}
          </View>
        )}
        {!sorted.length && <Empty art={<Scene name="receipt" />} title="A blank receipt" body="Everything you log this month is listed here, day by day." />}
        {visible.map(d => (
          <View key={d.date} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>
              <T v="small" w="semi" c={C.muted} style={{ flex: 1 }}>{longDate(d.date, today)}</T>
              {filter === 'all' && <T v="small" c={C.muted}>Balance {fmt(d.balance)}</T>}
            </View>
            {d.items.map(e => <EntryRow key={e.id} entry={e} />)}
          </View>
        ))}
      </Card>
    </>
  );
}
