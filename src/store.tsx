import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { AppData, emptyData, Entry, Goal, Kind, periodOf, postDue, readData, Recurring, toDateStr } from './data';

/** The original app's key. It is only ever read, so the pre-revamp data stays on the phone untouched. */
const OLD_KEY = 'dinis-money-jar-monthly-budget';
const KEY = 'dinis-money-jar-v2';
const BROKEN_KEY = 'dinis-money-jar-unreadable';

export type Tab = 'jar' | 'money' | 'calendar' | 'goals';
export type SheetSpec =
  | { type: 'entry'; entry?: Entry; kind?: Kind; category?: string; date?: string }
  | { type: 'months' } | { type: 'plan' } | { type: 'settings' } | { type: 'recurringList' }
  | { type: 'recurring'; item?: Recurring }
  | { type: 'categories'; kind: 'fun' | 'reg' }
  | { type: 'goal'; goal?: Goal };
export type ConfirmSpec = { title: string; body: string; action: string; danger?: boolean; onYes: () => void };
type Toast = { id: number; text: string; undo?: AppData };
type Party = { id: number; kind: 'confetti' | 'coins' };

type Store = {
  status: 'loading' | 'ready' | 'broken';
  data: AppData;
  today: string;
  period: string;
  setPeriod: (p: string) => void;
  tab: Tab;
  setTab: (t: Tab) => void;
  /** Changes the data. Pass a message to show a toast; its Undo button restores what was there before. */
  update: (fn: (d: AppData) => AppData, message?: string) => void;
  toast: Toast | null;
  say: (text: string) => void;
  dismissToast: () => void;
  undo: () => void;
  sheets: (SheetSpec & { sid: number })[];
  open: (s: SheetSpec) => void;
  closeSheet: (sid: number) => void;
  confirm: ConfirmSpec | null;
  ask: (c: ConfirmSpec | null) => void;
  party: Party | null;
  celebrate: (kind: Party['kind']) => void;
  retry: () => void;
  readBroken: () => Promise<string>;
  startFresh: (d?: AppData) => Promise<void>;
};
const Ctx = createContext<Store | null>(null);
export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

const todayStr = () => toDateStr(new Date());
let counter = 0;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Store['status']>('loading');
  const [data, setData] = useState<AppData>(emptyData);
  const [today, setToday] = useState(todayStr);
  const [period, setPeriod] = useState(() => periodOf(todayStr()));
  const [tab, setTab] = useState<Tab>('jar');
  const [toast, setToast] = useState<Toast | null>(null);
  const [sheets, setSheets] = useState<Store['sheets']>([]);
  const [confirm, ask] = useState<ConfirmSpec | null>(null);
  const [party, setParty] = useState<Party | null>(null);
  const dataRef = useRef(data);
  const todayRef = useRef(today);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const raw = (await AsyncStorage.getItem(KEY)) ?? (await AsyncStorage.getItem(OLD_KEY));
      const loaded = raw === null ? emptyData() : readData(raw, todayStr());
      dataRef.current = postDue(loaded, todayStr());
      setData(dataRef.current);
      setStatus('ready');
    } catch {
      // Never fall through to an empty jar: the next save would overwrite the real data.
      setStatus('broken');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const say = useCallback((text: string) => setToast({ id: ++counter, text }), []);

  // Saves are chained so an older one can never land after a newer one.
  useEffect(() => {
    if (status !== 'ready') return;
    const text = JSON.stringify(data);
    saving.current = saving.current
      .then(() => AsyncStorage.setItem(KEY, text))
      .catch(() => say("Couldn't save that change. Your phone's storage may be full."));
  }, [data, status, say]);

  const commit = useCallback((next: AppData) => { dataRef.current = next; setData(next); }, []);
  const update = useCallback<Store['update']>((fn, message) => {
    const before = dataRef.current;
    const after = postDue(fn(before), todayStr());
    if (after === before) return;
    commit(after);
    // Any new change retires an older Undo, which would otherwise wipe out this one too.
    setToast(message ? { id: ++counter, text: message, undo: before } : null);
  }, [commit]);
  const undo = useCallback(() => {
    setToast(t => { if (t?.undo) commit(t.undo); return null; });
  }, [commit]);

  // Notice midnight, and the app coming back after days in the background.
  useEffect(() => {
    if (status !== 'ready') return;
    const check = () => {
      const now = todayStr();
      if (now === todayRef.current) return;
      const oldPeriod = periodOf(todayRef.current);
      todayRef.current = now;
      setToday(now);
      setPeriod(p => (p === oldPeriod ? periodOf(now) : p));
      const next = postDue(dataRef.current, now);
      if (next !== dataRef.current) { commit(next); setToast(null); }
    };
    const sub = AppState.addEventListener('change', s => { if (s === 'active') check(); });
    const timer = setInterval(check, 60000);
    return () => { sub.remove(); clearInterval(timer); };
  }, [status, commit]);

  const readBroken = useCallback(async () =>
    (await AsyncStorage.getItem(KEY)) ?? (await AsyncStorage.getItem(OLD_KEY)) ?? '', []);
  const startFresh = useCallback(async (d?: AppData) => {
    const raw = await readBroken();
    if (raw) await AsyncStorage.setItem(BROKEN_KEY, raw);
    commit(postDue(d ?? emptyData(), todayStr()));
    setStatus('ready');
  }, [commit, readBroken]);

  const value = useMemo<Store>(() => ({
    status, data, today, period, setPeriod, tab, setTab, update, toast, say, undo,
    dismissToast: () => setToast(null),
    sheets,
    // A lingering toast would cover the number pad.
    open: s => { setToast(null); setSheets(cur => [...cur, { ...s, sid: ++counter }]); },
    closeSheet: sid => setSheets(cur => cur.filter(x => x.sid !== sid)),
    confirm, ask, party, celebrate: kind => setParty({ id: ++counter, kind }),
    retry: load, readBroken, startFresh,
  }), [status, data, today, period, tab, update, toast, say, undo, sheets, confirm, party, load, readBroken, startFresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
