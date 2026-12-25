import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Pressable, ScrollView, StyleProp,
  StyleSheet, Text, TextInput, TextInputProps, TextProps, TextStyle, useWindowDimensions, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Category, categoryOf, Entry, fmt, fromDateStr, monthName, shiftPeriod, signed, toDateStr } from './data';
import { Appear, motion, ND, Press, useAnim } from './motion';
import { ConfirmSpec, useStore } from './store';
import { C, F, KIND, MAX_W } from './theme';

// ── Text and icons ───────────────────────────────────────────────────────────
const SIZES = { hero: 46, h1: 26, h2: 19, body: 16, small: 14, tiny: 12 };
export function T({ v = 'body', w = 'regular', c = C.ink, style, ...rest }: TextProps & { v?: keyof typeof SIZES; w?: keyof typeof F; c?: string; style?: StyleProp<TextStyle> }) {
  const size = SIZES[v];
  return <Text maxFontSizeMultiplier={1.3} {...rest} style={[{ fontFamily: F[w], fontSize: size, lineHeight: Math.round(size * 1.32), color: c }, style]} />;
}
export function Icon({ name, size = 22, color = C.ink }: { name: string; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name as any} size={size} color={color} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />;
}
export function Badge({ cat, size = 42 }: { cat: Pick<Category, 'icon' | 'color'>; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.36, backgroundColor: cat.color, alignItems: 'center', justifyContent: 'center' }}><Icon name={cat.icon} size={size * 0.54} /></View>;
}
export function IconButton({ name, onPress, label, color = C.ink, bg = C.tint, size = 42, disabled }: { name: string; onPress: () => void; label: string; color?: string; bg?: string; size?: number; disabled?: boolean }) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} disabled={disabled} hitSlop={6} scale={0.86}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.54} color={color} />
    </Press>
  );
}

// ── Building blocks ──────────────────────────────────────────────────────────
export function Card({ children, style, i = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; i?: number }) {
  return <Appear i={i} style={[u.card, style]}>{children}</Appear>;
}
export function Heading({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View style={u.heading}>
      <T v="h2" w="semi" style={{ flex: 1 }} accessibilityRole="header">{children}</T>
      {action && <Press onPress={onAction} hitSlop={10}><T v="small" w="semi" c={C.violet}>{action}</T></Press>}
    </View>
  );
}
type BtnKind = 'primary' | 'pink' | 'soft' | 'danger';
export function Button({ label, onPress, kind = 'primary', icon, disabled, style }: { label: string; onPress: () => void; kind?: BtnKind; icon?: string; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const [bg, fg] = { primary: [C.violet, '#fff'], pink: [C.pinkDeep, '#fff'], soft: [C.tint, C.ink], danger: [C.pinkTint, C.pinkDeep] }[kind];
  return (
    <Press onPress={onPress} disabled={disabled} style={[u.button, { backgroundColor: bg }, style]}>
      {icon && <Icon name={icon} size={20} color={fg} />}
      <T w="semi" c={fg} numberOfLines={1} adjustsFontSizeToFit>{label}</T>
    </Press>
  );
}
export function Chip({ label, icon, on, color = C.lilac, onPress }: { label: string; icon?: string; on: boolean; color?: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityState={{ selected: on }} style={[u.chip, { backgroundColor: on ? color : C.tint, borderColor: on ? C.ink : 'transparent' }]}>
      {icon && <Icon name={icon} size={18} />}
      <T v="small" w={on ? 'semi' : 'medium'}>{label}</T>
    </Press>
  );
}
/** Pill switch whose highlight slides between the options. */
export function Segmented<K extends string>({ options, value, onChange }: { options: { key: K; label: string; color?: string }[]; value: K; onChange: (k: K) => void }) {
  const [w, setW] = useState(0);
  const at = Math.max(0, options.findIndex(o => o.key === value));
  const x = useAnim(at);
  useEffect(() => { Animated.spring(x, { toValue: at, friction: 9, tension: 110, useNativeDriver: ND }).start(); }, [at, x]);
  const cell = w / options.length;
  return (
    <View style={u.seg} onLayout={e => setW(e.nativeEvent.layout.width - 8)}>
      {w > 0 && <Animated.View style={{ position: 'absolute', left: 4, top: 4, bottom: 4, width: cell, borderRadius: 14, backgroundColor: options[at].color ?? C.violet, transform: [{ translateX: Animated.multiply(x, cell) }] }} />}
      {options.map(o => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="tab" accessibilityState={{ selected: o.key === value }} style={u.segItem}>
          <T v="small" w="semi" c={o.key === value ? '#fff' : C.muted} numberOfLines={1}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}
export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={C.muted} maxFontSizeMultiplier={1.3} {...props} style={[u.field, props.style]} />;
}
export function MoneyField({ value, onChangeText, placeholder, label, style }: { value: string; onChangeText: (t: string) => void; placeholder?: string; label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[u.field, { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 }, style]}>
      <T w="semi" c={C.muted}>₪</T>
      <TextInput value={value} onChangeText={onChangeText} keyboardType="decimal-pad" placeholder={placeholder} placeholderTextColor={C.muted} accessibilityLabel={label} maxLength={12}
        style={{ flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 6, fontFamily: F.semi, fontSize: 16, color: C.ink }} />
    </View>
  );
}
export function Empty({ art, title, body, action, onAction }: { art: ReactNode; title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: 10 }}>
      {art}
      <T v="h2" w="semi" style={{ textAlign: 'center' }}>{title}</T>
      <T v="small" c={C.muted} style={{ textAlign: 'center', maxWidth: 290 }}>{body}</T>
      {action && onAction && <Button label={action} onPress={onAction} style={{ marginTop: 8 }} />}
    </View>
  );
}
export function EntryRow({ entry, showDate }: { entry: Entry; showDate?: string }) {
  const { data, open } = useStore();
  const cat = categoryOf(data, entry.kind, entry.category);
  const amt = signed(entry);
  const sub = [showDate, entry.note || (entry.kind === 'save' && entry.amount < 0 ? 'Taken out' : KIND[entry.kind].label)].filter(Boolean).join(' · ');
  return (
    <Press onPress={() => open({ type: 'entry', entry })} scale={0.98} accessibilityLabel={`${cat.label}, ${fmt(amt, { plus: true })}, ${sub}. Tap to edit`} style={u.entry}>
      <Badge cat={cat} />
      <View style={{ flex: 1 }}>
        <T w="medium" numberOfLines={1}>{cat.label}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {entry.recurringId && <Icon name="repeat" size={13} color={C.muted} />}
          <T v="small" c={C.muted} numberOfLines={1} style={{ flex: 1 }}>{sub}</T>
        </View>
      </View>
      <T w="semi" c={amt > 0 ? C.green : C.ink}>{fmt(amt, { plus: true })}</T>
    </Press>
  );
}

// ── Number pad and date grid ─────────────────────────────────────────────────
export function pressKey(cur: string, k: string) {
  if (k === '<') return cur.slice(0, -1);
  if (k === '.') return cur.includes('.') ? cur : `${cur || '0'}.`;
  const [whole, dec] = cur.split('.');
  if (dec !== undefined ? dec.length >= 2 : whole.length >= 7) return cur;
  return cur === '0' ? k : cur + k;
}
export function Keypad({ onKey }: { onKey: (k: string) => void }) {
  return (
    <View style={{ gap: 7 }}>
      {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', '<']].map(row => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: 7 }}>
          {row.map(k => (
            <Press key={k} onPress={() => onKey(k)} scale={0.9} accessibilityLabel={k === '<' ? 'Delete digit' : k === '.' ? 'Decimal point' : k} style={u.key}>
              {k === '<' ? <Icon name="backspace-outline" size={22} /> : <T v="h2" w="semi">{k}</T>}
            </Press>
          ))}
        </View>
      ))}
    </View>
  );
}
export function DateGrid({ value, onPick }: { value: string; onPick: (d: string) => void }) {
  const { today } = useStore();
  const [month, setMonth] = useState(value.slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const lead = new Date(y, m - 1, 1, 12).getDay();
  const count = new Date(y, m, 0, 12).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => toDateStr(new Date(y, m - 1, i + 1, 12)))];
  while (cells.length % 7) cells.push(null);
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton name="chevron-left" label="Earlier month" size={36} onPress={() => setMonth(shiftPeriod(month, -1))} />
        <T w="semi" style={{ flex: 1, textAlign: 'center' }}>{monthName(month, true)}</T>
        <IconButton name="chevron-right" label="Later month" size={36} onPress={() => setMonth(shiftPeriod(month, 1))} />
      </View>
      <WeekHeader />
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center' }}>
              {d && (
                <Pressable onPress={() => onPick(d)} accessibilityRole="button" accessibilityLabel={d} accessibilityState={{ selected: d === value }}
                  style={{ width: '94%', height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: d === value ? C.violet : 'transparent', borderWidth: d === today ? 2 : 0, borderColor: C.violet }}>
                  <T v="small" w="medium" c={d === value ? '#fff' : C.ink}>{fromDateStr(d).getDate()}</T>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
export function WeekHeader() {
  return <View style={{ flexDirection: 'row' }}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <T key={d} v="tiny" w="medium" c={C.muted} style={{ flex: 1, textAlign: 'center' }}>{d}</T>)}</View>;
}

// ── Sheets ───────────────────────────────────────────────────────────────────
const DismissCtx = createContext<(then?: () => void) => void>(() => {});
/** Slides the current sheet away, then runs the callback. */
export const useDismiss = () => useContext(DismissCtx);

export function Sheet({ sid, title, children, footer, tall }: { sid: number; title: string; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  const { closeSheet } = useStore();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const v = useAnim(0), drag = useAnim(0);
  const closing = useRef(false);
  const maxH = height - insets.top - 14;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: motion.reduced ? 0 : 360, easing: Easing.out(Easing.back(0.9)), useNativeDriver: ND }).start();
  }, [v]);
  const dismiss = useCallback((then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(v, { toValue: 0, duration: motion.reduced ? 0 : 210, easing: Easing.in(Easing.quad), useNativeDriver: ND })
      .start(() => { closeSheet(sid); then?.(); });
  }, [v, closeSheet, sid]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { dismiss(); return true; });
    return () => sub.remove();
  }, [dismiss]);
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
    onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 110 || g.vy > 0.9) dismiss();
      else Animated.spring(drag, { toValue: 0, useNativeDriver: ND }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: ND }).start(),
  })).current;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(23,9,52,0.6)', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
        <Pressable style={{ flex: 1 }} onPress={() => dismiss()} accessibilityLabel="Close" />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Animated.View style={[u.sheet, { maxHeight: maxH, flexShrink: 1, height: tall ? maxH : undefined, transform: [{ translateY: Animated.add(drag, v.interpolate({ inputRange: [0, 1], outputRange: [height, 0] })) }] }]}>
          <View {...pan.panHandlers} style={{ paddingTop: 10, paddingHorizontal: 18 }}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.lilac, alignSelf: 'center' }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
              <T v="h2" w="semi" style={{ flex: 1 }} accessibilityRole="header">{title}</T>
              <IconButton name="close" label="Close" size={36} onPress={() => dismiss()} />
            </View>
          </View>
          <DismissCtx.Provider value={dismiss}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: tall ? 1 : 0, flexShrink: 1 }}
              contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: footer ? 10 : 24 + insets.bottom, gap: 12 }}>
              {children}
            </ScrollView>
            {footer && <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 14 + insets.bottom }}>{footer}</View>}
          </DismissCtx.Provider>
          {/* covers the gap when the spring overshoots */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: -80, height: 80, backgroundColor: C.paper }} />
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ── Toast and confirm ────────────────────────────────────────────────────────
export function ToastBar({ bottom }: { bottom: number }) {
  const { toast, dismissToast, undo } = useStore();
  const v = useAnim(0);
  useEffect(() => {
    if (!toast) return;
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: ND }).start();
    const t = setTimeout(dismissToast, toast.undo ? 6500 : 3200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast?.id]);
  if (!toast) return null;
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom, alignItems: 'center', opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [50, 0] }) }] }}>
      <View style={u.toast} accessibilityLiveRegion="polite">
        <T v="small" w="medium" c="#fff" style={{ flex: 1 }}>{toast.text}</T>
        {toast.undo && <Press onPress={undo} hitSlop={12}><T w="semi" c={C.gold}>Undo</T></Press>}
      </View>
    </Animated.View>
  );
}
export function ConfirmBox({ spec }: { spec: ConfirmSpec }) {
  const { ask } = useStore();
  const v = useAnim(motion.reduced ? 1 : 0);
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 7, tension: 120, useNativeDriver: ND }).start();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { ask(null); return true; });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(23,9,52,0.66)', alignItems: 'center', justifyContent: 'center', padding: 24 }]} accessibilityViewIsModal>
      <Animated.View style={{ backgroundColor: C.paper, borderRadius: 28, padding: 22, gap: 12, width: '100%', maxWidth: 380, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
        <T v="h2" w="semi">{spec.title}</T>
        <T c={C.muted}>{spec.body}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <Button label="Cancel" kind="soft" onPress={() => ask(null)} style={{ flex: 1 }} />
          <Button label={spec.action} kind={spec.danger ? 'pink' : 'primary'} onPress={() => { ask(null); spec.onYes(); }} style={{ flex: 1 }} />
        </View>
      </Animated.View>
    </View>
  );
}

export const u = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 26, padding: 18, gap: 12, borderWidth: 1, borderColor: C.line },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: { flexDirection: 'row', gap: 8, borderRadius: 18, minHeight: 50, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 16, borderWidth: 2, paddingHorizontal: 12, minHeight: 42 },
  seg: { flexDirection: 'row', backgroundColor: C.tint, borderRadius: 18, padding: 4 },
  segItem: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  field: { backgroundColor: C.tint, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.medium, fontSize: 16, color: C.ink },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  key: { flex: 1, height: 46, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  sheet: { width: '100%', maxWidth: MAX_W, backgroundColor: C.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: C.plumDeep, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 14, width: '100%', maxWidth: 460, borderWidth: 1, borderColor: C.plumLine },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
