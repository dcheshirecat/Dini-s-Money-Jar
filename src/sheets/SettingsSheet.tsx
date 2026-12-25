import { useState } from 'react';
import { View } from 'react-native';
import { AppData, makeBackup, makeCsv, makeMonthlyCsv, monthName, readData, resetMonth } from '../data';
import { canSaveToFolder, pickTextFile, saveToFolder, shareFile } from '../files';
import { Press } from '../motion';
import { useStore } from '../store';
import { C } from '../theme';
import { Icon, Sheet, T, u } from '../ui';

function Row({ icon, title, sub, onPress, danger }: { icon: string; title: string; sub?: string; onPress: () => void; danger?: boolean }) {
  return (
    <Press onPress={onPress} scale={0.98} style={[u.row, { gap: 14, paddingVertical: 6 }]}>
      <View style={{ width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? C.pinkTint : C.violetTint }}>
        <Icon name={icon} color={danger ? C.pinkDeep : C.violet} />
      </View>
      <View style={{ flex: 1 }}>
        <T w="medium" c={danger ? C.pinkDeep : C.ink}>{title}</T>
        {sub && <T v="small" c={C.muted}>{sub}</T>}
      </View>
    </Press>
  );
}

/** Lets the user pick a backup file, checks it, and hands over the data. */
export function useRestore() {
  const { say, ask, today } = useStore();
  return async (apply: (d: AppData) => void, body: (n: number) => string) => {
    try {
      const text = await pickTextFile();
      if (text === null) return;
      let next: AppData;
      try { next = readData(text.replace(/^\ufeff/, ''), today); } catch { say("That file isn't a Money Jar backup. Nothing was changed."); return; }
      ask({ title: 'Restore this backup?', body: body(next.entries.length), action: 'Restore', onYes: () => apply(next) });
    } catch { say("Couldn't open that file. Nothing was changed."); }
  };
}

export function SettingsSheet({ sid }: { sid: number }) {
  const { data, period, open, update, ask, say, today } = useStore();
  const restore = useRestore();
  const [busy, setBusy] = useState(false);
  const name = `money-jar-backup-${today}.json`;
  const run = async (job: () => Promise<unknown>, fail: string) => {
    if (busy) return;
    setBusy(true);
    try { await job(); } catch { say(fail); } finally { setBusy(false); }
  };
  const backup = () => makeBackup(data, new Date().toISOString());
  return (
    <Sheet sid={sid} title="Settings" tall>
      <View style={u.card}>
        <Row icon="target" title={`${monthName(period)} budgets`} sub="Fun budget and regular spending plan" onPress={() => open({ type: 'plan' })} />
        <Row icon="repeat" title="Repeats every month" sub={data.recurring.length ? `${data.recurring.length} set up` : 'Rent, salary, subscriptions'} onPress={() => open({ type: 'recurringList' })} />
        <Row icon="party-popper" title="Fun categories" onPress={() => open({ type: 'categories', kind: 'fun' })} />
        <Row icon="basket" title="Regular categories" onPress={() => open({ type: 'categories', kind: 'reg' })} />
      </View>
      <View style={u.card}>
        <T v="h2" w="semi">Keep it safe</T>
        <T v="small" c={C.muted}>Your jar lives only on this phone. A backup file holds everything, and restores it on a new one.</T>
        <Row icon="tray-arrow-up" title="Send a backup" sub="To Drive, email or a chat" onPress={() => run(() => shareFile(name, backup(), 'application/json'), "Couldn't make the backup file.")} />
        {canSaveToFolder && <Row icon="folder-download-outline" title="Save a backup on this phone" sub="Pick any folder" onPress={() => run(async () => { if (await saveToFolder(name, backup(), 'application/json')) say('Backup saved.'); }, "Couldn't save in that folder. Try another one.")} />}
        <Row icon="tray-arrow-down" title="Restore from a backup" onPress={() => run(() => restore(
          d => update(() => d, 'Backup restored.'),
          n => `It holds ${n} ${n === 1 ? 'entry' : 'entries'}, and replaces the ${data.entries.length} in the app now. You can undo right after.`), "Couldn't open that file.")} />
      </View>
      <View style={u.card}>
        <T v="h2" w="semi">Spreadsheets</T>
        <Row icon="table-large" title="Export every entry" sub="CSV for Excel or Google Sheets" onPress={() => run(() => shareFile(`money-jar-entries-${today}.csv`, makeCsv(data), 'text/csv'), "Couldn't make the spreadsheet.")} />
        <Row icon="calendar-month" title="Export monthly totals" sub="One line per month" onPress={() => run(() => shareFile(`money-jar-months-${today}.csv`, makeMonthlyCsv(data), 'text/csv'), "Couldn't make the spreadsheet.")} />
      </View>
      <View style={u.card}>
        <Row danger icon="restart" title={`Start ${monthName(period)} over`} sub="Clears this month only" onPress={() => ask({
          title: `Start ${monthName(period)} over?`, action: 'Clear it', danger: true,
          body: `This removes every entry in ${monthName(period, true)}, including savings, and its budgets. Repeats whose day has come are added again. You can undo right after.`,
          onYes: () => update(d => resetMonth(d, period), `${monthName(period)} cleared.`),
        })} />
      </View>
    </Sheet>
  );
}
