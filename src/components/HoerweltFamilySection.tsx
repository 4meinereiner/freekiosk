import React, {useEffect, useRef, useState} from 'react';
import {AppState, Alert, Button, NativeModules, StyleSheet, Switch, Text, View} from 'react-native';
import {hasSecurePin} from '../utils/secureStorage';
import {StorageService} from '../utils/storage';
import {createManagedApp, TEAMS_PACKAGE, type ManagedApp} from '../types/managedApps';
import {timeStatus, type TimeScope} from '../hoerwelt/launcherModel';

type TeamsStatus = {
  installed: boolean; enabled: boolean; launchable: boolean; supervised: boolean;
  install_source?: 'google_play' | 'other' | 'unknown';
  signature_status?: 'verified' | 'mismatch' | 'reference_missing' | 'unavailable';
  supported_install_verified?: boolean;
  push_status?: 'untested';
  pilot_install_block?: string | null;
  microphone?: boolean | null; camera?: boolean | null; notifications?: boolean | null;
  battery_exempt?: boolean | null;
};
type Snapshot = {teams?: TeamsStatus; apps?: (TimeScope & {revision?: number})[]};
type Props = {
  apps: ManagedApp[]; isAuthorized: () => boolean; onTeamsChange: (app?: ManagedApp) => void;
  openPolicy: (area: 'limits' | 'schedule' | 'bonus') => void;
};
const flag = (value?: boolean | null) => value === true ? 'Ja' : value === false ? 'Nein' : 'Unbekannt';

const sourceLabels = {google_play: 'Google Play gemeldet', other: 'Andere Quelle gemeldet', unknown: 'Unbekannt'};
const signatureLabels = {verified: 'Nachgewiesen', mismatch: 'Zertifikat weicht ab',
  reference_missing: 'Vertrauenswürdige Referenz fehlt', unavailable: 'Nicht ermittelbar'};
const installBlockLabels: Record<string, string> = {
  teams_unavailable: 'Teams fehlt, ist deaktiviert oder hat keinen App-Startpunkt.',
  teams_source_unconfirmed: 'Unterstützte Installationsquelle nicht bestätigt.',
  teams_signature_unconfirmed: 'Microsoft-App-Signatur nicht bestätigt.',
};

export default function HoerweltFamilySection({apps, isAuthorized, onTeamsChange, openPolicy}: Props) {
  const [pilot, setPilot] = useState<Snapshot | null>(null);
  const [pin, setPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const native = NativeModules.MqttModule;
  const entry = apps.find(item => item.packageName === TEAMS_PACKAGE);
  const data = pilot?.teams;
  const scope = pilot?.apps?.find(item => item.package === TEAMS_PACKAGE);
  const refresh = async () => {
    const next = JSON.parse(await native.hoerweltSnapshot()) as Snapshot;
    if (mounted.current && isAuthorized()) setPilot(next);
  };
  useEffect(() => {
    mounted.current = true;
    const poll = async () => {
      if (!mounted.current || !isAuthorized() || AppState.currentState === 'background') return;
      try {
        const exists = await hasSecurePin();
        if (mounted.current) setPin(exists);
        if (exists && mounted.current) await refresh();
      } catch {
        if (mounted.current) setPilot(null);
      }
    };
    void poll();
    const timer = setInterval(poll, 3000);
    return () => {mounted.current = false; clearInterval(timer);};
  }, [native]);

  const action = async (operation: () => Promise<void>) => {
    if (!pin || !isAuthorized() || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await operation();
      await refresh();
    } catch (error) {
      Alert.alert('Familienkommunikation', error instanceof Error ? error.message : 'Änderung nicht bestätigt.');
    } finally {inFlight.current = false; if (mounted.current) setBusy(false);}
  };
  const setWindow = async (enabled: boolean) => {
    const result = JSON.parse(await native.hoerweltTeamsPilot(enabled));
    if (!result.executed) {
      if (installBlockLabels[result.error]) throw new Error(installBlockLabels[result.error]);
      if (result.error === 'kiosk_revoke_failed') throw new Error('Android hat die Freigabe nicht bestätigt widerrufen. Gerät in Elternhand behalten.');
      throw new Error('Android oder eine Zeitregel hat die Testfreigabe abgelehnt (' + result.error + ').');
    }
  };
  const save = async (next?: ManagedApp) => {
    if (!next) await setWindow(false);
    await StorageService.saveFamilyApp(next);
    onTeamsChange(next);
  };
  if (!isAuthorized()) return null;

  return <View style={styles.section}>
    <Text style={styles.heading}>Microsoft Teams · Telefon</Text>
    <Text style={styles.note}>Nur beaufsichtigter Test. Hörwelt kann Kontakte und Funktionen innerhalb von Teams nicht beschränken.</Text>
    {!pin && <Text>Ein eingerichteter Eltern-PIN ist erforderlich.</Text>}
    <View style={styles.row}><Text style={styles.label}>Teams für Hörwelt einrichten</Text>
      <Switch accessibilityLabel="Teams für Hörwelt einrichten" disabled={!pin || busy}
        value={!!entry} onValueChange={value => void action(() => save(value ? createManagedApp(TEAMS_PACKAGE, 'Telefon') : undefined))}/>
    </View>
    <View style={styles.row}><Text style={styles.label}>Telefon-Kachel auf Startseite</Text>
      <Switch accessibilityLabel="Telefon-Kachel auf Startseite" disabled={!pin || busy || !entry}
        value={entry?.showOnHomeScreen === true}
        onValueChange={value => void action(() => save(createManagedApp(TEAMS_PACKAGE, 'Telefon', {showOnHomeScreen: value})))}/>
    </View>
    <Text>Installiert: {flag(data?.installed)} · Startfähig: {flag(data?.launchable)}</Text>
    <Text>Installationsquelle: {data?.install_source ? sourceLabels[data.install_source] : 'Unbekannt'}</Text>
    <Text>Microsoft-App-Signatur: {data?.signature_status ? signatureLabels[data.signature_status] : 'Unbekannt'}</Text>
    <Text>Offiziell unterstützter Installationsweg bestätigt: {flag(data?.supported_install_verified)}</Text>
    <Text>Mikrofonrecht: {flag(data?.microphone)} · Kamerarecht: {flag(data?.camera)}</Text>
    <Text>Android-Benachrichtigungsrecht: {flag(data?.notifications)} · Akku-Ausnahme: {flag(data?.battery_exempt)}</Text>
    <Text>Push und Klingeln: {data?.push_status === 'untested' ? 'Geräteprüfung ausstehend' : 'Unbekannt'}</Text>
    <Text>Beaufsichtigte Testfreigabe: {data?.supervised ? 'Aktiv' : data?.pilot_install_block ?
      (installBlockLabels[data.pilot_install_block] ?? 'Installationsprüfung blockiert') : data?.pilot_install_block === null ?
        'Installationsprüfung bestanden. PIN, Kiosk und Zeitregeln gelten.' : 'Status unbekannt'}.</Text>
    <Button title="Beaufsichtigten Test starten" disabled={!pin || busy || !entry || data?.pilot_install_block !== null || data?.supervised}
      onPress={() => void action(() => setWindow(true))}/>
    <Button title="Testfreigabe sofort beenden" disabled={!pin || busy} onPress={() => void action(() => setWindow(false))}/>
    <View style={styles.row}><Text style={styles.label}>Vom globalen Bildschirmbudget ausnehmen</Text>
      <Switch accessibilityLabel="Teams von Bildschirmzeit ausnehmen" disabled={!pin || busy || !scope}
        value={scope?.category === 'exempt'} onValueChange={enabled => void action(async () => {
          const result = JSON.parse(await native.hoerweltLocalPolicy(JSON.stringify({scope: 'app', package: TEAMS_PACKAGE,
            action: 'category', value: enabled ? 'exempt' : 'screen', revision: scope?.revision})));
          if (!result.executed) throw new Error('Zeitregel nicht geändert.');
        })}/>
    </View>
    {scope && <>
      <Text>Vordergrund-Nutzungszeit heute: {scope.used_seconds ?? 'unbekannt'} Sek. · {timeStatus(scope).label}</Text>
      <Button title="Tageslimit" disabled={!pin || busy} onPress={() => openPolicy('limits')}/>
      <Button title="Wochenplan" disabled={!pin || busy} onPress={() => openPolicy('schedule')}/>
      <Button title="Zusatzzeit und Sperre" disabled={!pin || busy} onPress={() => openPolicy('bonus')}/>
    </>}
    <Text>Je Kind ein persönliches, von den Eltern verwaltetes Microsoft-Konto verwenden. Familienchats in Teams vorbereiten. Teams, Konten und Rechte im Elternmodus einrichten.</Text>
  </View>;
}

const styles = StyleSheet.create({
  section: {gap: 12, paddingVertical: 8},
  heading: {fontSize: 20, fontWeight: '700'},
  note: {fontWeight: '600', color: '#713D12'},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  label: {flex: 1},
});
