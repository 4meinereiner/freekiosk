import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Icon from './Icon';
import {wifiStatus, type WifiInfo} from '../hoerwelt/launcherModel';

export default function HoerweltWifiStatus({info, color, size}: {info?: WifiInfo | null; color: string; size: number}) {
  const status = wifiStatus(info);
  return <View style={styles.row} accessible accessibilityLabel={status.label}>
    <Icon name={status.icon} size={size} color={color}/>
    {'unknown' in status && <Text style={{color, fontWeight: '700'}}>?</Text>}
  </View>;
}
const styles = StyleSheet.create({row: {flexDirection: 'row', alignItems: 'center'}});
