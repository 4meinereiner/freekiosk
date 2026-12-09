import React, {useEffect, useState} from 'react';
import {Alert, Button, NativeModules, Text, TextInput, View} from 'react-native';
import {hasSecurePin} from '../utils/secureStorage';

export default function HoerweltAnnouncements({isAuthorized}: {isAuthorized: () => boolean}) {
  const [paired, setPaired] = useState(false);
  const [ready, setReady] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const native = NativeModules.MqttModule;

  useEffect(() => {
    let alive = true;
    if (isAuthorized()) hasSecurePin().then(async configured => {
      if (!configured || !alive || !isAuthorized()) return;
      const active = await native.hoerweltAnnouncementKeyStatus();
      if (alive) {setPaired(active); setReady(true);}
    }).catch(() => {});
    return () => {alive = false;};
  }, [native, isAuthorized]);

  async function save(value: string) {
    if (!ready || busy || !isAuthorized()) return;
    setBusy(true);
    try {
      if (!await native.hoerweltSetAnnouncementKey(value.trim())) throw new Error();
      setPaired(!!value.trim());
      setKey('');
    } catch {Alert.alert('Durchsagen', 'Der Schlüssel konnte nicht gesetzt werden.');}
    finally {setBusy(false);}
  }
  return <View style={{gap: 8, paddingVertical: 10}}>
    <Text style={{fontWeight: '700'}}>Eltern-Durchsagen · {paired ? 'gekoppelt' : 'aus'}</Text>
    {ready && <>
      <Text>Je Gerät einen eigenen 64-stelligen Hex-Schlüssel verwenden. Denselben Schlüssel in Home Assistant hinterlegen.</Text>
      <TextInput value={key} onChangeText={setKey} placeholder="Durchsage-Schlüssel" secureTextEntry
        autoCapitalize="none" autoCorrect={false} maxLength={64} accessibilityLabel="Durchsage-Schlüssel"/>
      <Button title="Durchsagen koppeln" disabled={busy || !/^[a-f0-9]{64}$/.test(key)} onPress={() => save(key)}/>
      {paired && <Button title="Kopplung entfernen" disabled={busy} onPress={() => save('')}/>}
    </>}
  </View>;
}
