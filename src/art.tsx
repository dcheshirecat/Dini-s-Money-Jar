import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Coin, motion, ND, useAnim, useLoop } from './motion';
import { C, F } from './theme';

export type Mood = 'sleepy' | 'happy' | 'okay' | 'worried' | 'empty';

const JAR_W = 220, JAR_H = 236;
const PILE = (() => {
  // A settled heap: rows from the floor up, middle coins first, with a little wobble.
  const out: { x: number; y: number; bill: boolean; tint: number; rot: number }[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let row = 0; row < 7; row++) {
    const n = row === 0 ? 6 : row % 2 ? 7 : 6;
    const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 28).sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const x of xs) out.push({ x: x + rnd() * 7, y: 6 + row * 23 + rnd() * 6, bill: out.length % 9 === 5, tint: Math.floor((rnd() + 0.5) * 3), rot: rnd() * 34 });
  }
  return out;
})();

function PileItem({ item, shown, delay }: { item: (typeof PILE)[number]; shown: boolean; delay: number }) {
  const v = useAnim(motion.reduced && shown ? 1 : 0);
  useEffect(() => {
    if (motion.reduced) { v.setValue(shown ? 1 : 0); return; }
    const a = shown
      ? Animated.timing(v, { toValue: 1, duration: 620, delay, easing: Easing.bounce, useNativeDriver: ND })
      : Animated.timing(v, { toValue: 0, duration: 520, delay, easing: Easing.in(Easing.back(1.6)), useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [shown, delay, v]);
  const w = item.bill ? 52 : 34;
  return (
    <Animated.View style={{
      position: 'absolute', bottom: item.y, left: (JAR_W - 12) / 2 + item.x - w / 2,
      opacity: v.interpolate({ inputRange: [0, 0.02, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-250, 0] }) }, { rotate: `${item.rot}deg` }],
    }}>
      {item.bill
        ? <View style={art.bill}><View style={art.billSeal}><Text style={art.billText}>₪</Text></View></View>
        : <Coin size={34} tint={item.tint} />}
    </Animated.View>
  );
}

function Face({ mood }: { mood: Mood }) {
  const blink = useAnim(1);
  useEffect(() => {
    if (motion.reduced || mood === 'sleepy') return;
    const shut = (toValue: number) => Animated.timing(blink, { toValue, duration: 80, useNativeDriver: ND });
    const a = Animated.loop(Animated.sequence([Animated.delay(2600), shut(0.1), shut(1), Animated.delay(180), shut(0.1), shut(1), Animated.delay(1500)]));
    a.start();
    return () => a.stop();
  }, [blink, mood]);
  const mouth = {
    sleepy: 'M46 45 Q50 48 54 45', happy: 'M38 40 Q50 58 62 40 Z', okay: 'M42 43 Q50 50 58 43',
    worried: 'M42 48 Q46 43 50 47 Q54 51 58 46', empty: 'M50 47 m-5 0 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0',
  }[mood];
  const line = { stroke: C.ink, strokeWidth: 3, strokeLinecap: 'round' as const, fill: 'none' };
  return (
    <View style={{ width: 112, height: 78 }}>
      <Svg width={112} height={78} viewBox="0 0 100 70">
        <Path d="M8 14 Q50 2 92 14 Q98 35 92 57 Q50 69 8 57 Q2 35 8 14 Z" fill="#FFF8EA" stroke="#F0DDB8" strokeWidth={2} />
        <Ellipse cx={24} cy={42} rx={7} ry={4.5} fill="#FFB3C6" />
        <Ellipse cx={76} cy={42} rx={7} ry={4.5} fill="#FFB3C6" />
        <Path d={mouth} {...line} fill={mood === 'happy' ? '#D42F68' : mood === 'empty' ? C.ink : 'none'} strokeLinejoin="round" />
        {(mood === 'worried' || mood === 'empty') && <><Path d="M27 20 L36 17" {...line} /><Path d="M73 20 L64 17" {...line} /></>}
        {mood === 'sleepy' && <><Path d="M27 32 Q33 37 39 32" {...line} /><Path d="M61 32 Q67 37 73 32" {...line} /></>}
      </Svg>
      {mood !== 'sleepy' && (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: -4 }, { scaleY: blink }] }]}>
          <Svg width={112} height={78} viewBox="0 -3.6 100 70">
            {[33, 67].map(x => <G key={x}><Ellipse cx={x} cy={31} rx={5} ry={6.5} fill={C.ink} /><Circle cx={x + 1.8} cy={28.5} r={2} fill="#fff" /></G>)}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

/** The jar itself: coins inside track how much fun money is left. Tap it and it hops. */
export function JarBuddy({ frac, mood, onPress, label }: { frac: number; mood: Mood; onPress?: () => void; label: string }) {
  const count = frac <= 0 ? 0 : Math.max(1, Math.round(Math.min(1, frac) * PILE.length));
  const prev = useRef(0);
  const before = prev.current;
  useEffect(() => { prev.current = count; }, [count]);
  const lid = useAnim(0), hop = useAnim(0);
  const breathe = useLoop(1900);
  useEffect(() => {
    if (motion.reduced) return;
    Animated.sequence([
      Animated.timing(lid, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: ND }),
      Animated.delay(before === 0 ? 1100 : 500),
      Animated.spring(lid, { toValue: 0, friction: 4, tension: 90, useNativeDriver: ND }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, lid]);
  const jump = () => {
    onPress?.();
    if (motion.reduced) return;
    hop.setValue(0);
    Animated.timing(hop, { toValue: 1, duration: 620, easing: Easing.linear, useNativeDriver: ND }).start();
  };
  return (
    <Pressable onPress={jump} accessibilityRole="image" accessibilityLabel={label} style={{ width: JAR_W + 60, height: JAR_H + 58, alignItems: 'center' }}>
      <Animated.View style={{
        width: JAR_W + 60, alignItems: 'center',
        transform: [
          { translateY: hop.interpolate({ inputRange: [0, 0.15, 0.45, 0.75, 0.88, 1], outputRange: [0, 6, -26, 4, -3, 0] }) },
          { rotate: hop.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: ['0deg', '-5deg', '5deg', '0deg'] }) },
          { scaleY: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.012] }) },
        ],
      }}>
        {/* arms and feet sit behind the glass */}
        <Svg width={JAR_W + 60} height={JAR_H + 58} style={StyleSheet.absoluteFill}>
          <Path d="M36 186 Q8 196 12 170" stroke={C.lilac} strokeWidth={11} strokeLinecap="round" fill="none" />
          <Path d={mood === 'happy' ? 'M244 180 Q274 168 268 138' : 'M244 186 Q272 196 268 170'} stroke={C.lilac} strokeWidth={11} strokeLinecap="round" fill="none" />
          <Ellipse cx={104} cy={284} rx={24} ry={9} fill={C.lilac} />
          <Ellipse cx={176} cy={284} rx={24} ry={9} fill={C.lilac} />
        </Svg>
        <Animated.View style={{ zIndex: 2, transform: [
          { translateY: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -20] }) },
          { translateX: lid.interpolate({ inputRange: [0, 1], outputRange: [0, 26] }) },
          { rotate: lid.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '18deg'] }) }] }}>
          <Svg width={176} height={40} viewBox="0 0 176 40">
            <Rect x={62} y={0} width={52} height={14} rx={7} fill={C.pinkDeep} />
            <Rect x={4} y={9} width={168} height={27} rx={12} fill={C.pink} />
            <Rect x={14} y={14} width={90} height={5} rx={2.5} fill="#FF9DBC" />
            <Rect x={4} y={27} width={168} height={9} rx={4.5} fill={C.pinkDeep} />
          </Svg>
        </Animated.View>
        <View style={art.glass}>
          <View style={StyleSheet.absoluteFill}>
            {PILE.map((item, i) => (
              <PileItem key={i} item={item} shown={i < count} delay={i < count ? Math.max(0, i - before) * 24 : Math.max(0, before - 1 - i) * 45} />
            ))}
          </View>
          {count === 0 && mood === 'empty' && (
            <Svg width={90} height={90} style={{ position: 'absolute', top: 0, left: 0 }}>
              <Path d="M0 30 L58 6 M0 0 L52 52 M0 78 L20 0 M14 0 Q16 18 0 24 M34 0 Q34 32 0 48 M56 0 Q54 52 0 74" stroke="rgba(255,255,255,0.55)" strokeWidth={1.6} fill="none" />
            </Svg>
          )}
          <Svg width={JAR_W - 12} height={JAR_H - 12} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d="M20 46 Q14 100 18 158" stroke="rgba(255,255,255,0.75)" strokeWidth={9} strokeLinecap="round" fill="none" />
            <Circle cx={20} cy={180} r={4.5} fill="rgba(255,255,255,0.75)" />
            <Path d="M190 60 Q194 90 191 120" stroke="rgba(255,255,255,0.35)" strokeWidth={5} strokeLinecap="round" fill="none" />
          </Svg>
          <View style={art.face}><Face mood={mood} /></View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

function Twinkle({ x, y, r, ms, delay }: { x: `${number}%`; y: number; r: number; ms: number; delay: number }) {
  const v = useLoop(ms, delay);
  return (
    <Animated.View style={{ position: 'absolute', left: x, top: y, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.1] }) }] }}>
      <Svg width={r * 2} height={r * 2} viewBox="0 0 20 20"><Path d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0 Z" fill={C.gold} /></Svg>
    </Animated.View>
  );
}
/** Night-sky backdrop behind the jar. */
export function Sky() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 400 460" preserveAspectRatio="xMidYMax slice" style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#5A37A3" stopOpacity="0" /><Stop offset="1" stopColor="#7B52CC" stopOpacity="0.75" /></LinearGradient></Defs>
        <Rect x={0} y={120} width={400} height={340} fill="url(#glow)" />
        <Path d="M-10 460 V392 Q70 330 160 380 Q250 330 410 388 V460 Z" fill="#3B2171" />
        <Path d="M-10 460 V424 Q110 376 220 416 Q320 386 410 422 V460 Z" fill="#4D2F8C" />
      </Svg>
      <Twinkle x="9%" y={74} r={8} ms={1300} delay={0} />
      <Twinkle x="84%" y={56} r={10} ms={1700} delay={500} />
      <Twinkle x="91%" y={176} r={6} ms={1200} delay={900} />
      <Twinkle x="5%" y={206} r={6} ms={1900} delay={300} />
      <Twinkle x="20%" y={128} r={4} ms={1500} delay={1100} />
      <Twinkle x="76%" y={120} r={4} ms={1400} delay={200} />
    </View>
  );
}

/** Small jar for a savings goal, filled with gently rocking liquid. */
export function GoalJar({ frac, color, size = 84 }: { frac: number; color: string; size?: number }) {
  const rise = useAnim(0), wave = useAnim(0);
  const to = Math.max(0, Math.min(1, frac));
  useEffect(() => {
    if (motion.reduced) { rise.setValue(to); return; }
    Animated.spring(rise, { toValue: to, friction: 7, tension: 22, useNativeDriver: ND }).start();
  }, [rise, to]);
  useEffect(() => {
    if (motion.reduced) return;
    const a = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: ND }));
    a.start();
    return () => a.stop();
  }, [wave]);
  const w = size, h = size * 1.02, inner = h - 6;
  return (
    <View style={{ width: w, alignItems: 'center' }}>
      <View style={{ width: w * 0.72, height: 9, borderRadius: 5, backgroundColor: C.pink, zIndex: 2, marginBottom: -2 }} />
      <View style={{ width: w, height: h, borderWidth: 3, borderColor: C.lilac, borderRadius: w * 0.27, overflow: 'hidden', backgroundColor: C.tint }}>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, height: inner + 10, transform: [
          { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [inner + 8, 6], extrapolateLeft: 'clamp' }) },
          { translateX: wave.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }}>
          <Svg width={w * 2} height={inner + 10} viewBox="0 0 200 110" preserveAspectRatio="none">
            <Path d="M0 8 Q25 -4 50 8 T100 8 T150 8 T200 8 V110 H0 Z" fill={color} />
          </Svg>
        </Animated.View>
        <View style={{ position: 'absolute', left: 8, top: 14, width: 5, height: h * 0.42, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.75)' }} />
      </View>
    </View>
  );
}

export function JarIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={6} y={2} width={12} height={4} rx={1.8} fill={color} />
      <Path d="M7 7 H17 Q20.5 8.5 20.5 12 V18 Q20.5 22 16.5 22 H7.5 Q3.5 22 3.5 18 V12 Q3.5 8.5 7 7 Z" fill={color} />
      <Circle cx={9} cy={14} r={1.3} fill={C.plumDeep} /><Circle cx={15} cy={14} r={1.3} fill={C.plumDeep} />
      <Path d="M10 17 Q12 18.8 14 17" stroke={C.plumDeep} strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** Line-up of little scenes for empty lists. */
export function Scene({ name, size = 130 }: { name: 'receipt' | 'goal' | 'calendar' | 'repeat' | 'broken'; size?: number }) {
  const v = useLoop(1700);
  const art = {
    receipt: <>
      <Path d="M38 18 H88 V100 L80 94 L71 100 L63 94 L55 100 L46 94 L38 100 Z" fill="#fff" stroke={C.lilac} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M48 34 H78 M48 46 H70 M48 58 H74" stroke={C.line} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={56} cy={74} r={2.5} fill={C.ink} /><Circle cx={70} cy={74} r={2.5} fill={C.ink} /><Path d="M59 80 Q63 84 67 80" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Circle cx={98} cy={84} r={13} fill={C.gold} stroke="#E3A21A" strokeWidth={2.5} />
    </>,
    goal: <>
      <Path d="M14 104 Q40 60 66 88 Q86 52 116 104 Z" fill={C.violetTint} />
      <Path d="M80 24 V84" stroke={C.ink} strokeWidth={4} strokeLinecap="round" /><Path d="M82 26 Q96 18 110 28 Q100 34 110 46 Q96 38 82 48 Z" fill={C.pink} />
      <Circle cx={36} cy={82} r={14} fill={C.gold} stroke="#E3A21A" strokeWidth={2.5} /><Circle cx={31} cy={80} r={2} fill={C.ink} /><Circle cx={41} cy={80} r={2} fill={C.ink} /><Path d="M33 86 Q36 89 39 86" stroke={C.ink} strokeWidth={2} strokeLinecap="round" fill="none" />
    </>,
    calendar: <>
      <Rect x={24} y={26} width={80} height={74} rx={14} fill="#fff" stroke={C.lilac} strokeWidth={3} /><Path d="M24 48 V40 Q24 26 38 26 H90 Q104 26 104 40 V48 Z" fill={C.pink} />
      <Path d="M44 18 V32 M84 18 V32" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      <Path d="M48 68 Q53 73 58 68 M70 68 Q75 73 80 68" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" fill="none" /><Path d="M60 82 Q64 86 68 82" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </>,
    repeat: <>
      <Path d="M30 64 A34 34 0 0 1 92 44" stroke={C.violet} strokeWidth={8} strokeLinecap="round" fill="none" /><Path d="M98 30 L96 52 L76 44 Z" fill={C.violet} />
      <Path d="M98 64 A34 34 0 0 1 36 84" stroke={C.pink} strokeWidth={8} strokeLinecap="round" fill="none" /><Path d="M30 98 L32 76 L52 84 Z" fill={C.pink} />
      <Circle cx={64} cy={64} r={15} fill={C.gold} stroke="#E3A21A" strokeWidth={2.5} />
    </>,
    broken: <>
      <Rect x={38} y={16} width={52} height={12} rx={6} fill={C.pink} /><Rect x={30} y={28} width={68} height={76} rx={20} fill="rgba(255,255,255,0.18)" stroke={C.lilac} strokeWidth={4} />
      <Path d="M62 28 L56 44 L68 54 L60 68" stroke="#fff" strokeWidth={3} strokeLinejoin="round" fill="none" />
      <Circle cx={52} cy={76} r={3} fill="#fff" /><Circle cx={76} cy={76} r={3} fill="#fff" /><Path d="M58 90 Q64 84 70 90" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" />
    </>,
  }[name];
  return (
    <Animated.View style={{ alignSelf: 'center', transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-1.5deg', '1.5deg'] }) }] }}>
      <Svg width={size} height={size * 0.9} viewBox="0 6 128 106">{art}</Svg>
    </Animated.View>
  );
}

/** Opening screen: coins rain into the jar. */
export function Intro() {
  const [frac, setFrac] = useState(0);
  useEffect(() => { const t = setTimeout(() => setFrac(0.6), 60); return () => clearTimeout(t); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.plum, alignItems: 'center', justifyContent: 'center' }}>
      <Sky />
      <JarBuddy frac={frac} mood="happy" label="Money jar filling with coins" />
      <Text style={{ fontFamily: F.bold, fontSize: 30, color: '#fff', marginTop: 18 }}>Dini&apos;s Money Jar</Text>
    </View>
  );
}

const art = StyleSheet.create({
  glass: { width: JAR_W, height: JAR_H, marginTop: -6, borderWidth: 6, borderColor: C.lilac, borderTopLeftRadius: 46, borderTopRightRadius: 46, borderBottomLeftRadius: 62, borderBottomRightRadius: 62, overflow: 'hidden', backgroundColor: 'rgba(214,226,255,0.2)' },
  face: { position: 'absolute', left: 0, right: 0, top: 96, alignItems: 'center' },
  bill: { width: 52, height: 28, borderRadius: 6, backgroundColor: '#A8E6B8', borderWidth: 2, borderColor: '#4FA868', alignItems: 'center', justifyContent: 'center' },
  billSeal: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#D9F7E0', alignItems: 'center', justifyContent: 'center' },
  billText: { fontFamily: F.bold, fontSize: 11, lineHeight: 15, color: C.green },
});
