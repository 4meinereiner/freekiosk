import React, {useEffect, useState} from 'react';
import {Alert, Button, NativeModules, Text, TextInput, View} from 'react-native';
import {hasSecurePin} from '../utils/secureStorage';

export default function HoerweltAnnouncements({isAuthorized}: {isAuthorized: () => boolean}) {
  const [hasKey, setHasKey] = useState(false);
  const [ready, setReady] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const native = NativeModules.MqttModule;

  useEffect(() => {
    let alive = true;
    if (isAuthorized()) hasSecurePin().then(async configured => {
      if (!configured || !alive || !isAuthorized()) return;
      const active = await native.hoerweltAnnouncementKeyStatus();
      if (alive) {setHasKey(active); setReady(true);}
    }).catch(() => {});
    return () => {alive = false;};
  }, [native, isAuthorized]);

  async function save(value: string) {
    if (!ready || busy || !isAuthorized()) return;
    setBusy(true);
    try {
      if (!await native.hoerweltSetAnnouncementKey(value.trim())) throw new Error();
      setHasKey(!!value.trim());
      setKey('');
    } catch {Alert.alert('Durchsagen', 'Der Schlüssel konnte nicht gesetzt werden.');}
    finally {setBusy(false);}
  }
  return <View style={{gap: 8, paddingVertical: 10}}>
    <Text style={{fontWeight: '700'}}>Eltern-Durchsagen · {hasKey ? 'Schlüssel gespeichert' : 'aus'}</Text>
    {ready && <>
      <Text>Öffne bei diesem Gerät in Home Assistant „Durchsagen einrichten“. Übertrage den dort erzeugten Schlüssel hierher und starte anschließend in Home Assistant die Testdurchsage.</Text>
      <TextInput value={key} onChangeText={setKey} placeholder="Durchsage-Schlüssel" secureTextEntry
        autoCapitalize="none" autoCorrect={false} maxLength={64} accessibilityLabel="Durchsage-Schlüssel"/>
      <Button title="Schlüssel speichern" disabled={busy || !/^[a-f0-9]{64}$/.test(key)} onPress={() => hasKey ? Alert.alert('Schlüssel ersetzen?', 'Verwende denselben neuen Schlüssel in Home Assistant.', [
        {text: 'Abbrechen', style: 'cancel'}, {text: 'Ersetzen', onPress: () => save(key)},
      ]) : save(key)}/>
      {hasKey && <Button title="Schlüssel entfernen" disabled={busy} onPress={() => Alert.alert('Schlüssel entfernen?',
        'Hörwelt akzeptiert danach keine Eltern-Durchsagen, bis ein neuer Schlüssel gespeichert wird.', [
          {text: 'Abbrechen', style: 'cancel'}, {text: 'Entfernen', style: 'destructive', onPress: () => save('')},
        ])}/>}
    </>}
  </View>;
}
