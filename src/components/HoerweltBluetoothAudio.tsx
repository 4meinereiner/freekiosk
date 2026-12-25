import React, {useEffect, useRef, useState} from 'react';
import {AppState, BackHandler, NativeModules, Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import Icon from './Icon';
import type {Palette} from '../hoerwelt/launcherModel';

type Device = {address: string; name: string; connection: string};
type Snapshot = {supported: boolean; enabled: boolean; permission: boolean; scanning: boolean;
  pending?: string | null; message?: string | null; bonded: Device[]; found: Device[]};
type Action = 'on' | 'off' | 'scan' | 'pair' | 'connect' | 'disconnect';
let nextLease = 0;
const confirmation: Record<string, string> = {
  confirmed_pair: 'Gekoppelt! Schalte das Gerät bei Bedarf aus und wieder ein.',
  confirmed_connect: 'Verbunden.',
  confirmed_disconnect: 'Getrennt.',
  rejected_pair: 'Kopplung abgebrochen oder abgelehnt. Du kannst es erneut versuchen.',
  timeout_pair: 'Koppeln nicht bestätigt. Prüfe den Kopplungsmodus. Falls Android einen Dialog blockiert, bitte deine Eltern um Hilfe.',
  timeout_connect: 'Verbindung nicht bestätigt. Schalte den Kopfhörer aus und wieder ein.',
  timeout_disconnect: 'Trennen nicht bestätigt. Schalte den Kopfhörer oder Bluetooth aus.',
  timeout_on: 'Bluetooth konnte nicht eingeschaltet werden.',
  timeout_off: 'Bluetooth konnte nicht ausgeschaltet werden.',
};
const unavailable: Record<Action, string> = {
  on: 'Bluetooth lässt sich gerade nicht einschalten.',
  off: 'Bluetooth lässt sich gerade nicht ausschalten.',
  scan: 'Die Suche konnte nicht gestartet werden.',
  pair: 'Koppeln nicht möglich. Prüfe den Kopplungsmodus.',
  connect: 'Android erlaubt das direkte Verbinden gerade nicht. Schalte den Kopfhörer aus und wieder ein.',
  disconnect: 'Android erlaubt das direkte Trennen gerade nicht. Schalte den Kopfhörer oder Bluetooth aus.',
};
const statuses: Record<string, string> = {
  connected: 'Verbunden', disconnected: 'Gekoppelt · nicht verbunden', connecting: 'Verbindet …',
  disconnecting: 'Trennt …', unknown: 'Gekoppelt · Verbindung unbekannt',
};
const pendingLabels: Record<string, string> = {
  pair: 'Koppelt … Bestätige eine Android-Abfrage, falls sie erscheint.',
  connect: 'Verbindet …', disconnect: 'Trennt …', on: 'Schaltet ein …', off: 'Schaltet aus …',
};

export default function HoerweltBluetoothAudio({colors, onClose}: {colors: Palette; onClose: () => void}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [searched, setSearched] = useState(false);
  const alive = useRef(false);
  const inFlight = useRef(false);
  const reading = useRef(false);
  const revision = useRef(0);
  const lease = useRef(0);

  const refresh = async (id: number) => {
    if (!alive.current || lease.current !== id || reading.current || inFlight.current ||
      AppState.currentState === 'background') return;
    reading.current = true;
    const epoch = revision.current;
    try {
      const result = await NativeModules.BluetoothControlModule.hoerweltBluetoothSnapshot(id);
      if (alive.current && lease.current === id && epoch === revision.current && !inFlight.current) setSnapshot(result);
    } catch {
      if (alive.current && lease.current === id && epoch === revision.current) {setSnapshot(null); setMessage('Bluetooth ist gerade nicht verfügbar. Öffne das Menü erneut.');}
    } finally {reading.current = false;}
  };

  useEffect(() => {
    alive.current = true;
    const id = ++nextLease;
    lease.current = id;
    let opened = false;
    const module = NativeModules.BluetoothControlModule;
    Promise.resolve().then(() => module.hoerweltBluetoothOpen(id)).then((result: Snapshot) => {
      if (!alive.current || lease.current !== id) {module.hoerweltBluetoothClose(id); return;}
      opened = true;
      setSnapshot(result);
    }).catch(() => {
      if (alive.current && lease.current === id) setMessage('Bluetooth ist gerade nicht verfügbar. Bitte deine Eltern um Hilfe.');
    });
    const timer = setInterval(() => {if (opened) void refresh(id);}, 1000);
    const back = BackHandler.addEventListener('hardwareBackPress', () => {onClose(); return true;});
    return () => {
      alive.current = false;
      clearInterval(timer);
      back.remove();
      try {module?.hoerweltBluetoothClose(id);} catch {}
    };
  // onClose may be re-created by the launcher every poll; the dialog owns one lease.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (action: Action, address = '') => {
    if (!snapshot || snapshot.pending || inFlight.current) return;
    inFlight.current = true;
    revision.current++;
    setSending(true);
    setMessage('');
    if (action === 'scan') setSearched(true);
    if (action === 'off') setSearched(false);
    const id = lease.current;
    try {
      const result = await NativeModules.BluetoothControlModule.hoerweltBluetoothCommand(id, action, address);
      if (alive.current && lease.current === id && result !== true) setMessage(unavailable[action]);
      const updated = await NativeModules.BluetoothControlModule.hoerweltBluetoothSnapshot(id);
      if (alive.current && lease.current === id) setSnapshot(updated);
    } catch {
      if (alive.current && lease.current === id) setMessage(unavailable[action]);
    } finally {
      inFlight.current = false;
      if (alive.current && lease.current === id) {
        setSending(false);
      }
    }
  };

  const disabled = sending || !!snapshot?.pending || !snapshot?.permission;
  const button = (label: string, action: Action, address = '', off = false) =>
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled || off}
      style={[styles.button, {borderColor: colors.accent, opacity: disabled || off ? 0.5 : 1}]}
      onPress={() => void run(action, address)}>
      <Text style={{color: colors.accent, fontWeight: '700'}}>{label}</Text>
    </Pressable>;
  const deviceRow = (device: Device, bonded: boolean) => <View key={device.address} style={styles.device}>
    <Icon name="headphones" size={24} color={colors.text}/>
    <View style={styles.deviceText}>
      <Text style={[styles.name, {color: colors.text}]} numberOfLines={2}>{device.name}</Text>
      <Text style={{color: colors.muted}}>{bonded ? statuses[device.connection] ?? statuses.unknown : 'Zum ersten Mal koppeln'}</Text>
      {bonded && device.connection === 'connected'
        ? button('Trennen', 'disconnect', device.address)
        : bonded && device.connection === 'disconnected'
          ? button('Verbinden', 'connect', device.address)
          : !bonded ? button('Koppeln', 'pair', device.address) : null}
    </View>
  </View>;
  return <View style={styles.overlay}>
    <ScrollView style={[styles.panel, {backgroundColor: colors.card}]} contentContainerStyle={styles.content} accessibilityViewIsModal>
      <View style={styles.header}>
        <Icon name="bluetooth" size={28} color={colors.accent}/>
        <Text style={[styles.heading, {color: colors.text}]}>Kopfhörer & Lautsprecher</Text>
      </View>
      {snapshot && !snapshot.supported ? <Text style={{color: colors.text}}>Dieses Gerät hat kein Bluetooth.</Text> : snapshot &&
        <View style={styles.header}>
          <Text style={[styles.name, {flex: 1, color: colors.text}]}>Bluetooth {snapshot.enabled ? 'an' : 'aus'}</Text>
          <Switch accessibilityLabel="Bluetooth ein oder aus" value={snapshot.enabled}
            disabled={disabled} onValueChange={value => void run(value ? 'on' : 'off')}/>
        </View>}
      {snapshot && snapshot.supported && !snapshot.permission &&
        <Text style={{color: colors.text}}>Bluetooth-Berechtigung fehlt. Bitte deine Eltern um Hilfe.</Text>}
      {snapshot?.enabled && snapshot.permission && <>
        <Text style={[styles.name, {color: colors.text}]}>Meine Geräte</Text>
        {snapshot.bonded.length ? snapshot.bonded.map(device => deviceRow(device, true)) :
          <Text style={{color: colors.muted}}>Noch keine gekoppelten Audiogeräte.</Text>}
        <Text style={[styles.name, {color: colors.text}]}>Neue Geräte</Text>
        <Text style={{color: colors.muted}}>Schalte am Kopfhörer oder Lautsprecher den Kopplungsmodus ein.</Text>
        {button(snapshot.scanning ? 'Suche läuft …' : 'Geräte suchen', 'scan', '', snapshot.scanning)}
        {snapshot.found.map(device => deviceRow(device, false))}
        {searched && !snapshot.scanning && !snapshot.found.length && !snapshot.pending &&
          <Text style={{color: colors.muted}}>Keine neuen Audiogeräte gefunden.</Text>}
        <Text style={{color: colors.muted}}>Bekannte Geräte verbinden sich normalerweise von selbst, wenn du sie einschaltest.</Text>
      </>}
      {!!(snapshot?.pending || message || snapshot?.message) &&
        <Text accessibilityLiveRegion="polite" style={{color: colors.text}}>
          {snapshot?.pending ? pendingLabels[snapshot.pending] : message || confirmation[snapshot?.message || '']}
        </Text>}
      <Pressable accessibilityRole="button" accessibilityLabel="Bluetooth schließen" onPress={onClose} style={styles.close}>
        <Icon name="close" size={20} color={colors.accent}/>
        <Text style={{color: colors.accent, fontWeight: '700'}}>Schließen</Text>
      </Pressable>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  overlay: {...StyleSheet.absoluteFillObject, backgroundColor: '#0009', justifyContent: 'center', padding: 18},
  panel: {flexGrow: 0, borderRadius: 22},
  content: {padding: 20, gap: 12},
  header: {flexDirection: 'row', gap: 10, alignItems: 'center'},
  heading: {fontSize: 20, fontWeight: '700', flexShrink: 1},
  device: {flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 6},
  deviceText: {flex: 1, gap: 5},
  name: {fontWeight: '700', fontSize: 16},
  button: {minHeight: 48, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 8},
  close: {minHeight: 48, alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 8},
});
