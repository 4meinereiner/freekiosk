import React, {useEffect, useRef, useState} from 'react';
import {AppState, BackHandler, NativeModules, Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import Slider from '@react-native-community/slider';
import Icon from './Icon';
import HoerweltWifiStatus from './HoerweltWifiStatus';
import {wifiStatus, type WifiInfo, type Palette} from '../hoerwelt/launcherModel';
import {latestValueWriter} from '../hoerwelt/quickLevels';

type Level = 'brightness' | 'volume';
type Values = Record<Level, number | null>;
const empty: Values = {brightness: null, volume: null};

export default function HoerweltQuickMenu({onClose, colors, wifiChange, battery, onBluetooth}: {
  onClose: () => void; colors: Palette; wifiChange: (value: WifiInfo | null) => void; battery?: number; onBluetooth?: () => void;
}) {
  const [values, setValues] = useState(empty);
  const [draft, setDraft] = useState<Partial<Record<Level, number>>>({});
  const [wifi, setWifi] = useState<WifiInfo | null>(null);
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
      if (active.current) {setWifi(result); wifiChange(result);}
    } catch { if (active.current) {setWifi(null); wifiChange(null);} }
  };
  useEffect(() => {
    active.current = true;
    const refresh = async () => {
      if (AppState.currentState === 'background') return;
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
      <ScrollView style={[styles.panel, {backgroundColor: colors.card}]} contentContainerStyle={styles.panelContent} accessibilityViewIsModal>
        <Text style={[styles.heading, {color: colors.text}]}>Schnelleinstellungen</Text>
        {typeof battery === 'number' && battery >= 0 && <Text style={{color: colors.muted}}>Akkustand {battery} %</Text>}
        <View style={styles.row}>
          <View style={styles.readout}>
            <HoerweltWifiStatus info={wifi} color={colors.text} size={22}/>
            <Text accessible={false} style={[styles.controlLabel, {color: colors.text}]}>{wifiStatus(wifi).label}</Text>
          </View>
          <Switch accessibilityLabel="WLAN ein oder aus" value={wifi?.isEnabled === true}
            disabled={switching || typeof wifi?.isEnabled !== 'boolean'} onValueChange={setWifiEnabled}/>
        </View>
        {!!onBluetooth && <Pressable onPress={onBluetooth} accessibilityRole="button" accessibilityLabel="Bluetooth Kopfhörer" style={styles.row}>
          <View style={styles.readout}>
            <Icon name="headphones" size={23} color={colors.text}/>
            <Text style={[styles.controlLabel, {color: colors.text}]}>Kopfhörer & Lautsprecher</Text>
          </View>
          <Icon name="chevron-right" size={22} color={colors.accent}/>
        </Pressable>}
        {([['brightness', 'Helligkeit', 'brightness-6'], ['volume', 'Medienlautstärke', 'volume-high']] as const).map(([key, label, icon]) => {
          const value = draft[key] ?? values[key];
          return <View key={key}>
            <View style={styles.row}>
              <View style={styles.readout}>
                <Icon name={icon} size={23} color={colors.text}/>
                <Text style={[styles.controlLabel, {color: colors.text}]}>{label}</Text>
              </View>
              <Text style={[styles.percent, {color: colors.text}]}>{value === null ? '–' : value + ' %'}</Text>
            </View>
            <Slider style={styles.slider} accessibilityLabel={label} minimumValue={0} maximumValue={100} step={1}
              minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.muted}
              disabled={value === null} value={value ?? 0}
              onSlidingStart={() => {delete lastReleased.current[key];}}
              onValueChange={next => {setDraft(previous => ({...previous, [key]: next})); writers[key](next);}}
              onSlidingComplete={next => {lastReleased.current[key] = next; writers[key](next);}}/>
          </View>;
        })}
        {!!message && <Text accessibilityLiveRegion="polite" style={{color: colors.text}}>{message}</Text>}
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Schnelleinstellungen schließen" style={styles.close}>
          <Icon name="close" size={20} color={colors.accent}/>
          <Text style={{color: colors.accent, fontWeight: '700'}}>Schließen</Text>
        </Pressable>
      </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  overlay: {...StyleSheet.absoluteFillObject, backgroundColor: '#0008', justifyContent: 'center', padding: 18},
  panel: {flexGrow: 0, borderRadius: 22},
  panelContent: {padding: 20, gap: 11},
  row: {minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  readout: {flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1},
  controlLabel: {flexShrink: 1, fontWeight: '600'},
  percent: {fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums']},
  slider: {height: 48},
  heading: {fontWeight: '700', fontSize: 20},
  close: {minHeight: 48, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8},
});

