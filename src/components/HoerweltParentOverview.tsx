import React from 'react';
import {Image, NativeModules, Pressable, StyleSheet, Text, View} from 'react-native';
import type {ManagedApp} from '../types/managedApps';
import {elapsedLabel, timeStatus} from '../hoerwelt/launcherModel';
import {useLauncherData} from './HoerweltLauncher';

const status = (value: boolean | undefined, yes: string, no: string) => typeof value !== 'boolean' ? 'Unbekannt' : value ? yes : no;
const category = {hearing: 'Hörzeit', screen: 'Bildschirmzeit', exempt: 'Ausgenommen'};
export default function HoerweltParentOverview({apps, onBonus, appDetails, onEditApp}: {
  apps: ManagedApp[]; onBonus: () => void; appDetails?: boolean; onEditApp?: (pkg: string, area: 'limits' | 'bonus') => void;
}) {
  const data = useLauncherData(appDetails ? apps.map(app => ({...app, showOnHomeScreen: true})) : [], true);
  const [name, setName] = React.useState<string>();
  React.useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => NativeModules.MqttModule.hoerweltDeviceName()).then(value => {
      if (alive && typeof value === 'string') setName(value);
    }).catch(() => {});
    return () => {alive = false;};
  }, []);
  const snapshot = data.state;
  if (appDetails) return <View style={styles.stack}>
    <Text style={styles.title}>App-Zeit und Freigaben</Text>
    {apps.map(app => {
      const pkg = app.packageName;
      const scope = snapshot?.apps.find(item => item.package === pkg);
      const time = timeStatus(scope);
      return <View key={pkg} style={styles.card}>
        <View style={styles.row}>
          {data.icons[pkg] && <Image source={{uri: data.icons[pkg]}} style={styles.icon} accessible={false}/>}
          <Text style={[styles.label, styles.grow]}>{scope?.app || app.displayName || pkg}</Text>
        </View>
        <Text style={styles.text}>{scope?.category ? category[scope.category] : 'Kategorie unbekannt'} · {app.showOnHomeScreen ? 'Auf Startseite' : 'Ausgeblendet'}</Text>
        <Text style={styles.text}>{time.label}{typeof scope?.limit_minutes === 'number' ? ' · App-Limit ' +
          (scope.limit_minutes ? scope.limit_minutes + ' Min.' : 'unbegrenzt') : ''}</Text>
        <View style={styles.row}>
          <Pressable onPress={() => onEditApp?.(pkg, 'limits')} accessibilityRole="button" style={styles.button}><Text style={styles.link}>App-Limit</Text></Pressable>
          <Pressable onPress={() => onEditApp?.(pkg, 'bonus')} accessibilityRole="button" style={styles.button}><Text style={styles.link}>Zusatzzeit / Sperre</Text></Pressable>
        </View>
      </View>;
    })}
  </View>;
  return <View style={styles.card}>
    <Text style={styles.title}>{name || 'Hörwelt'}</Text>
    <Text style={styles.text}>WLAN {status(data.info?.wifi?.isConnected, 'verbunden', 'getrennt')} · Akku {data.info?.battery?.level ?? '–'} %</Text>
    {([['Hörzeit', snapshot?.device], ['Bildschirmzeit', snapshot?.screen]] as const).map(([label, budget]) =>
      <View key={label}><Text style={styles.label}>{label}</Text>
        <Text style={styles.text}>{timeStatus(budget, false).label}{typeof budget?.used_seconds === 'number' ?
          ' · ' + elapsedLabel(budget.used_seconds * 1000, true) + ' genutzt' : ''}</Text></View>)}
    <Text style={styles.text}>Tageslimits: {status(snapshot?.device.limits_enabled, 'aktiv', 'deaktiviert')}</Text>
    <Text style={styles.text}>Medien-App: {snapshot?.player?.app || 'Keine bestätigte Sitzung'}</Text>
    <Text style={styles.text}>Lock Task: {status(snapshot?.lock_task_active, 'aktiv', 'inaktiv')} · Device Owner: {status(snapshot?.device_owner, 'aktiv', 'inaktiv')}</Text>
    <Pressable onPress={onBonus} accessibilityRole="button" style={styles.button}><Text style={styles.link}>Zusatzzeit</Text></Pressable>
  </View>;
}
const styles = StyleSheet.create({
  stack: {gap: 8},
  card: {backgroundColor: '#F1F5F9', borderRadius: 16, borderWidth: 1, borderColor: '#D9E4EF', padding: 14, gap: 5},
  row: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8},
  grow: {flexShrink: 1},
  icon: {width: 35, height: 35},
  title: {fontSize: 20, fontWeight: '700', color: '#1C2C41'},
  label: {fontSize: 15, fontWeight: '700', color: '#1C2C41'},
  text: {color: '#374961'},
  button: {minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 10, backgroundColor: '#DCEAE9', borderRadius: 9},
  link: {color: '#174742', fontWeight: '700'},
});
