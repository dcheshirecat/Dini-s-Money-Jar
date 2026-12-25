import { View } from 'react-native';
import { GoalJar, Scene } from '../art';
import { fmt, goalSaved } from '../data';
import { Press, useCount } from '../motion';
import { useStore } from '../store';
import { C } from '../theme';
import { Button, Card, Empty, Icon, IconButton, T, u } from '../ui';

export function GoalsHero() {
  const { data } = useStore();
  const total = data.goals.filter(g => !g.archived).reduce((t, g) => t + goalSaved(data, g.id), 0);
  const count = useCount(total);
  return (
    <View style={{ alignItems: 'center', paddingBottom: 48, paddingTop: 4 }}>
      <T w="medium" c={C.lilac}>Tucked away</T>
      <T v="hero" w="bold" c="#fff" accessibilityLabel={fmt(total)}>{fmt(count)}</T>
      <T v="small" c={C.lilac}>Across all months</T>
    </View>
  );
}
export function GoalsBody() {
  const { data, open } = useStore();
  const goals = data.goals.filter(g => !g.archived);
  if (!goals.length) {
    return <Card><Empty art={<Scene name="goal" size={150} />} title="What are you dreaming of?" body="Make a jar for a trip, a new phone or a rainy day, and fill it a little at a time." action="Make a goal" onAction={() => open({ type: 'goal' })} /></Card>;
  }
  return (
    <>
      {goals.map((g, i) => {
        const saved = goalSaved(data, g.id);
        const frac = g.target ? saved / g.target : saved > 0 ? 0.55 : 0;
        const done = g.target > 0 && saved >= g.target;
        return (
          <Card key={g.id} i={i}>
            <View style={[u.row, { gap: 16 }]}>
              <GoalJar frac={frac} color={g.color} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={[u.row, { gap: 6 }]}>
                  <Icon name={g.icon} size={20} />
                  <T v="h2" w="semi" style={{ flex: 1 }} numberOfLines={1}>{g.name}</T>
                  <IconButton name="pencil" label={`Edit ${g.name}`} size={34} color={C.muted} onPress={() => open({ type: 'goal', goal: g })} />
                </View>
                <T w="semi">{fmt(saved)}{g.target ? <T c={C.muted}> of {fmt(g.target)}</T> : null}</T>
                <T v="small" w={done ? 'semi' : 'regular'} c={done ? C.green : C.muted}>
                  {done ? 'You did it!' : g.target ? `${Math.floor(frac * 100)}% · ${fmt(g.target - saved)} to go` : 'No target, just growing'}
                </T>
              </View>
            </View>
            <Button kind="soft" icon="plus" label="Put money in" onPress={() => open({ type: 'entry', kind: 'save', category: g.id })} />
          </Card>
        );
      })}
      <Press onPress={() => open({ type: 'goal' })} style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: C.lilac, borderRadius: 26, padding: 18, flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        <Icon name="plus" color={C.violet} /><T w="semi" c={C.violet}>New goal</T>
      </Press>
    </>
  );
}
