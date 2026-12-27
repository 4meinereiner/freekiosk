import React, {useEffect, useState} from 'react';
import {Alert, AppState, Button, NativeModules, StyleSheet, Switch, Text, TextInput, View} from 'react-native';
import {hasSecurePin} from '../utils/secureStorage';
import {timeStatus, type TimeScope} from '../hoerwelt/launcherModel';

export type ParentsView = 'today' | 'limits' | 'bonus' | 'schedule' | 'feedback' | 'diagnosis';
const categories = {hearing: 'Hörzeit', screen: 'Bildschirmzeit', exempt: 'Ausgenommen'} as const;
type Scope = TimeScope & {package: string; app: string; limit_minutes: number; used_seconds: number;
  weekly_limits?: string; bonus_minutes: number; grant_seconds: number; blocked: boolean; device_locked?: boolean; deducted_seconds?: number; schedule: string; travel_until: string; revision: number};
type Snapshot = {device: Scope & {limits_enabled: boolean}; screen: Scope; apps: Scope[];
  foreground: {package: string | null; source: string; reliable: boolean; interactive: boolean; locked: boolean;
    accessibility: boolean; usage_access: boolean; last_confirmed_app: string | null;
    observed_app?: string | null; requested_app?: string | null; windows?: string[];
    return_history?: {at: number; app: string | null; reason: string; source: string; duration: number;
      observed_app?: string | null; requested_app?: string | null; windows?: string[]; kind?: string}[];
    last_exit_reason: string | null; last_exit_source?: string | null;
    last_start_block_reason?: string | null; fallback_failed: string[]};
  day: string; permission: boolean; monitor_running: boolean; mqtt_connected: boolean; mqtt_topic: string;
  last_command: string; gap_seconds: number; overlay: boolean; overlay_permission: boolean; speech: boolean; thresholds: string};

export default function HoerweltParentsSection({view, isAuthorized, initialPackage}: {view: ParentsView; isAuthorized: () => boolean; initialPackage?: string}) {
  const [permitted, setPermitted] = useState<boolean | null>(null);
  const [data, setData] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState(initialPackage ?? '');
  const [limit, setLimit] = useState('');
  const [schedule, setSchedule] = useState('off');
  const [weekly, setWeekly] = useState('-,-,-,-,-,-,-');
  const [travel, setTravel] = useState('off');
  const [busy, setBusy] = useState(false);
  const native = NativeModules.MqttModule;
  const scope = selected === '@screen' ? data?.screen : selected ? data?.apps.find(app => app.package === selected) : data?.device;
  const active = permitted === true && isAuthorized();
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (!alive || !isAuthorized() || AppState.currentState === 'background') return;
      try {
        const pin = await hasSecurePin();
        if (!alive) return;
        setPermitted(pin);
        if (!pin) return;
        const result = JSON.parse(await native.hoerweltSnapshot()) as Snapshot;
        if (alive && isAuthorized()) setData(result);
      } catch {
        if (alive) setData(null);
      }
    };
    poll();
    const timer = setInterval(poll, 3500);
    return () => {alive = false; clearInterval(timer);};
  }, [native]);
  useEffect(() => {
    if (!scope) return;
    setLimit(String(scope.limit_minutes));
    setSchedule(scope.schedule);
    setWeekly(scope.weekly_limits ?? '-,-,-,-,-,-,-');
    setTravel(scope.travel_until);
  }, [selected, scope?.revision, scope?.limit_minutes, scope?.schedule, scope?.weekly_limits, scope?.travel_until]);

  const refresh = async () => {
    const next = JSON.parse(await native.hoerweltSnapshot()) as Snapshot;
    if (isAuthorized()) setData(next);
  };
  const change = async (action: string, value: string) => {
    const whole = action === 'limits_enabled' || action === 'device_lock';
    const target = whole ? data?.device : scope;
    if (!active || !target || busy) return;
    const targetId = whole ? '' : selected;
    setBusy(true);
    try {
      const result = JSON.parse(await native.hoerweltLocalPolicy(JSON.stringify({
        action, value, revision: target.revision,
        scope: targetId === '@screen' ? 'screen' : targetId ? 'app' : 'device',
        package: targetId,
      })));
      await refresh();
      if (!result.executed) {
        const message = result.error === 'media_support_unconfirmed'
          ? 'Spiele zuerst etwas in dieser App ab, damit Hörwelt die Mediensitzung erkennen kann.' : String(result.error);
        Alert.alert('Regel nicht geändert', message);
      }
    } catch { Alert.alert('Hörwelt', 'Änderung konnte nicht bestätigt werden.'); }
    finally { setBusy(false); }
  };
  const feedback = async (params: object) => {
    if (!active || busy) return;
    setBusy(true);
    try {
      const result = JSON.parse(await native.hoerweltLocalFeedback(JSON.stringify(params)));
      await refresh();
      if (!result.executed) Alert.alert('Änderung fehlgeschlagen');
    } catch { Alert.alert('Änderung fehlgeschlagen'); }
    finally { setBusy(false); }
  };
  if (!active) return <Text>{permitted === false ? 'Bitte zuerst einen Eltern-PIN einrichten.' : 'Zeitregeln werden geladen …'}</Text>;
  if (!data) return <Text>Die native Zeitverwaltung antwortet gerade nicht.</Text>;
  if (view === 'today') return <View style={styles.box}>
    <Text style={styles.title}>{data.day}</Text>
    {[data.device, data.screen, ...data.apps].map((s, i) => <Text style={styles.text} key={s.package || s.app}>
      {s.app} · {Math.floor(s.used_seconds / 60)} Min. {s.used_seconds % 60} Sek. · {timeStatus(s, i >= 2).label}
    </Text>)}
  </View>;
  if (view === 'diagnosis') return <View style={styles.box}>
    <Text style={styles.text}>Zeitmonitor {data.monitor_running ? 'aktiv' : 'aus'} · Medienzugriff {data.permission ? 'aktiv' : 'fehlt'}</Text>
    <Text style={styles.text}>Vordergrund {data.foreground.package ?? '–'} · {data.foreground.source} · {data.foreground.reliable ? 'bestätigt' : 'unbestätigt'}</Text>
    <Text style={styles.text}>Display {data.foreground.interactive ? 'an' : 'aus'} · {data.foreground.locked ? 'gesperrt' : 'entsperrt'} · Accessibility {data.foreground.accessibility ? 'aktiv' : 'fehlt'} · Nutzungszugriff {data.foreground.usage_access ? 'aktiv' : 'fehlt'}</Text>
    <Text style={styles.text}>Letzte bestätigte App {data.foreground.last_confirmed_app ?? '–'} · Letzte Rückkehr {data.foreground.last_exit_reason ?? '–'}{data.foreground.last_exit_source ? ' (' + data.foreground.last_exit_source + ')' : ''}</Text>
    <Text style={styles.text}>Letzte Startablehnung {data.foreground.last_start_block_reason ?? '–'}</Text>
    {!!data.foreground.windows?.length && <Text style={styles.text}>Fenster: {data.foreground.windows.join('\n')}</Text>}
    {!!data.foreground.return_history?.length && <Text style={[styles.text, {fontWeight: '700'}]}>Letzte Sperren und Rückholversuche · zuletzt bestätigte App</Text>}
    {data.foreground.return_history?.map((item, index) => (
      <View key={String(item.at) + '-' + index} style={{paddingVertical: 6}}>
        <Text style={styles.text}>{new Date(item.at).toLocaleString('de-DE')} · {item.kind === 'start_block' ? 'Start abgelehnt' : 'Rückholung'} · {item.app ?? 'unbekannt'}</Text>
        <Text style={styles.text}>{item.reason === 'foreground_unconfirmed' ? 'App nicht erkannt' : item.reason === 'multiple_windows' ? 'Mehrere Fenster' : item.reason} · {item.source}{item.duration > 0 ? ' · ' + (item.duration / 1000).toFixed(1) + ' s' : ''}</Text>
        {(item.observed_app !== undefined || item.requested_app !== undefined) &&
          <Text style={styles.text}>Erkannt: {item.observed_app ?? '–'} · Startziel: {item.requested_app ?? '–'}</Text>}
        {!!item.windows?.length && <Text style={styles.text}>{item.windows.join('\n')}</Text>}
      </View>
    ))}
    {data.foreground.fallback_failed.length > 0 && <Text style={styles.text}>Android-Sperre fehlgeschlagen für {data.foreground.fallback_failed.join(', ')}</Text>}
    <Text style={styles.text}>MQTT {data.mqtt_connected ? 'verbunden' : 'offline'} · {data.mqtt_topic || '–'} · Letzter Befehl {data.last_command || '–'}</Text>
    <Text style={styles.text}>Unbestätigte Wiedergabe heute {data.gap_seconds} s</Text>
  </View>;
  if (view === 'feedback') return <View style={styles.box}>
    <View style={styles.toggle}><Text style={styles.text}>Restzeitleiste</Text><Switch disabled={busy} value={data.overlay} onValueChange={overlay => feedback({overlay})}/></View>
    {!data.overlay_permission && <Button title="Overlay-Berechtigung erteilen" onPress={() => {
      if (isAuthorized()) native.hoerweltOverlayPermission().catch(() => Alert.alert('Berechtigung nicht verfügbar'));
    }}/>}
    <View style={styles.toggle}><Text style={styles.text}>Sprachwarnungen</Text><Switch disabled={busy} value={data.speech} onValueChange={speech => feedback({speech})}/></View>
    {data.speech && [15,10,5,2,1,0].map(minute => {
      const key = String(minute);
      const values = data.thresholds.split(',').filter(Boolean);
      return <View key={key} style={styles.toggle}>
        <Text style={styles.text}>{minute ? minute + ' Min.' : 'Hörzeit beendet'}</Text>
        <Switch disabled={busy} value={values.includes(key)} onValueChange={value => feedback({
          thresholds: (value ? [...values, key] : values.filter(v => v !== key)).join(','),
        })}/>
      </View>;
    })}
  </View>;

  const choices = [{id: '', label: 'Hörzeit'}, {id: '@screen', label: 'Bildschirmzeit'},
    ...data.apps.map(app => ({id: app.package, label: app.app}))];
  return <View style={styles.box}>
    <View style={styles.buttons}>{choices.map(choice =>
      <Button key={choice.id} disabled={busy || selected === choice.id} title={choice.label} onPress={() => setSelected(choice.id)}/>)}</View>
    {view === 'limits' && <View style={styles.toggle}>
      <Text style={styles.text}>Tageslimits aktiv</Text>
      <Switch disabled={busy} value={data.device.limits_enabled} onValueChange={v => change('limits_enabled', v ? 'ON' : 'OFF')}/>
    </View>}
    {view === 'bonus' && typeof data.device.device_locked === 'boolean' &&
      <Button title={data.device.device_locked ? 'Handy freigeben' : 'Handy komplett sperren'} disabled={busy}
        onPress={() => change('device_lock', data.device.device_locked ? 'OFF' : 'ON')}/>}
    {scope && <>
      <Text style={styles.title}>{scope.app}</Text>
      <Text style={styles.text}>{timeStatus(scope, !!scope.category).label}</Text>
      {view === 'limits' && <>
        {scope.category && <View style={styles.buttons}>{Object.entries(categories).map(([id, label]) =>
          <Button key={id} title={label} disabled={busy || scope.category === id} onPress={() => change('category', id)}/>)}</View>}
        <Text style={styles.text}>Tageslimit in Minuten (0 = unbegrenzt)</Text>
        <TextInput style={styles.input} value={limit} onChangeText={setLimit} keyboardType="number-pad"/>
        <Button title="Tageslimit speichern" onPress={() => change('limit_minutes', limit)} disabled={busy}/>
      </>}
      {view === 'bonus' && <>
        <Text style={styles.text}>Zusatz heute {scope.bonus_minutes} Min. · Schnellfreigabe {Math.ceil(scope.grant_seconds / 60)} Min.</Text>
        <View style={styles.buttons}>{[15,30,60,120].map(n => <Button key={n} title={'+' + n + ' Min.'} onPress={() => change('bonus_add', String(n))} disabled={busy}/>)}</View>
        <Text style={styles.text}>Zeitabzug heute: {Math.round((scope.deducted_seconds ?? 0) / 60 * 10) / 10} Min.</Text>
        <View style={styles.buttons}>{[5,15,30].map(n => <Button key={n} title={'−' + n + ' Min.'} onPress={() => change('bonus_subtract', String(n))} disabled={busy}/>)}</View>
        <Button title="Zusatzzeit zurücksetzen" onPress={() => change('bonus_minutes', '0')} disabled={busy}/>
        {selected !== '@screen' && <Button title={scope.blocked ? 'Manuelle Sperre aufheben' : 'Manuell sperren'}
          onPress={() => change('blocked', scope.blocked ? 'OFF' : 'ON')} disabled={busy}/>}
      </>}
      {view === 'schedule' && <>
        <Text style={styles.text}>Wochenplan mit 1=Mo bis 7=So. Erlaubte Fenster mit Semikolon trennen. Über Mitternacht aufteilen. off = aus.</Text>
        <TextInput style={styles.input} value={schedule} onChangeText={setSchedule} autoCapitalize="none" multiline placeholder="1@07:00-20:00"/>
        <Text style={styles.text}>Tageslimits Mo–So, mit Komma getrennt. 0 unbegrenzt, Bindestrich übernimmt das Tageslimit.</Text>
        <TextInput style={styles.input} value={weekly} onChangeText={setWeekly} autoCapitalize="none" maxLength={70}/>
        <Button title="Wochenplan speichern" onPress={() => change('week_profile', weekly + '|' + schedule)} disabled={busy}/>
        <Text style={styles.text}>Reisemodus bis einschließlich JJJJ-MM-TT, off = aus</Text>
        <TextInput style={styles.input} value={travel} onChangeText={setTravel} autoCapitalize="none"/>
        <View style={styles.buttons}>
          <Button title="Datum speichern" onPress={() => change('travel_until', travel)} disabled={busy}/>
          <Button title="Nur heute" onPress={() => change('travel_until', data.day)} disabled={busy}/>
          <Button title="Beenden" onPress={() => change('travel_until', 'off')} disabled={busy}/>
        </View>
      </>}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  box: {padding: 12, marginVertical: 8, borderRadius: 10, gap: 8, backgroundColor: '#182536'},
  title: {fontSize: 18, fontWeight: '700', color: '#fff'},
  text: {fontSize: 14, color: '#E5EDF5'},
  input: {borderWidth: 1, borderColor: '#8293A6', borderRadius: 6, color: '#fff', padding: 8},
  buttons: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  toggle: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8},
});
