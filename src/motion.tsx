import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, PressableProps, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { C, F } from './theme';

export const ND = Platform.OS !== 'web';

/** Follows the phone's "remove animations" setting. */
export const motion = { reduced: false };
AccessibilityInfo.isReduceMotionEnabled().then(v => { motion.reduced = v; }).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', v => { motion.reduced = v; });

export const useAnim = (initial = 0) => useRef(new Animated.Value(initial)).current;

/** A button that squishes when pressed. */
export function Press({ children, style, scale = 0.95, ...rest }: Omit<PressableProps, 'style' | 'children'> & { children?: ReactNode; style?: StyleProp<ViewStyle>; scale?: number }) {
  const v = useAnim(1);
  const to = (toValue: number) => { if (!motion.reduced) Animated.spring(v, { toValue, friction: 5, tension: 220, useNativeDriver: ND }).start(); };
  const flat = StyleSheet.flatten(style) ?? {};
  // Layout belongs to the outer box; the look scales with the inner one.
  const { flex, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, position, top, left, right, bottom, width, ...inner } = flat;
  const outer = { flex, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, position, top, left, right, bottom, width };
  Object.keys(outer).forEach(k => (outer as any)[k] === undefined && delete (outer as any)[k]);
  return (
    <Pressable accessibilityRole="button" {...rest} style={outer} onPressIn={() => to(scale)} onPressOut={() => to(1)}>
      <Animated.View style={[inner, { opacity: rest.disabled ? 0.45 : inner.opacity ?? 1, transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Fades and floats its children in; give siblings rising indexes to stagger them. */
export function Appear({ children, i = 0, style, from = 18 }: { children: ReactNode; i?: number; style?: StyleProp<ViewStyle>; from?: number }) {
  const v = useAnim(motion.reduced ? 1 : 0);
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay: Math.min(i, 10) * 55, easing: Easing.out(Easing.back(1.4)), useNativeDriver: ND }).start();
  }, [v, i]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Rolls from the previous number to the new one. */
export function useCount(target: number, ms = 650) {
  const [shown, setShown] = useState(motion.reduced ? target : 0);
  const from = useRef(shown);
  useEffect(() => {
    if (motion.reduced) { from.current = target; setShown(target); return; }
    const a = from.current, t0 = Date.now();
    let raf = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - t0) / ms);
      const v = t === 1 ? target : Math.round(a + (target - a) * (1 - Math.pow(1 - t, 3)));
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}

/** Endless 0 → 1 → 0 loop for bobbing, twinkling and breathing. */
export function useLoop(ms = 1600, delay = 0) {
  const v = useAnim(0);
  useEffect(() => {
    if (motion.reduced) return;
    const half = { duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: ND };
    const a = Animated.sequence([Animated.delay(delay), Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, ...half }), Animated.timing(v, { toValue: 0, ...half }),
    ]))]);
    a.start();
    return () => a.stop();
  }, [v, ms, delay]);
  return v;
}

/** A bar that grows to its share (0–1) of the track. */
export function GrowBar({ frac, color, height = 10, track = C.tint, delay = 0 }: { frac: number; color: string; height?: number; track?: string; delay?: number }) {
  const v = useAnim(0);
  const to = Math.max(0, Math.min(1, frac));
  useEffect(() => {
    if (motion.reduced) { v.setValue(to); return; }
    Animated.timing(v, { toValue: to, duration: 700, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, to, delay]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

const FALL = [0, 0.2, 0.4, 0.6, 0.8, 1];
const CONFETTI = [C.pink, C.gold, C.violet, '#6fdcd4', '#ff9f6e', '#8fd694'];
/** Confetti burst, or a shower of coins. */
export function PartyLayer({ party, width, height }: { party: { id: number; kind: 'confetti' | 'coins' } | null; width: number; height: number }) {
  const v = useAnim(0);
  const [live, setLive] = useState(false);
  const bits = useMemo(() => Array.from({ length: party?.kind === 'coins' ? 16 : 46 }, () => ({
    x: Math.random(), drift: (Math.random() - 0.5) * 140, lag: Math.random() * 0.35, spin: (Math.random() - 0.5) * 1400, size: 8 + Math.random() * 8,
    color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], round: Math.random() < 0.35,
  })), [party]);
  useEffect(() => {
    if (!party || motion.reduced) return;
    v.setValue(0);
    setLive(true);
    const a = Animated.timing(v, { toValue: 1, duration: party.kind === 'coins' ? 1700 : 2600, easing: Easing.linear, useNativeDriver: ND });
    a.start(({ finished }) => { if (finished) setLive(false); });
    return () => a.stop();
  }, [party, v]);
  if (!live || !party) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bits.map((b, i) => {
        const range = [b.lag, Math.min(1, b.lag + 0.65)];
        const style = {
          position: 'absolute' as const, left: b.x * width, top: -40,
          opacity: v.interpolate({ inputRange: [0, b.lag + 0.001, range[1] - 0.08, range[1]], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' as const }),
          transform: [
            // Speeds up as it falls. The points are spelled out because native interpolation has no easing option.
            { translateY: v.interpolate({ inputRange: FALL.map(t => range[0] + (range[1] - range[0]) * t), outputRange: FALL.map(t => height * 0.95 * t * t), extrapolate: 'clamp' as const }) },
            { translateX: v.interpolate({ inputRange: range, outputRange: [0, party.kind === 'coins' ? 0 : b.drift], extrapolate: 'clamp' as const }) },
            { rotate: v.interpolate({ inputRange: range, outputRange: ['0deg', `${b.spin}deg`] }) },
          ],
        };
        return party.kind === 'coins'
          ? <Animated.View key={i} style={style}><Coin size={30} /></Animated.View>
          : <Animated.View key={i} style={[style, { width: b.size, height: b.round ? b.size : b.size * 1.7, borderRadius: b.round ? b.size : 3, backgroundColor: b.color }]} />;
      })}
    </View>
  );
}

const COIN_TINTS = [['#FFD66B', '#E3A21A', '#FFE9A8'], ['#FFC94A', '#D8930C', '#FFE08F'], ['#FFDF85', '#E8AC2B', '#FFF0C4']];
export function Coin({ size = 34, tint = 0 }: { size?: number; tint?: number }) {
  const [base, edge, ring] = COIN_TINTS[tint % 3];
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: base, borderWidth: Math.max(1.5, size * 0.06), borderColor: edge, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size * 0.72, height: size * 0.72, borderRadius: size, borderWidth: 1.5, borderColor: ring }} />
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.42, lineHeight: size * 0.56, color: '#94620A' }}>₪</Text>
    </View>
  );
}
