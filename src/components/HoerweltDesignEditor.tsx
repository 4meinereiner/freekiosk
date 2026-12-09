import React, {useEffect, useRef, useState} from 'react';
import {Alert, AppState, Image, Modal, NativeModules, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import Slider from '@react-native-community/slider';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {LauncherView, useLauncherData} from './HoerweltLauncher';
import {hasSecurePin} from '../utils/secureStorage';
import type {ManagedApp} from '../types/managedApps';
import {appPages, BUILTIN_PALETTES, BUILTIN_THEMES, DEFAULT_DESIGN, checkedAppearance, importDesign, moveApp, resolveDesign,
  type LauncherSettings} from '../hoerwelt/launcherModel';
import {BUILTIN_PICTURES, LOCAL_PICTURE, readLauncherDesign, saveLauncherDesign} from '../hoerwelt/launcherStorage';

const labels = Object.fromEntries(Object.values(BUILTIN_THEMES).map(theme => [theme.id, theme.name]));

export default function HoerweltDesignEditor({apps, isAuthorized}: {apps: ManagedApp[]; isAuthorized: () => boolean}) {
  const [design, setDesign] = useState<LauncherSettings | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedApp, setSelectedApp] = useState<string | null>(null);
  const [stored, setStored] = useState(DEFAULT_DESIGN);
  const [fullscreen, setFullscreen] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(0);
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const viewportWidth = Math.max(100, window.width - insets.left - insets.right);
  const viewportHeight = Math.max(250, window.height - insets.top - insets.bottom);
  const previewScale = Math.min(1, (previewWidth || viewportWidth * 0.65) / viewportWidth, 0.66);
  const data = useLauncherData(apps, ready);
  const alive = useRef(true);
  const active = useRef(false);
  useEffect(() => {
    alive.current = true;
    const subscription = AppState.addEventListener('change', state => {active.current = state === 'active';});
    active.current = AppState.currentState !== 'background';
    Promise.all([hasSecurePin(), readLauncherDesign()]).then(([pin, config]) => {
      if (!alive.current) return;
      setReady(pin && isAuthorized());
      setStored(config);
      setDesign(config);
    }).catch(() => { if (alive.current) setDesign(DEFAULT_DESIGN); });
    return () => {alive.current = false; subscription.remove();};
  }, []);
  const authorized = () => alive.current && ready && isAuthorized();
  if (!design || !ready) return <Text>{design ? 'Das Design ist nach Einrichtung und Eingabe des Eltern-PIN verfügbar.' : 'Design wird geladen …'}</Text>;

  const visible = apps.filter(app => app.showOnHomeScreen);
  const activeApp = visible.find(app => app.packageName === selectedApp);
  const layout = design.layout;
  const appearance = checkedAppearance(design.appearance);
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
    try { await saveLauncherDesign(design); if (authorized()) {setStored(design); Alert.alert('Design', 'Für dieses Gerät gespeichert.');} }
    catch { Alert.alert('Design', 'Die Änderungen konnten nicht gespeichert werden.'); }
    finally { if (alive.current) setSaving(false); }
  };

  const tweak = (patch: Partial<typeof appearance>) => setDesign(previous =>
    previous ? {...previous, appearance: {...checkedAppearance(previous.appearance), ...patch}} : previous);
  const range = (key: 'zoom' | 'x' | 'y' | 'dim' | 'opacity' | 'icon', label: string, min: number, max: number, step: number) =>
    <View key={key} style={styles.slider}>
      <Text style={styles.label}>{label} · {key === 'icon' ? appearance.icon + ' dp' : Math.round(appearance[key] * 100) + ' %'}</Text>
      <Slider accessibilityLabel={label} minimumValue={min} maximumValue={max}
        step={step} value={appearance[key]} onValueChange={value => tweak({[key]: value})}/>
    </View>;
  return <View style={styles.section}>
    <Text style={styles.heading}>Live-Vorschau</Text>
    <View onLayout={event => setPreviewWidth(event.nativeEvent.layout.width)}>
      <View style={[styles.preview, {width: viewportWidth * previewScale, height: viewportHeight * previewScale}]}>
        <View style={{position: 'absolute', width: viewportWidth, height: viewportHeight,
          left: -(1 - previewScale) * viewportWidth / 2, top: -(1 - previewScale) * viewportHeight / 2,
          transform: [{scale: previewScale}]}}>
          <LauncherView data={{...data, animate: data.animate && !fullscreen}} design={design}/>
        </View>
      </View>
    </View>
    {action('Vollbild ansehen', () => {if (authorized()) setFullscreen(true);})}
    {fullscreen && authorized() && <Modal onRequestClose={() => setFullscreen(false)} animationType="none">
      <SafeAreaView style={styles.fullscreen}>
        <LauncherView data={data} design={design}/>
        <Pressable onPress={() => setFullscreen(false)} accessibilityRole="button" style={styles.exitPreview}>
          <Text style={styles.chipText}>Zurück zum Designeditor</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>}
    <Text style={styles.heading}>Designvorlagen</Text>
    <View style={styles.row}>{Object.values({...BUILTIN_THEMES, ...design.themes}).map(item => {
      const sample = resolveDesign({...design, theme: item.id, palette: null, background: null});
      const local = design.pictures[sample.background]?.uri;
      const image = local ? {uri: local} : BUILTIN_PICTURES[sample.background];
      return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected: design.theme === item.id}}
        style={[styles.swatch, design.theme === item.id && styles.chosen]} onPress={() => select({theme: item.id})}>
        <View style={[styles.swatchImage, {backgroundColor: sample.colors.background}]}>
          {image && <Image source={image} resizeMode="cover" resizeMethod="resize" style={StyleSheet.absoluteFill} accessible={false}/>}
          <View style={[styles.swatchAccent, {backgroundColor: sample.colors.accent}]}/>
        </View>
        <Text style={styles.chipText}>{item.name}</Text>
      </Pressable>;
    })}</View>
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
      {action('Standarddesign', () => select({theme: 'space', palette: null, background: null, appearance: checkedAppearance(undefined)}))}
    </View>
    <Text style={styles.heading}>Bildausschnitt und Lesbarkeit</Text>
    {range('zoom', 'Bildgröße', 1, 2.5, 0.05)}
    {range('x', 'Bild horizontal verschieben', -1, 1, 0.05)}
    {range('y', 'Bild vertikal verschieben', -1, 1, 0.05)}
    {range('dim', 'Hintergrundabdunklung', 0.16, 0.85, 0.01)}
    {range('opacity', 'Deckkraft der Zeit- und Medienflächen', 0.55, 1, 0.01)}
    <Text style={styles.heading}>Akzentfarbe</Text>
    <View style={styles.row}>
      {action('Palettenfarbe', () => tweak({accent: null}), appearance.accent === null)}
      {Object.entries({Mint: '#94E2CC', Blau: '#ADC8FF', Rosa: '#FFD2EA', Gold: '#FFE188', Weiß: '#FFFFFF'}).map(([label, accent]) =>
        action(label, () => tweak({accent}), appearance.accent === accent))}
    </View>
    {range('icon', 'Symbolgröße', 40, 66, 1)}
    <View style={styles.row}>
      {action('Freie Symbole', () => tweak({tiles: 'free'}), appearance.tiles === 'free')}
      {action('Dezente Kacheln', () => tweak({tiles: 'soft'}), appearance.tiles === 'soft')}
      {action('Klassische Kacheln', () => tweak({tiles: 'classic'}), appearance.tiles === 'classic')}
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
    <View style={styles.row}>
      {action('Design und Anordnung speichern', save)}
      {action('Änderungen verwerfen', () => setDesign(stored))}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: {gap: 8},
  heading: {fontSize: 17, fontWeight: '700', color: '#202A42', marginTop: 6},
  preview: {borderRadius: 16, overflow: 'hidden', alignSelf: 'center', backgroundColor: '#102C41'},
  fullscreen: {flex: 1, backgroundColor: '#102C41'},
  exitPreview: {position: 'absolute', bottom: 12, right: 12, minHeight: 48, borderRadius: 10,
    backgroundColor: '#E8EDF4', paddingHorizontal: 10, justifyContent: 'center', elevation: 3},
  swatch: {minHeight: 76, width: 92, borderRadius: 9, backgroundColor: '#E8EDF4', overflow: 'hidden', gap: 4, padding: 3},
  swatchImage: {height: 49, borderRadius: 6, overflow: 'hidden', justifyContent: 'flex-end', padding: 4},
  swatchAccent: {height: 4, width: '40%', borderRadius: 2},
  slider: {paddingVertical: 5},
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 5},
  chip: {minHeight: 48, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 9, backgroundColor: '#E8EDF4', justifyContent: 'center'},
  chosen: {backgroundColor: '#C6DDD8', borderWidth: 1, borderColor: '#407269'},
  chipText: {color: '#1C2C41'},
  label: {color: '#2C3950'},
  input: {borderWidth: 1, borderColor: '#75859B', borderRadius: 8, color: '#182536', padding: 9},
});
