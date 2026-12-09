import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, AppState, Image, NativeModules, PanResponder, Pressable, ScrollView, StyleSheet, Text,
  View, useWindowDimensions} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import Icon from './Icon';
import AppLauncherModule from '../utils/AppLauncherModule';
import type {ManagedApp} from '../types/managedApps';
import {appPages, DEFAULT_DESIGN, gridMetrics, resolveDesign, timeStatus, type TimeScope} from '../hoerwelt/launcherModel';
import {BUILTIN_PICTURES, readLauncherDesign} from '../hoerwelt/launcherStorage';

type Player = {package: string; app: string; title?: string | null; cover?: string | null;
  estimated_position_ms?: number | null; duration_ms?: number | null; transport?: 'play' | 'pause' | null};
type LauncherState = {device: TimeScope; screen: TimeScope; apps: TimeScope[];
  player?: Player | null; status_bar_visible?: boolean | null};
type DeviceInfo = {battery?: {level: number; isCharging: boolean}; wifi?: {isConnected: boolean}};
type Props = {apps: ManagedApp[]; focused?: boolean; onLaunch: (pkg: string) => void; onWifi: () => void; onParents: () => void};
const nowDate = (date: Date) => new Intl.DateTimeFormat('de-DE', {weekday: 'long', day: 'numeric', month: 'long'}).format(date);
const nowTime = (date: Date) => new Intl.DateTimeFormat('de-DE', {hour: '2-digit', minute: '2-digit', hour12: false}).format(date);
const position = (ms: number) => {
  const sec = Math.floor(ms / 1000);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
};

export default function HoerweltLauncher(props: Props) {
  return <SafeAreaProvider style={styles.root}>
    <SafeAreaView style={styles.safeArea}><LauncherContent {...props}/></SafeAreaView>
  </SafeAreaProvider>;
}

function LauncherContent({apps, focused = true, onLaunch, onWifi, onParents}: Props) {
  const window = useWindowDimensions();
  const [dimensions, setDimensions] = useState({width: 0, height: 0});
  const [headerHeight, setHeaderHeight] = useState(0);
  const [page, setPage] = useState(0);
  const [design, setDesign] = useState(DEFAULT_DESIGN);
  const [state, setState] = useState<LauncherState | null>(null);
  const [installed, setInstalled] = useState<LauncherState['apps'] | null>(null);
  const [info, setInfo] = useState<DeviceInfo | null>(null);
  const [time, setTime] = useState(new Date());
  const [icons, setIcons] = useState<Record<string, string>>({});
  const [missingBackground, setMissingBackground] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const {colors, background} = resolveDesign(design);
  const asset = design.pictures[background]?.uri;
  const wallpaper = background === 'none' || missingBackground === background + (asset ?? '')
    ? undefined : asset ? {uri: asset} : BUILTIN_PICTURES[background];
  const visible = useMemo(() => apps.filter(app => app.showOnHomeScreen &&
    (installed === null || installed.some(s => s.package === app.packageName))), [apps, installed]);
  const appStates = new Map(state?.apps.map(app => [app.package, app]));
  const metrics = gridMetrics(dimensions.width || window.width, dimensions.height || window.height,
    window.fontScale, design.layout.columns, (headerHeight || 240) + 72);
  const pages = appPages(visible, design.layout, metrics.capacity);
  const selected = Math.min(page, pages.length - 1);
  const current = pages[selected];
  const maxPage = useRef(0);
  maxPage.current = pages.length - 1;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 16 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.6,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) >= 44) {
        setPage(value => Math.max(0, Math.min(maxPage.current, value + (gesture.dx < 0 ? 1 : -1))));
      }
    },
  }), []);

  useEffect(() => {
    if (!focused) return;
    let alive = true;
    let pending = false;
    const poll = async () => {
      if (!alive || pending || AppState.currentState === 'background') return;
      pending = true;
      setTime(new Date());
      try {
        const [snapshot, device] = await Promise.allSettled([
          Promise.resolve().then(() => NativeModules.MqttModule.hoerweltLauncherState()),
          Promise.resolve().then(() => NativeModules.SystemInfoModule.getSystemInfo()),
        ]);
        if (!alive) return;
        if (snapshot.status === 'fulfilled') {
          const next = JSON.parse(snapshot.value) as LauncherState;
          setInstalled(next.apps);
          setState(next);
        } else setState(null);
        if (device.status === 'fulfilled') setInfo(device.value);
        else setInfo(null);
      } catch {
        if (alive) setState(null);
      } finally { pending = false; }
    };
    const load = () => readLauncherDesign().then(result => {if (alive) setDesign(result);}).catch(() => {});
    const subscription = AppState.addEventListener('change', status => {
      if (status === 'active') { load(); poll(); }
    });
    load();
    poll();
    const timer = setInterval(poll, 1800);
    return () => { alive = false; clearInterval(timer); subscription.remove(); };
  }, [focused]);

  const identity = JSON.stringify(visible.map(app => [app.packageName,
    installed?.find(scope => scope.package === app.packageName)?.version_stamp ?? 'unknown']));
  useEffect(() => {
    let alive = true;
    setIcons({});
    const packages: [string, string][] = JSON.parse(identity);
    for (const [pkg] of packages) {
      AppLauncherModule.getAppIcon(pkg, 96).then(uri => {
        if (alive && uri) setIcons(previous => ({...previous, [pkg]: uri}));
      }).catch(() => {});
    }
    return () => {alive = false;};
  }, [identity]);

  const player = state?.player && visible.some(app => app.packageName === state.player?.package) ? state.player : null;
  const playStatus = player ? timeStatus(appStates.get(player.package)) : undefined;
  const launch = (pkg: string) => {
    const status = timeStatus(appStates.get(pkg));
    if (status.blocked) Alert.alert('Diese App ist gerade nicht verfügbar', status.label);
    else onLaunch(pkg);
  };
  const transport = async () => {
    if (!player?.transport || sending) return;
    setSending(true);
    try {
      const result = JSON.parse(await NativeModules.MqttModule.hoerweltLauncherTransport(player.package, player.transport));
      if (!result.executed) Alert.alert('Wiedergabe', 'Wiedergabe ist gerade nicht verfügbar.');
    } catch { Alert.alert('Wiedergabe', 'Die Medien-App antwortet gerade nicht.'); }
    finally { setSending(false); }
  };

  const icon = (pkg: string, label: string, cover?: string | null) => {
    const uri = cover || icons[pkg];
    return uri ? <Image source={{uri}} resizeMode="contain" style={styles.appImage}
      onError={() => {if (!cover) setIcons(previous => ({...previous, [pkg]: ''}));}} /> :
      <View style={[styles.iconFallback, {backgroundColor: colors.background}]}>
        <Text style={{color: colors.accent, fontWeight: '700'}}>{label.slice(0, 2).toLocaleUpperCase('de-DE')}</Text>
      </View>;
  };

  return <View style={[styles.root, {backgroundColor: colors.background}]} onLayout={({nativeEvent}) => {
    const {width, height} = nativeEvent.layout;
    setDimensions(previous => previous.width === width && previous.height === height ? previous : {width, height});
  }}>
    {wallpaper && <Image source={wallpaper} style={StyleSheet.absoluteFill} resizeMode="cover"
      accessible={false} onError={() => setMissingBackground(background + (asset ?? ''))} />}
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade]} />
    <View style={styles.chrome}>
      <Pressable onPress={onParents} accessibilityRole="button" accessibilityLabel="Hörwelt Elternmodus"
        style={[styles.shortcut, {backgroundColor: colors.card}]}>
        <Text style={[styles.brand, {color: colors.text}]}>Hörwelt</Text>
      </Pressable>
      <View style={styles.chromeRight}>
        <Pressable onPress={onWifi} accessibilityRole="button" accessibilityLabel="WLAN"
          style={[styles.shortcut, {backgroundColor: colors.card}]}>
          <Icon name="wifi" size={17} color={colors.hearing}/>
          <Text style={{color: colors.text}}>{info?.wifi?.isConnected ? 'WLAN' : 'WLAN · –'}</Text>
        </Pressable>
        <View style={[styles.shortcut, {backgroundColor: colors.card}]} accessibilityLabel="Akku">
          <Text style={{color: colors.muted}}>{typeof info?.battery?.level === 'number' ? info.battery.level + ' %' : '–'}</Text>
        </View>
      </View>
    </View>
    <ScrollView style={styles.scroller} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View onLayout={selected === 0 ? ({nativeEvent}) => {
        const h = Math.ceil(nativeEvent.layout.height);
        setHeaderHeight(value => value === h ? value : h);
      } : undefined}>
        <View style={[styles.dateBlock, {backgroundColor: colors.background}]}>
          {state?.status_bar_visible === false && <Text style={[styles.clock, {color: colors.text}, selected > 0 && styles.compactClock]}>{nowTime(time)}</Text>}
          <Text style={[styles.date, {color: colors.muted}]}>{nowDate(time)}</Text>
        </View>
        <View style={[styles.budgets, {backgroundColor: colors.card}]}>
          <View style={styles.budget}><Text style={{color: colors.muted}}>Hörzeit</Text>
            <Text style={[styles.budgetValue, {color: colors.hearing}]}>{timeStatus(state?.device, false).label}</Text></View>
          <View style={styles.budget}><Text style={{color: colors.muted}}>Bildschirmzeit</Text>
            <Text style={[styles.budgetValue, {color: colors.screen}]}>{timeStatus(state?.screen, false).label}</Text></View>
        </View>
        {selected === 0 && player && <View style={[styles.player, {backgroundColor: colors.card}]}>
          <Pressable style={styles.openCard} onPress={() => launch(player.package)} accessibilityRole="button"
            accessibilityLabel={player.app + ' öffnen'}>
            {icon(player.package, player.app, player.cover)}
            <View style={styles.playerText}>
              <Text style={[styles.eyebrow, {color: colors.accent}]}>Weiterhören</Text>
              <Text numberOfLines={2} style={[styles.track, {color: colors.text}]}>{player.title || player.app}</Text>
              <Text numberOfLines={2} style={{color: colors.muted}}>
                {[player.title ? player.app : null,
                  typeof player.estimated_position_ms === 'number' ? position(player.estimated_position_ms) : null,
                  typeof player.duration_ms === 'number' ? 'von ' + position(player.duration_ms) : null,
                  playStatus?.blocked ? playStatus.label : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Pressable>
          {player.transport && <Pressable style={[styles.play, {backgroundColor: colors.accent}]}
            accessibilityRole="button" accessibilityLabel={player.transport === 'play' ? 'Wiedergabe' : 'Pause'}
            onPress={transport} disabled={sending}>
            <Text style={[styles.playText, {color: colors.background}]}>{player.transport === 'play' ? '▶' : 'Ⅱ'}</Text>
          </Pressable>}
        </View>}
      </View>
      <Text style={[styles.heading, {color: colors.text, backgroundColor: colors.background}]}>{selected === 0 ? 'Meine Apps' : current.name}</Text>
      <View {...swipe.panHandlers} style={[styles.grid, {gap: metrics.gap}]}>
        {current.apps.map(app => {
          const label = appStates.get(app.packageName)?.app || app.displayName || app.packageName;
          const status = timeStatus(appStates.get(app.packageName));
          return <Pressable key={app.packageName} onPress={() => launch(app.packageName)}
            accessibilityRole="button" accessibilityLabel={label + ', ' + status.label}
            style={[styles.tile, {width: metrics.tileWidth, minHeight: metrics.tileHeight, backgroundColor: colors.card}]}>
            {icon(app.packageName, label)}
            <Text numberOfLines={2} style={[styles.tileLabel, {color: colors.text}]}>{label}</Text>
            <Text numberOfLines={2} style={[styles.tileTime, {color: status.blocked ? colors.blocked : colors.muted}]}>{status.label}</Text>
          </Pressable>;
        })}
      </View>
      {!visible.length && <Text style={[styles.empty, {color: colors.muted, backgroundColor: colors.background}]}>Hier erscheinen freigegebene Apps.</Text>}
    </ScrollView>
    {pages.length > 1 && <View style={[styles.navigation, {backgroundColor: colors.card}]}>
      <Pressable style={styles.navButton} onPress={() => setPage(0)} accessibilityRole="button"
        accessibilityState={{selected: selected === 0}}><Text style={{color: colors.accent}}>Start</Text></Pressable>
      {selected > 0 && <Pressable style={styles.navButton} onPress={() => setPage(selected - 1)} accessibilityRole="button">
        <Text style={{color: colors.text}}>Zurück</Text></Pressable>}
      <Text style={{color: colors.muted}} accessibilityLiveRegion="polite">{selected + 1} / {pages.length}</Text>
      {selected < pages.length - 1 && <Pressable style={styles.navButton} onPress={() => setPage(selected + 1)}
        accessibilityRole="button"><Text style={{color: colors.accent}}>{selected === 0 ? 'Apps' : 'Weiter'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  root: {flex: 1},
  safeArea: {flex: 1, backgroundColor: '#11182D'},
  shade: {backgroundColor: 'rgba(0,0,0,0.12)'},
  chrome: {marginHorizontal: 16, marginTop: 6, marginBottom: 4, flexDirection: 'row', justifyContent: 'space-between', gap: 5},
  chromeRight: {flexDirection: 'row', flexShrink: 1, alignItems: 'center', gap: 5},
  brand: {fontSize: 16, fontWeight: '800'},
  shortcut: {minHeight: 48, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12, gap: 4},
  scroller: {flex: 1},
  content: {paddingHorizontal: 16, paddingBottom: 8},
  dateBlock: {alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 6},
  clock: {fontSize: 36, fontWeight: '800', fontVariant: ['tabular-nums']},
  compactClock: {fontSize: 22},
  date: {fontSize: 14, fontWeight: '500'},
  budgets: {flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 15, gap: 10, marginBottom: 8},
  budget: {flex: 1, gap: 1}, budgetValue: {fontWeight: '800', fontSize: 16},
  player: {flexDirection: 'row', alignItems: 'center', padding: 8, borderRadius: 15, gap: 7},
  playerText: {flex: 1}, eyebrow: {fontSize: 11, fontWeight: '800'}, track: {fontSize: 14, fontWeight: '700'},
  openCard: {flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9},
  play: {width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center'},
  playText: {color: '#111827', fontWeight: '900', fontSize: 18},
  heading: {fontWeight: '800', fontSize: 18, marginVertical: 7, alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 6},
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  tile: {borderRadius: 14, paddingVertical: 6, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', gap: 2},
  tileLabel: {textAlign: 'center', fontSize: 13, fontWeight: '700'},
  tileTime: {textAlign: 'center', fontSize: 11},
  appImage: {width: 38, height: 38, borderRadius: 9},
  iconFallback: {width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center'},
  empty: {padding: 12, borderRadius: 8},
  navigation: {marginHorizontal: 16, marginBottom: 5, borderRadius: 14, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-evenly', flexWrap: 'wrap'},
  navButton: {paddingHorizontal: 8, minHeight: 48, justifyContent: 'center'},
});
