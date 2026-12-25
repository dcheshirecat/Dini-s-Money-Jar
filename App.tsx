import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Intro, JarIcon, Scene, Sky } from './src/art';
import { monthName, periodOf, periodRange, shiftPeriod } from './src/data';
import { shareFile } from './src/files';
import { motion, ND, PartyLayer, Press, useAnim } from './src/motion';
import { CalendarBody, CalendarHero } from './src/screens/Calendar';
import { GoalsBody, GoalsHero } from './src/screens/Goals';
import { HomeBody, JarHero } from './src/screens/Home';
import { MoneyBody, MoneyHero } from './src/screens/Money';
import { EntrySheet } from './src/sheets/EntrySheet';
import { CategoriesSheet, GoalSheet, MonthsSheet, PlanSheet, RecurringListSheet, RecurringSheet } from './src/sheets/PlanSheets';
import { SettingsSheet, useRestore } from './src/sheets/SettingsSheet';
import { SheetSpec, StoreProvider, Tab, useStore } from './src/store';
import { C, MAX_W } from './src/theme';
import { Button, ConfirmBox, Icon, IconButton, T, ToastBar } from './src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [loaded, error] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, ...MaterialCommunityIcons.font });
  const go = loaded || !!error;
  useEffect(() => { if (go) SplashScreen.hideAsync().catch(() => {}); }, [go]);
  if (!go) return null;
  return (
    <SafeAreaProvider style={{ backgroundColor: C.plum }}>
      <StatusBar style="light" />
      <StoreProvider><Root /></StoreProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { status } = useStore();
  const [intro, setIntro] = useState(true);
  const fade = useAnim(1);
  useEffect(() => {
    if (status === 'loading') return;
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 380, useNativeDriver: ND }).start(() => setIntro(false));
    }, motion.reduced ? 0 : 1500);
    return () => clearTimeout(t);
  }, [status, fade]);
  return (
    <View style={{ flex: 1, backgroundColor: C.plum, overflow: 'hidden' }}>
      {status === 'ready' && <Shell />}
      {status === 'broken' && <Broken />}
      {intro && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}><Intro /></Animated.View>}
      <Overlays />
    </View>
  );
}

/** Shown when saved data can't be read. Nothing is overwritten unless the user chooses to. */
function Broken() {
  const { retry, readBroken, startFresh, ask, say } = useStore();
  const restore = useRestore();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <Sky />
      <Scene name="broken" size={170} />
      <T v="h1" w="bold" c="#fff" style={{ textAlign: 'center' }}>The jar won&apos;t open</T>
      <T c={C.lilac} style={{ textAlign: 'center', maxWidth: 330 }}>Your saved data couldn&apos;t be read. It is still on this phone and nothing has been changed.</T>
      <View style={{ alignSelf: 'stretch', maxWidth: 360, gap: 10, marginTop: 10 }}>
        <Button label="Try again" onPress={retry} />
        <Button kind="soft" label="Restore from a backup" onPress={() => restore(d => { startFresh(d).catch(() => say("Couldn't restore. Nothing was changed.")); }, n => `It holds ${n} entries.`)} />
        <Button kind="soft" label="Send the unread data" onPress={() => readBroken().then(t => shareFile('money-jar-unread.txt', t, 'text/plain')).catch(() => say("Couldn't read it from the phone."))} />
        <Button kind="danger" label="Start with an empty jar" onPress={() => ask({ title: 'Start with an empty jar?', body: 'A copy of the unread data stays on this phone, but the app will no longer show it.', action: 'Start empty', danger: true, onYes: () => startFresh().catch(() => say("Couldn't start over. Nothing was changed.")) })} />
      </View>
    </View>
  );
}

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'jar', label: 'Jar', icon: '' }, { key: 'money', label: 'Money', icon: 'wallet' },
  { key: 'calendar', label: 'Calendar', icon: 'calendar-month' }, { key: 'goals', label: 'Goals', icon: 'piggy-bank' },
];
const ORDER = TABS.map(t => t.key);
const SCREENS: Record<Tab, [() => ReactNode, () => ReactNode]> = {
  jar: [JarHero, HomeBody], money: [MoneyHero, MoneyBody], calendar: [CalendarHero, CalendarBody], goals: [GoalsHero, GoalsBody],
};

function Shell() {
  const { tab, setTab, period, setPeriod, today, open } = useStore();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [Hero, Body] = SCREENS[tab];
  // Pages slide in from the side they live on: tabs by position, months by time.
  const page = `${tab}|${tab === 'goals' ? '' : period}`;
  const prev = useRef({ tab, period, page });
  const slide = useAnim(0);
  const dir = tab !== prev.current.tab ? Math.sign(ORDER.indexOf(tab) - ORDER.indexOf(prev.current.tab)) : period > prev.current.period ? 1 : -1;
  if (page !== prev.current.page) {
    slide.setValue(motion.reduced ? 0 : dir);
    prev.current = { tab, period, page };
  }
  useEffect(() => { Animated.timing(slide, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start(); }, [page, slide]);
  useEffect(() => {
    if (tab === 'jar') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setTab('jar'); return true; });
    return () => sub.remove();
  }, [tab, setTab]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 14, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6, width: '100%', maxWidth: MAX_W, alignSelf: 'center' }}>
        {tab === 'goals' ? <T v="h1" w="bold" c="#fff" style={{ flex: 1, paddingLeft: 6, minHeight: 44, lineHeight: 44 }}>Savings goals</T> : (
          <>
            <IconButton name="chevron-left" label="Earlier month" bg={C.plumSoft} color="#fff" size={40} onPress={() => setPeriod(shiftPeriod(period, -1))} />
            <Press onPress={() => open({ type: 'months' })} accessibilityLabel={`${monthName(period, true)}. See all months`} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <T w="semi" c="#fff">{monthName(period, period.slice(0, 4) !== today.slice(0, 4))}</T><Icon name="chevron-down" size={18} color={C.gold} />
              </View>
              <T v="tiny" c={C.lilac}>{periodRange(period)}</T>
            </Press>
            <IconButton name="chevron-right" label="Later month" bg={C.plumSoft} color="#fff" size={40} onPress={() => setPeriod(shiftPeriod(period, 1))} />
          </>
        )}
        <IconButton name="cog" label="Settings" bg="transparent" color={C.lilac} size={44} onPress={() => open({ type: 'settings' })} />
      </View>
      <Animated.View style={{ flex: 1, opacity: slide.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }), transform: [{ translateX: slide.interpolate({ inputRange: [-1, 0, 1], outputRange: [-Math.min(width, 520) * 0.35, 0, Math.min(width, 520) * 0.35] }) }] }}>
        <ScrollView key={page} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <Hero />
          <View style={{ flex: 1, backgroundColor: C.paper, borderTopLeftRadius: 34, borderTopRightRadius: 34, marginTop: -28, paddingTop: 18 }}>
            {period !== periodOf(today) && tab !== 'goals' && (
              <Press onPress={() => setPeriod(periodOf(today))} style={{ alignSelf: 'center', marginBottom: 12, backgroundColor: C.goldTint, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 }}>
                <T v="small" w="semi" c={C.goldDeep}>Back to {monthName(periodOf(today))}</T>
              </Press>
            )}
            <View style={{ width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 14, paddingBottom: 130 + insets.bottom, gap: 14 }}><Body /></View>
          </View>
        </ScrollView>
      </Animated.View>
      <TabBar />
    </View>
  );
}

function TabBar() {
  const { tab, setTab, open, sheets } = useStore();
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const slot = [0, 1, 3, 4][ORDER.indexOf(tab)];
  const x = useAnim(slot), spin = useAnim(0);
  const adding = sheets.some(s => s.type === 'entry');
  useEffect(() => { Animated.spring(x, { toValue: slot, friction: 8, tension: 90, useNativeDriver: ND }).start(); }, [slot, x]);
  useEffect(() => { Animated.spring(spin, { toValue: adding ? 1 : 0, friction: 6, useNativeDriver: ND }).start(); }, [adding, spin]);
  const cell = w / 5;
  const item = (t: (typeof TABS)[number]) => (
    <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: t.key === tab }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 62 }}>
      {t.key === 'jar' ? <JarIcon color={t.key === tab ? C.gold : C.lilac} /> : <Icon name={t.icon} size={24} color={t.key === tab ? C.gold : C.lilac} />}
      <T v="tiny" w={t.key === tab ? 'semi' : 'medium'} c={t.key === tab ? '#fff' : C.lilac} numberOfLines={1}>{t.label}</T>
    </Pressable>
  );
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10 + insets.bottom }}>
      <View onLayout={e => setW(e.nativeEvent.layout.width - 12)} style={{ flexDirection: 'row', backgroundColor: C.plumDeep, borderRadius: 30, paddingHorizontal: 6, width: '100%', maxWidth: 440, alignItems: 'center', elevation: 10, shadowColor: C.plumDeep, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }}>
        {w > 0 && <Animated.View style={{ position: 'absolute', left: 6 + 3, top: 5, width: cell - 6, height: 52, borderRadius: 24, backgroundColor: C.plumSoft, transform: [{ translateX: Animated.multiply(x, cell) }] }} />}
        {TABS.slice(0, 2).map(item)}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Press onPress={() => open({ type: 'entry', kind: tab === 'goals' ? 'save' : undefined })} accessibilityLabel="Add an entry" scale={0.86}
            style={{ width: 62, height: 62, marginTop: -22, borderRadius: 31, backgroundColor: C.pink, borderWidth: 4, borderColor: C.paper, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '135deg'] }) }] }}><Icon name="plus" size={34} color="#fff" /></Animated.View>
          </Press>
        </View>
        {TABS.slice(2).map(item)}
      </View>
    </View>
  );
}

function renderSheet(s: SheetSpec & { sid: number }) {
  switch (s.type) {
    case 'entry': return <EntrySheet {...s} />;
    case 'months': return <MonthsSheet sid={s.sid} />;
    case 'plan': return <PlanSheet sid={s.sid} />;
    case 'settings': return <SettingsSheet sid={s.sid} />;
    case 'recurringList': return <RecurringListSheet sid={s.sid} />;
    case 'recurring': return <RecurringSheet sid={s.sid} item={s.item} />;
    case 'categories': return <CategoriesSheet sid={s.sid} kind={s.kind} />;
    case 'goal': return <GoalSheet sid={s.sid} goal={s.goal} />;
  }
}
function Overlays() {
  const { sheets, confirm, party } = useStore();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  return (
    <>
      {sheets.map(s => <View key={s.sid} pointerEvents="box-none" style={StyleSheet.absoluteFill}>{renderSheet(s)}</View>)}
      {confirm && <ConfirmBox spec={confirm} />}
      <PartyLayer party={party} width={width} height={height} />
      <ToastBar bottom={96 + insets.bottom} />
    </>
  );
}
