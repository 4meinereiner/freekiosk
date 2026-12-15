import React, {useEffect, useRef, useState} from 'react';
import {Alert, AppState, Button, NativeModules, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {Camera, useCameraDevice, useCodeScanner} from 'react-native-vision-camera';

import Icon from './Icon';
import KioskModule from '../utils/KioskModule';
import {isAnnouncementKey, normalizeAnnouncementKey, prepareAnnouncementCamera, readAnnouncementQr} from '../utils/hoerweltPairing';
import {hasSecurePin} from '../utils/secureStorage';

export default function HoerweltAnnouncements({isAuthorized}: {isAuthorized: () => boolean}) {
  const [hasKey, setHasKey] = useState(false);
  const [ready, setReady] = useState(false);
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanPrefix, setScanPrefix] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const scan = useRef<string | null>(null);
  const mounted = useRef(true);
  const startingScan = useRef(false);
  const foreground = useRef(AppState.currentState === 'active');
  const native = NativeModules.MqttModule;
  const camera = useCameraDevice('back');

  function clearTemporary() {
    scan.current = null;
    setScanPrefix(null);
    setVisible(false);
    setKey('');
  }

  useEffect(() => {
    mounted.current = true;
    let alive = true;
    if (isAuthorized()) hasSecurePin().then(async configured => {
      if (!configured || !alive || !isAuthorized()) return;
      const active = await native.hoerweltAnnouncementKeyStatus();
      if (alive) {setHasKey(active); setReady(true);}
    }).catch(() => {});
    return () => {
      alive = false;
      mounted.current = false;
      scan.current = null;
    };
  }, [native, isAuthorized]);

  useEffect(() => {
    const state = AppState.addEventListener('change', next => {
      foreground.current = next === 'active';
      if (next !== 'active') clearTemporary();
    });
    const blur = AppState.addEventListener('blur', () => {
      foreground.current = false;
      clearTemporary();
    });
    const focus = AppState.addEventListener('focus', () => {
      foreground.current = AppState.currentState === 'active';
    });
    return () => {state.remove(); blur.remove(); focus.remove();};
  }, []);

  useEffect(() => {
    if (!scanPrefix) return;
    const timeout = setTimeout(() => {
      clearTemporary();
      setFeedback('Der QR-Scanner ist abgelaufen. Du kannst ihn erneut öffnen.');
    }, 60_000);
    return () => clearTimeout(timeout);
  }, [scanPrefix]);

  function canChange() {
    return mounted.current && foreground.current && ready && !busy && isAuthorized();
  }

  async function save(value: string, prefix?: string) {
    if (!canChange()) return;
    setBusy(true);
    try {
      const ok = prefix
        ? await native.hoerweltSetAnnouncementQrKey(prefix, value)
        : await native.hoerweltSetAnnouncementKey(value);
      if (!ok) throw new Error();
      setHasKey(Boolean(value));
      clearTemporary();
      setFeedback(value ? 'Schlüssel gespeichert. Starte jetzt die Testdurchsage in Home Assistant.' : 'Schlüssel entfernt.');
    } catch {
      setFeedback('Der Schlüssel konnte nicht gespeichert werden. Prüfe die Verbindung und Geräteauswahl.');
    } finally {setBusy(false);}
  }

  function confirmSave(value: string, prefix?: string) {
    if (!hasKey) {void save(value, prefix); return;}
    Alert.alert('Schlüssel ersetzen?', 'Der bisherige Durchsage-Schlüssel wird dadurch ungültig.', [
      {text: 'Abbrechen', style: 'cancel'},
      {text: 'Ersetzen', onPress: () => void save(value, prefix)},
    ]);
  }

  async function startScan() {
    if (!canChange() || !camera || startingScan.current) return;
    startingScan.current = true;
    setFeedback('');
    try {
      const prefix = await native.hoerweltAnnouncementDevicePrefix();
      if (!prefix) {
        setFeedback('Verbinde dieses Gerät zuerst mit MQTT.');
        return;
      }
      const permission = await prepareAnnouncementCamera(
        () => Camera.getCameraPermissionStatus(),
        () => KioskModule.isInLockTaskMode(),
        () => Camera.requestCameraPermission(),
        canChange,
      );
      if (permission === 'cancelled' || !mounted.current || !isAuthorized()) return;
      if (permission !== 'granted') {
        setFeedback(permission === 'locked'
          ? 'Hörwelt hat keine Kameraberechtigung. Erlaube sie in den Android-App-Einstellungen im Elternbereich oder gib den Schlüssel manuell ein.'
          : 'Die Kameraberechtigung fehlt. Du kannst den Schlüssel weiterhin manuell eingeben.');
        return;
      }
      if (!canChange()) {
        setFeedback('Die Kameraberechtigung ist erteilt. Tippe erneut auf „QR-Code scannen“, sobald der Elternbereich im Vordergrund ist.');
        return;
      }
      clearTemporary();
      scan.current = prefix;
      setScanPrefix(prefix);
    } catch {
      if (mounted.current && isAuthorized()) {
        setFeedback('Die Kamera konnte nicht geöffnet werden. Die manuelle Eingabe bleibt verfügbar.');
      }
    } finally {
      startingScan.current = false;
    }
  }

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      const prefix = scan.current;
      const input = codes.find(code => code.value)?.value;
      if (!prefix || !input || !canChange()) return;
      clearTemporary();
      try {
        confirmSave(readAnnouncementQr(input, prefix), prefix);
      } catch (error) {
        setFeedback(error instanceof Error && error.message === 'device'
          ? 'Dieser QR-Code gehört zu einem anderen Hörwelt-Gerät.'
          : 'Das ist kein gültiger Hörwelt-Durchsage-QR-Code.');
      }
    },
  });

  const valid = isAnnouncementKey(key);
  const hint = /[^a-f0-9]/.test(key) ? 'Erlaubt sind nur die Ziffern 0–9 und die Buchstaben a–f.'
    : !valid ? 'Zum Speichern werden 64 Hexadezimalzeichen benötigt.' : 'Der Schlüssel kann gespeichert werden.';

  return <View style={{gap: 8, paddingVertical: 10}}>
    <Text style={{fontWeight: '700'}}>Eltern-Durchsagen · {hasKey ? 'Schlüssel gespeichert' : 'aus'}</Text>
    {ready && <>
      <Text>Öffne in Home Assistant für dieses Gerät „Durchsagen einrichten“.</Text>
      {scanPrefix && camera && isAuthorized() ? <>
        <Camera style={{height: 280}} device={camera} isActive={true} codeScanner={codeScanner}
          onError={() => {clearTemporary(); setFeedback('Die Kamera ist gerade nicht verfügbar.');}}/>
        <Button title="Scan abbrechen" onPress={clearTemporary}/>
      </> : <>
        <Button title="QR-Code scannen" disabled={busy || !camera} onPress={() => void startScan()}/>
        {!camera && <Text>Keine Rückkamera verfügbar. Gib den Schlüssel manuell ein.</Text>}
        <View style={{flexDirection: 'row', alignItems: 'center'}}>
          <TextInput style={{flex: 1}} value={key} onChangeText={value => setKey(normalizeAnnouncementKey(value))}
            placeholder="Durchsage-Schlüssel" secureTextEntry={!visible} autoCapitalize="none"
            autoCorrect={false} accessibilityLabel="Durchsage-Schlüssel"/>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={visible ? 'Schlüssel verbergen' : 'Schlüssel anzeigen'}
            onPress={() => setVisible(previous => !previous)} style={{padding: 12}}>
            <Icon name={visible ? 'eye-off' : 'eye'}/>
          </TouchableOpacity>
        </View>
        <Text>{key.length} / 64 Zeichen · {hint}</Text>
        <Button title="Schlüssel speichern" disabled={busy || !valid} onPress={() => confirmSave(key)}/>
        {hasKey && <Button title="Schlüssel entfernen" disabled={busy} onPress={() => Alert.alert('Schlüssel entfernen?',
          'Danach empfängt Hörwelt keine signierten Eltern-Durchsagen, bis ein neuer Schlüssel gespeichert wird.', [
            {text: 'Abbrechen', style: 'cancel'},
            {text: 'Entfernen', style: 'destructive', onPress: () => void save('')},
          ])}/>}
      </>}
      {feedback ? <Text accessibilityLiveRegion="polite">{feedback}</Text> : null}
    </>}
  </View>;
}
