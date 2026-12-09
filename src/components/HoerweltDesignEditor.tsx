import React, {useEffect, useRef, useState} from 'react';
import {Alert, AppState, Image, NativeModules, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {hasSecurePin} from '../utils/secureStorage';
import type {ManagedApp} from '../types/managedApps';
import {appPages, BUILTIN_PALETTES, BUILTIN_THEMES, DEFAULT_DESIGN, importDesign, moveApp, resolveDesign,
  type LauncherSettings} from '../hoerwelt/launcherModel';
import {BUILTIN_PICTURES, LOCAL_PICTURE, readLauncherDesign, saveLauncherDesign} from '../hoerwelt/launcherStorage';

const labels: Record<string, string> = {space: 'Space', adventure: 'Adventure', neon: 'Neon', comic: 'Comic',
  ocean: 'Ocean', modern: 'Modern'};

export default function HoerweltDesignEditor({apps, isAuthorized}: {apps: ManagedApp[]; isAuthorized: () => boolean}) {
  const [design, setDesign] = useState<LauncherSettings | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedApp, setSelectedApp] = useState<string | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const alive = useRef(true);
  const active = useRef(false);
  useEffect(() => {
    alive.current = true;
    const subscription = AppState.addEventListener('change', state => {active.current = state === 'active';});
    active.current = AppState.currentState !== 'background';
    Promise.all([hasSecurePin(), readLauncherDesign()]).then(([pin, config]) => {
      if (!alive.current) return;
      setReady(pin && isAuthorized());
      setDesign(config);
    }).catch(() => { if (alive.current) setDesign(DEFAULT_DESIGN); });
    return () => {alive.current = false; subscription.remove();};
  }, []);
  const authorized = () => alive.current && ready && isAuthorized();
  if (!design || !ready) return <Text>{design ? 'Das Design ist nach Einrichtung und Eingabe des Eltern-PIN verfügbar.' : 'Design wird geladen …'}</Text>;

  const visible = apps.filter(app => app.showOnHomeScreen);
  const activeApp = visible.find(app => app.packageName === selectedApp);
  const layout = design.layout;
  const {colors, theme, background} = resolveDesign(design);
  const uri = design.pictures[background]?.uri;
  const source = background === 'none' || broken === background ? undefined :
    uri ? {uri} : BUILTIN_PICTURES[background];
  const pages = appPages(visible, layout, 250);
  const group = activeApp ? layout.apps[activeApp.packageName]?.page ?? 0 : layout.start;
  const select = (patch: Partial<LauncherSettings>) => setDesign({...design, ...patch});
  const updateLayout = (patch: Partial<LauncherSettings['layout']>) => select({layout: {...layout, ...patch}});
  const action = (label: string, handler: () => void, chosen = false, key = label) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{selected: chosen, disabled: saving}}
      disabled={saving} onPress={handler} style={[styles.chip, chosen && styles.chosen]}>
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
  const importFile = async (kind: 'image' | 'json') => {
    if (!authorized() || !active.current || saving) return;
    if (kind === 'image' && Object.keys(design.pictures).length >= 24) {
      Alert.alert('Design', 'Es sind bereits 24 eigene Hintergrundbilder vorhanden.');
      return;
    }
    setSaving(true);
    try {
      const file = await NativeModules.FilePickerModule.pickLauncherAsset(kind);
      if (!authorized()) return;
      if (kind === 'json') {
        setDesign(importDesign(design, file.content));
      } else {
        const {id, uri: imageUri} = file;
        if (typeof id !== 'string' || !/^bild-[a-f0-9]{32}$/.test(id) || !LOCAL_PICTURE.test(imageUri)) {
          throw new Error('Das Bild konnte nicht übernommen werden.');
        }
        setDesign({...design, background: id, pictures: {...design.pictures,
          [id]: {id, uri: imageUri, name: 'Eigenes Bild ' + (Object.keys(design.pictures).length + 1)}}});
      }
    } catch (error) {
      if (authorized() && (error as {code?: string})?.code !== 'PICKER_CANCELLED') {
        Alert.alert('Import', error instanceof Error ? error.message : 'Die Datei konnte nicht importiert werden.');
      }
    } finally { if (alive.current) setSaving(false); }
  };
  const save = async () => {
    if (!authorized() || !active.current || saving) return;
    setSaving(true);
    try { await saveLauncherDesign(design); Alert.alert('Design', 'Für dieses Gerät gespeichert.'); }
    catch { Alert.alert('Design', 'Die Änderungen konnten nicht gespeichert werden.'); }
    finally { if (alive.current) setSaving(false); }
  };

  return <View style={styles.section}>
    <Text style={styles.heading}>Vorschau</Text>
    <View style={[styles.preview, {backgroundColor: colors.background}]}>
      {source && <Image source={source} resizeMode="cover" style={StyleSheet.absoluteFill}
        onError={() => setBroken(background)} accessible={false}/>}
      <View style={[styles.sample, {backgroundColor: colors.card}]}>
        <Text style={[styles.previewTitle, {color: colors.text}]}>Hörwelt · {theme.name}</Text>
        <Text style={{color: colors.hearing}}>Hörzeit</Text><Text style={{color: colors.screen}}>Bildschirmzeit</Text>
      </View>
    </View>
    <Text style={styles.heading}>Designvorlage</Text>
    <View style={styles.row}>{Object.values({...BUILTIN_THEMES, ...design.themes}).map(item =>
      action(item.name + (item.id in design.themes ? ' (' + item.id + ')' : ''), () => select({theme: item.id}), design.theme === item.id))}</View>
    {action('Palette und Bild der Vorlage übernehmen', () => select({palette: null, background: null}))}
    <Text style={styles.heading}>Farbpalette</Text>
    <View style={styles.row}>
      {action('Vorlage', () => select({palette: null}), design.palette === null)}
      {Object.keys(BUILTIN_PALETTES).map(id => action(labels[id], () => select({palette: id}), design.palette === id))}
      {Object.entries(design.palettes).map(([id, item]) =>
        action(item.name + ' (' + id + ')', () => select({palette: id}), design.palette === id))}
    </View>
    <Text style={styles.heading}>Hintergrund</Text>
    <View style={styles.row}>
      {action('Vorlage', () => select({background: null}), design.background === null)}
      {action('Ohne Bild', () => select({background: 'none'}), design.background === 'none')}
      {Object.keys(BUILTIN_PICTURES).map(id => action(labels[id], () => select({background: id}), design.background === id))}
      {Object.values(design.pictures).map(item =>
        action(item.name + ' (' + item.id + ')', () => select({background: item.id}), design.background === item.id))}
    </View>
    <View style={styles.row}>
      {action('Bild importieren', () => importFile('image'))}
      {action('Design-JSON importieren', () => importFile('json'))}
      {action('Standarddesign', () => select({theme: 'space', palette: null, background: null}))}
    </View>
    <Text style={styles.heading}>App-Anordnung</Text>
    <View style={styles.row}>
      {action('3 Spalten', () => updateLayout({columns: 3}), layout.columns === 3)}
      {action('4 Spalten', () => updateLayout({columns: 4}), layout.columns === 4)}
    </View>
    {pages.map(page => <View key={page.key}>
      <Text style={styles.label}>{page.name}</Text>
      <View style={styles.row}>{page.apps.map(app =>
        action(app.displayName || app.packageName, () => setSelectedApp(app.packageName), selectedApp === app.packageName, app.packageName))}</View>
    </View>)}
    {activeApp && <>
      <Text style={styles.label}>{activeApp.displayName} · Seite {group + 1}</Text>
      <View style={styles.row}>
        {action('Nach vorn', () => select({layout: moveApp(layout, visible.map(a => a.packageName), activeApp.packageName, -1, false)}))}
        {action('Nach hinten', () => select({layout: moveApp(layout, visible.map(a => a.packageName), activeApp.packageName, 1, false)}))}
        {action('Vorherige Seite', () => select({layout: moveApp(layout, visible.map(a => a.packageName), activeApp.packageName, -1, true)}))}
        {action('Nächste Seite', () => select({layout: moveApp(layout, visible.map(a => a.packageName), activeApp.packageName, 1, true)}))}
      </View>
    </>}
    <TextInput style={styles.input} placeholder="Seitenname" maxLength={32} accessibilityLabel="Seitenname"
      value={layout.pages[group] ?? ''} editable={!saving} onChangeText={value => updateLayout({pages: {...layout.pages, [group]: value}})}/>
    {action('Diese Seite als Startseite wählen', () => updateLayout({start: group}), layout.start === group)}
    {action('Design und Anordnung speichern', save)}
  </View>;
}

const styles = StyleSheet.create({
  section: {gap: 8},
  heading: {fontSize: 17, fontWeight: '700', color: '#202A42', marginTop: 6},
  preview: {borderRadius: 16, minHeight: 128, overflow: 'hidden', justifyContent: 'center', padding: 18},
  sample: {padding: 10, borderRadius: 12, alignSelf: 'flex-start', minWidth: 130},
  previewTitle: {fontSize: 17, fontWeight: '700'},
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 5},
  chip: {minHeight: 48, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 9, backgroundColor: '#E8EDF4', justifyContent: 'center'},
  chosen: {backgroundColor: '#C6DDD8', borderWidth: 1, borderColor: '#407269'},
  chipText: {color: '#1C2C41'},
  label: {color: '#2C3950'},
  input: {borderWidth: 1, borderColor: '#75859B', borderRadius: 8, color: '#182536', padding: 9},
});
