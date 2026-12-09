import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, NativeModules, Pressable, StyleSheet, Switch, Text, View} from 'react-native';
import Slider from '@react-native-community/slider';
import type {Palette} from '../hoerwelt/launcherModel';
import {latestValueWriter} from '../hoerwelt/quickLevels';

type Level = 'brightness' | 'volume';
type Values = Record<Level, number | null>;
const empty: Values = {brightness: null, volume: null};

export default function HoerweltQuickMenu({onClose, colors}: {onClose: () => void; colors: Palette}) {
  const [values, setValues] = useState(empty);
  const [draft, setDraft] = useState<Partial<Record<Level, number>>>({});
  const [wifi, setWifi] = useState<boolean | null>(null);
  const [switching, setSwitching] = useState(false);
  const [message, setMessage] = useState('');
  const active = useRef(true);
  const generation = useRef(0);
  const lastReleased = useRef<Partial<Record<Level, number>>>({});
  const writers = useRef(Object.fromEntries((['brightness', 'volume'] as const).map(key => [key, latestValueWriter(async value => {
    const revision = ++generation.current;
    try {
      const result = JSON.parse(await NativeModules.MqttModule.hoerweltQuickLevels(key, value));
      if (!active.current) return;
      if (revision === generation.current) setValues({brightness: result.brightness, volume: result.volume});
      setMessage(result.error ? 'Helligkeit ist für Hörwelt gerade nicht einstellbar.' : '');
    } catch {
      if (active.current) setMessage('Gerätewert konnte nicht geändert werden.');
    } finally {
      if (active.current && lastReleased.current[key] === value) {
        delete lastReleased.current[key];
        setDraft(previous => ({...previous, [key]: undefined}));
      }
    }
  })])) as Record<Level, (n: number) => void>).current;

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {onClose(); return true;});
    return () => back.remove();
  }, [onClose]);

  const readWifi = async () => {
    try {
      const result = await NativeModules.WifiControlModule.getWifiInfo();
      if (active.current) setWifi(typeof result.isEnabled === 'boolean' ? result.isEnabled : null);
    } catch { if (active.current) setWifi(null); }
  };
  useEffect(() => {
    active.current = true;
    const refresh = async () => {
      const revision = generation.current;
      try {
        const result = JSON.parse(await NativeModules.MqttModule.hoerweltQuickLevels('read', -1));
        if (active.current && revision === generation.current) setValues({brightness: result.brightness, volume: result.volume});
      } catch { if (active.current) setMessage('Gerätewerte sind gerade nicht verfügbar.'); }
      await readWifi();
    };
    void refresh();
    const timer = setInterval(refresh, 1500);
    return () => {active.current = false; clearInterval(timer);};
  }, []);

  const setWifiEnabled = async (enabled: boolean) => {
    if (switching) return;
    setSwitching(true);
    try {
      const result = await NativeModules.WifiControlModule.setWifiEnabled(enabled);
      if (active.current) setMessage(result.success && !result.requiresSystemPanel ? '' : 'WLAN kann hier gerade nicht umgeschaltet werden.');
      await readWifi();
    } catch { if (active.current) setMessage('WLAN kann hier gerade nicht umgeschaltet werden.'); }
    finally { if (active.current) setSwitching(false); }
  };

  return <View style={styles.overlay}>
      <View style={[styles.panel, {backgroundColor: colors.card}]} accessibilityViewIsModal>
        <Text style={[styles.heading, {color: colors.text}]}>Schnelleinstellungen</Text>
        <View style={styles.row}>
          <Text style={{color: colors.text}}>WLAN{wifi === null ? ' · unbekannt' : ''}</Text>
          <Switch accessibilityLabel="WLAN ein oder aus" value={wifi === true}
            disabled={switching || wifi === null} onValueChange={setWifiEnabled}/>
        </View>
        {([['brightness', 'Helligkeit'], ['volume', 'Medienlautstärke']] as const).map(([key, label]) => {
          const value = draft[key] ?? values[key];
          return <View key={key}>
            <Text style={{color: colors.text}}>{label} · {value === null ? '–' : value + ' %'}</Text>
            <Slider accessibilityLabel={label} minimumValue={0} maximumValue={100} step={1}
              minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.muted}
              disabled={value === null} value={value ?? 0}
              onSlidingStart={() => {delete lastReleased.current[key];}}
              onValueChange={next => {setDraft(previous => ({...previous, [key]: next})); writers[key](next);}}
              onSlidingComplete={next => {lastReleased.current[key] = next; writers[key](next);}}/>
          </View>;
        })}
        {!!message && <Text accessibilityLiveRegion="polite" style={{color: colors.text}}>{message}</Text>}
        <Pressable onPress={onClose} accessibilityRole="button" style={styles.close}><Text style={{color: colors.accent}}>Schließen</Text></Pressable>
      </View>
  </View>;
}
const styles = StyleSheet.create({
  overlay: {...StyleSheet.absoluteFillObject, backgroundColor: '#0008', justifyContent: 'center', padding: 18},
  panel: {padding: 20, borderRadius: 22, gap: 14},
  row: {minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  heading: {fontWeight: '700', fontSize: 20},
  close: {minHeight: 48, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 10},
});
