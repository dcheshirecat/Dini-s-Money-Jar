import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Scene } from '../art';
import { byNewest, fmt, fromDateStr, longDate, monthName, periodDays, periodOf, summarize } from '../data';
import { motion, ND, useAnim, useCount } from '../motion';
import { useStore } from '../store';
import { C, KIND } from '../theme';
import { Button, Card, Empty, EntryRow, Heading, Segmented, T, u, WeekHeader } from '../ui';

export function CalendarHero() {
  const { data, period, today } = useStore();
  const s = summarize(data, period);
  const spent = useCount(s.fun + s.reg);
  const days = periodDays(period);
  const passed = days.filter(d => d <= today);
  const spentOn = new Set(s.entries.filter(e => e.kind === 'fun' || e.kind === 'reg').map(e => e.date));
  const free = passed.filter(d => !spentOn.has(d)).length;
  return (
    <View style={{ alignItems: 'center', paddingBottom: 48, paddingTop: 4 }}>
      <T w="medium" c={C.lilac}>Spent in {monthName(period)}</T>
      <T v="hero" w="bold" c="#fff" accessibilityLabel={fmt(s.fun + s.reg)}>{fmt(spent)}</T>
      <T v="small" c={C.lilac}>{passed.length ? `${free} no-spend ${free === 1 ? 'day' : 'days'} so far` : "This month hasn't started yet"}</T>
    </View>
  );
}

// One violet ramp, light to dark: more spending is darker.
const RAMP = ['#E4DEFF', '#C6BCFF', '#A294F7', '#7F6EE8', '#5A48CF'];
const rampStep = (v: number, max: number) => Math.min(4, Math.floor(Math.sqrt(v / max) * 5));
type Show = 'both' | 'fun' | 'reg';
type Day = { date: string; fun: number; reg: number };

function niceMax(v: number) {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(m => m * p).find(m => m >= v)!;
}
const CHART_H = 140;
function Bar({ day, max, show, i, on, onPress }: { day: Day; max: number; show: Show; i: number; on: boolean; onPress: () => void }) {
  const v = useAnim(motion.reduced ? 1 : 0);
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 480, delay: i * 14, easing: Easing.out(Easing.back(1.3)), useNativeDriver: ND }).start(); }, [v, i]);
  const reg = show === 'fun' ? 0 : (day.reg / max) * CHART_H, fun = show === 'reg' ? 0 : (day.fun / max) * CHART_H;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${day.date}: fun ${fmt(day.fun)}, regular ${fmt(day.reg)}`} style={{ flex: 1, height: CHART_H, justifyContent: 'flex-end', paddingHorizontal: 1, backgroundColor: on ? C.violetTint : 'transparent', borderRadius: 4 }}>
      <Animated.View style={{ gap: 2, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [(reg + fun) / 2, 0] }) }, { scaleY: v }] }}>
        {fun > 0 && <View style={{ height: Math.max(2, fun), backgroundColor: KIND.fun.color, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />}
        {reg > 0 && <View style={{ height: Math.max(2, reg), backgroundColor: KIND.reg.color, borderTopLeftRadius: fun > 0 ? 0 : 4, borderTopRightRadius: fun > 0 ? 0 : 4 }} />}
      </Animated.View>
    </Pressable>
  );
}

export function CalendarBody() {
  const { data, period, today, open } = useStore();
  const [picked, setPicked] = useState<string | null>(period === periodOf(today) ? today : null);
  const [show, setShow] = useState<Show>('both');
  useEffect(() => { setPicked(period === periodOf(today) ? today : null); }, [period, today]);
  const s = summarize(data, period);
  const dates = periodDays(period);
  const days: Day[] = dates.map(date => {
    const of = (k: string) => s.entries.filter(e => e.date === date && e.kind === k).reduce((t, e) => t + e.amount, 0);
    return { date, fun: of('fun'), reg: of('reg') };
  });
  const total = (d: Day) => d.fun + d.reg;
  const max = Math.max(...days.map(total), 1);
  const top = niceMax(Math.max(...days.map(d => (show === 'fun' ? d.fun : show === 'reg' ? d.reg : total(d)))));
  const lead = fromDateStr(dates[0]).getDay();
  const cells: (Day | null)[] = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const day = days.find(d => d.date === picked);
  const items = s.entries.filter(e => e.date === picked).sort(byNewest);
  const strays = s.entries.filter(e => e.date < dates[0] || e.date > dates[dates.length - 1]).sort(byNewest);
  const pick = (d: string) => setPicked(p => (p === d ? null : d));

  return (
    <>
      <Card>
        <WeekHeader />
        <View style={{ gap: 5 }}>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 5 }}>
              {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
                if (!d) return <View key={i} style={{ flex: 1 }} />;
                const t = total(d), step = t ? rampStep(t, max) : -1, dark = step >= 3;
                return (
                  <Pressable key={d.date} onPress={() => pick(d.date)} accessibilityRole="button" accessibilityLabel={`${longDate(d.date, today)}, ${t ? `spent ${fmt(t)}` : 'nothing spent'}`} accessibilityState={{ selected: d.date === picked }}
                    style={{ flex: 1, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t ? RAMP[step] : C.paper, borderWidth: d.date === picked ? 3 : d.date === today ? 2 : 1, borderColor: d.date === picked ? C.ink : d.date === today ? C.violet : C.line }}>
                    <T v="small" w="semi" c={dark ? '#fff' : d.date > today ? C.muted : C.ink}>{fromDateStr(d.date).getDate()}</T>
                    {t > 0 && <T v="tiny" w="medium" c={dark ? '#fff' : C.ink} numberOfLines={1} style={{ fontSize: 10, lineHeight: 13 }}>{t >= 10000 ? `${Math.round(t / 1000)}k` : Math.round(t)}</T>}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <View style={[u.row, { justifyContent: 'center', gap: 6 }]}>
          <T v="tiny" c={C.muted}>Less</T>
          {RAMP.map(c => <View key={c} style={{ width: 18, height: 10, borderRadius: 4, backgroundColor: c }} />)}
          <T v="tiny" c={C.muted}>More spent</T>
        </View>
      </Card>

      {day && (
        <Card key={day.date}>
          <Heading>{longDate(day.date, today)}</Heading>
          {items.length ? items.map(e => <EntryRow key={e.id} entry={e} />) : <T v="small" c={C.muted}>{day.date > today ? 'Still ahead of you.' : 'Nothing logged. A no-spend day!'}</T>}
          <Button kind="soft" icon="plus" label="Add to this day" onPress={() => open({ type: 'entry', date: day.date })} />
        </Card>
      )}

      <Card i={1}>
        <Heading>Day by day</Heading>
        <Segmented value={show} onChange={setShow} options={[{ key: 'both', label: 'Both' }, { key: 'fun', label: 'Fun', color: KIND.fun.text }, { key: 'reg', label: 'Regular', color: KIND.reg.text }]} />
        {s.fun + s.reg > 0 ? (
          <>
            {show === 'both' && (
              <View style={[u.row, { gap: 16 }]}>
                {(['fun', 'reg'] as const).map(k => <View key={k} style={[u.row, { gap: 6 }]}><View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: KIND[k].color }} /><T v="small" c={C.muted}>{KIND[k].label}</T></View>)}
              </View>
            )}
            <View>
              {[1, 0.5].map(f => (
                <View key={f} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 18 + CHART_H * (1 - f), borderTopWidth: 1, borderTopColor: C.line }}>
                  <T v="tiny" c={C.muted} style={{ position: 'absolute', top: -17 }}>{fmt(top * f, { round: true })}</T>
                </View>
              ))}
              <View key={show} style={{ flexDirection: 'row', marginTop: 18, marginLeft: 34, borderBottomWidth: 1, borderBottomColor: C.lilac }}>
                {days.map((d, i) => <Bar key={d.date} day={d} max={top} show={show} i={i} on={d.date === picked} onPress={() => pick(d.date)} />)}
              </View>
              <View style={{ flexDirection: 'row', marginLeft: 34, height: 18 }}>
                {dates.map((d, i) => <View key={d} style={{ flex: 1, alignItems: 'center' }}>{i % 5 === 0 && <T v="tiny" c={C.muted} style={{ width: 26, textAlign: 'center' }}>{fromDateStr(d).getDate()}</T>}</View>)}
              </View>
            </View>
          </>
        ) : <Empty art={<Scene name="calendar" />} title="All quiet" body="Your daily spending will grow here as you log it." />}
      </Card>

      {strays.length > 0 && (
        <Card i={2}>
          <Heading>Dated outside this month</Heading>
          <T v="small" c={C.muted}>These count towards {monthName(period)}, but their dates fall in another month. Tap one to fix its date.</T>
          {strays.map(e => <EntryRow key={e.id} entry={e} showDate={longDate(e.date, today)} />)}
        </Card>
      )}
    </>
  );
}
