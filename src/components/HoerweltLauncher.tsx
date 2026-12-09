import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Animated, AppState, Image, NativeModules, PanResponder, Pressable, ScrollView,
  StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import Icon from './Icon';
import HoerweltQuickMenu from './HoerweltQuickMenu';
import AppLauncherModule from '../utils/AppLauncherModule';
import type {ManagedApp} from '../types/managedApps';
import {appPages, budgetDial, DEFAULT_DESIGN, elapsedLabel, gridMetrics, mediaProgress, opacity,
  resolveDesign, timeStatus, type LauncherSettings, type Palette, type TimeScope} from '../hoerwelt/launcherModel';
import {BUILTIN_PICTURES, readLauncherDesign} from '../hoerwelt/launcherStorage';

type Player = {package: string; app: string; title?: string | null; subtitle?: string | null; cover?: string | null;
  playback?: string; estimated_position_ms?: number | null; position_ms?: number | null; duration_ms?: number | null; transport?: 'play' | 'pause' | null};
type LauncherState = {device: TimeScope; screen: TimeScope; apps: TimeScope[]; playing_packages?: string[];
  player?: Player | null; status_bar_visible?: boolean | null; screen_interactive?: boolean;
  lock_task_active?: boolean; device_owner?: boolean};
type DeviceInfo = {battery?: {level: number; isCharging: boolean}; wifi?: {isConnected: boolean}};
type Actions = {onLaunch: (pkg: string) => void; onParents: () => void};
type Props = Actions & {apps: ManagedApp[]; focused?: boolean};
const dateFormat = new Intl.DateTimeFormat('de-DE', {weekday: 'long', day: 'numeric', month: 'long'});
const timeFormat = new Intl.DateTimeFormat('de-DE', {hour: '2-digit', minute: '2-digit', hour12: false});

let launcherStatusBar: boolean | null | undefined;
export function useLauncherData(apps: ManagedApp[], focused: boolean, readDesign = false) {
  const [design, setDesign] = useState(DEFAULT_DESIGN);
  const [state, setState] = useState<LauncherState | null>(null);
  const [installed, setInstalled] = useState<LauncherState['apps'] | null>(null);
  const [info, setInfo] = useState<DeviceInfo | null>(null);
  const [time, setTime] = useState(new Date());
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [icons, setIcons] = useState<Record<string, string>>({});
  const visible = useMemo(() => apps.filter(app => app.showOnHomeScreen &&
    (installed === null || installed.some(s => s.package === app.packageName))), [apps, installed]);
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
          if (readDesign) launcherStatusBar = next.status_bar_visible;
          else if (launcherStatusBar !== undefined) next.status_bar_visible = launcherStatusBar;
          setInstalled(next.apps);
          setState(next);
        } else setState(null);
        setInfo(device.status === 'fulfilled' ? device.value : null);
      } catch {
        if (alive) setState(null);
      } finally {pending = false;}
    };
    const load = () => {if (readDesign) void readLauncherDesign().then(result => {if (alive) setDesign(result);}).catch(() => {});};
    const subscription = AppState.addEventListener('change', status => {
      setActive(status === 'active');
      if (status === 'active') {load(); void poll();}
    });
    load();
    void poll();
    const timer = setInterval(poll, 1800);
    return () => {alive = false; clearInterval(timer); subscription.remove();};
  }, [focused, readDesign]);

  const identity = JSON.stringify(visible.map(app => [app.packageName,
    installed?.find(scope => scope.package === app.packageName)?.version_stamp ?? 'unknown']));
  useEffect(() => {
    let alive = true;
    setIcons({});
    if (!focused) return;
    for (const [pkg] of JSON.parse(identity) as [string, string][]) {
      AppLauncherModule.getAppIcon(pkg, 144).then(uri => {
        if (alive && uri) setIcons(previous => ({...previous, [pkg]: uri}));
      }).catch(() => {});
    }
    return () => {alive = false;};
  }, [focused, identity]);
  const [mutedIcons, setMutedIcons] = useState<Record<string, string>>({});
  const blocked = new Set(state?.apps.filter(scope => timeStatus(scope).blocked).map(scope => scope.package));
  const mutedIdentity = JSON.stringify((JSON.parse(identity) as [string, string][]).filter(([pkg]) => blocked.has(pkg)));
  useEffect(() => {
    let alive = true;
    setMutedIcons({});
    if (!focused || !AppLauncherModule.getGrayscaleAppIcon) return;
    for (const [pkg] of JSON.parse(mutedIdentity) as [string, string][]) {
      AppLauncherModule.getGrayscaleAppIcon(pkg, 144).then(uri => {
        if (alive && uri) setMutedIcons(previous => ({...previous, [pkg]: uri}));
      }).catch(() => {});
    }
    return () => {alive = false;};
  }, [focused, mutedIdentity]);
  return {design, state, info, time, icons, mutedIcons, visible, animate: focused && active && state?.screen_interactive === true};
}

type Data = ReturnType<typeof useLauncherData>;
export default function HoerweltLauncher({apps, focused = true, onLaunch, onParents}: Props) {
  const data = useLauncherData(apps, focused, true);
  const [quick, setQuick] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => {if (!focused) setQuick(false);}, [focused]);
  const launch = (pkg: string) => {
    const status = timeStatus(data.state?.apps.find(app => app.package === pkg));
    if (status.blocked) Alert.alert('Diese App ist gerade nicht verfügbar', status.label);
    else onLaunch(pkg);
  };
  const transport = async (player: Player) => {
    if (!player.transport || sending) return;
    setSending(true);
    try {
      const result = JSON.parse(await NativeModules.MqttModule.hoerweltLauncherTransport(player.package, player.transport));
      if (!result.executed) Alert.alert('Wiedergabe', 'Wiedergabe ist gerade nicht verfügbar.');
    } catch {Alert.alert('Wiedergabe', 'Die Medien-App antwortet gerade nicht.');}
    finally {setSending(false);}
  };
  return <SafeAreaProvider style={styles.root}>
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.root} importantForAccessibility={quick ? 'no-hide-descendants' : 'auto'}>
        <LauncherView data={data} design={data.design} onLaunch={launch} onParents={onParents} onQuick={() => setQuick(true)}
          onTransport={transport} sending={sending}/>
      </View>
      {quick && focused && <HoerweltQuickMenu colors={resolveDesign(data.design).colors} onClose={() => setQuick(false)}/>}
    </SafeAreaView>
  </SafeAreaProvider>;
}

function AppPicture({uri, label, size, colors, muted}: {uri?: string | null; label: string; size: number; colors: Palette; muted?: boolean}) {
  const [failed, setFailed] = useState<string | null>(null);
  const box = {width: size, height: size, borderRadius: size * 0.23};
  return uri && uri !== failed
    ? <Image source={{uri}} resizeMode="contain" style={[box, muted && styles.mutedIcon]} onError={() => setFailed(uri)} accessible={false}/>
    : <View style={[box, styles.fallback, {backgroundColor: colors.background}]}>
      <Text style={{color: muted ? colors.muted : colors.accent, fontWeight: '700'}}>{label.slice(0, 2).toLocaleUpperCase('de-DE')}</Text>
    </View>;
}

function Equalizer({animate, color}: {animate: boolean; color: string}) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(progress, {toValue: 1, duration: 440, useNativeDriver: true, isInteraction: false}),
      Animated.timing(progress, {toValue: 0, duration: 440, useNativeDriver: true, isInteraction: false}),
    ]));
    animation.start();
    return () => {animation.stop(); progress.setValue(0);};
  }, [animate, progress]);
  return <View style={styles.equalizer} accessibilityLabel="Wird abgespielt">{[0.35, 0.85, 0.55].map((low, index) =>
    <Animated.View key={index} style={{width: 3, height: 12, borderRadius: 2, backgroundColor: color,
      transform: [{scaleY: progress.interpolate({inputRange: [0, 1], outputRange: [low, 1.15 - low / 2]})}]}}/>)}</View>;
}

function BudgetRing({scope, label, ink, colors, size}: {scope?: TimeScope; label: string; ink: string; colors: Palette; size: number}) {
  const dial = budgetDial(scope);
  const state = timeStatus(scope, false);
  const remain = dial.remaining;
  const fraction = dial.fraction;
  const color = typeof remain === 'number' && remain > 0 && remain < 300 ? colors.blocked : ink;
  const value = typeof remain === 'number' ? (remain < 60 ? remain : Math.floor(remain / 60)) : dial.unlimited ? '∞' : '–';
  const unit = typeof remain === 'number' ? (remain < 60 ? 'Sek.' : 'Min.') : '';
  const shape = {width: size, height: size, borderRadius: size / 2, borderWidth: 6};
  return <View style={styles.budget} accessible accessibilityLabel={label + ', ' + state.label}>
    <Text style={[styles.budgetLabel, {color: colors.text}]}>{label}</Text>
    <View style={[styles.dial, {width: size, height: size}]}>
      <View style={[shape, styles.arc, {borderColor: opacity(ink, 0.22)}]}/>
      {[0, 1].map(half => <View key={half} style={{position: 'absolute', overflow: 'hidden', top: 0,
        left: half === 0 ? size / 2 : 0, width: size / 2, height: size}}>
        <View style={[shape, styles.arc, {left: half === 0 ? -size / 2 : 0, borderColor: 'transparent',
          borderTopColor: color, borderRightColor: color, transform: [{rotate: (Math.min(180, Math.max(0, fraction * 360 - half * 180)) - 135) + 'deg'}]}]}/>
      </View>)}
      <Text allowFontScaling={false} style={[styles.dialValue, {color: colors.text}]}>{value}</Text>
      {!!unit && <Text allowFontScaling={false} style={{color: colors.muted, fontSize: 11}}>{unit}</Text>}
    </View>
    <Text style={[styles.dialLabel, {color: colors.muted}]}>
      {typeof dial.total === 'number' ? 'von ' + elapsedLabel(dial.total * 1000, true) : dial.unlimited ? 'Unbegrenzt' : 'Zeitstatus unbekannt'}
    </Text>
    {state.blocked && <Text style={[styles.dialLabel, {color: colors.blocked}]}>{state.label}</Text>}
  </View>;
}

export function LauncherView({data, design, onLaunch, onParents, onQuick, onTransport, sending = false}: {
  data: Data; design: LauncherSettings; onLaunch?: Actions['onLaunch']; onParents?: () => void;
  onQuick?: () => void; onTransport?: (player: Player) => void; sending?: boolean;
}) {
  const window = useWindowDimensions();
  const [dimensions, setDimensions] = useState({width: 0, height: 0});
  const [headerHeight, setHeaderHeight] = useState(0);
  const [page, setPage] = useState(0);
  const [imageExtent, setImageExtent] = useState<{key: string; ratio: number} | null>(null);
  const [missingBackground, setMissingBackground] = useState<string | null>(null);
  const {state, info, time, icons, mutedIcons, visible} = data;
  const {colors, appearance, background} = resolveDesign(design);
  const width = dimensions.width || window.width;
  const height = dimensions.height || window.height;
  const asset = design.pictures[background]?.uri;
  const pictureKey = background + (asset ?? '');
  const wallpaper = background === 'none' || missingBackground === pictureKey
    ? undefined : asset ? {uri: asset} : BUILTIN_PICTURES[background];
  const player = state?.player && visible.some(app => app.packageName === state.player?.package) ? state.player : null;
  const progress = mediaProgress(player?.playback === 'playing' ? player.estimated_position_ms ?? player.position_ms : player?.position_ms, player?.duration_ms);
  const appStates = new Map(state?.apps.map(app => [app.package, app]));
  const playing = new Set(state?.playing_packages);
  const compact = width < 325 || window.fontScale >= 1.25;
  const metrics = gridMetrics(width, height, window.fontScale, design.layout.columns,
    (headerHeight || (player ? 204 : 106)) + 116 + Math.max(0, appearance.icon - 52) * 3);
  const pages = appPages(visible, design.layout, metrics.capacity);
  const selected = Math.min(page, pages.length - 1);
  const current = pages[selected];
  const maxPage = useRef(0);
  maxPage.current = pages.length - 1;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 16 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.6,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) >= 44) setPage(value => Math.max(0, Math.min(maxPage.current, value + (gesture.dx < 0 ? 1 : -1))));
    },
  }), []);
  const ownStatus = state?.status_bar_visible === false;
  const surface = {backgroundColor: opacity(colors.card, appearance.opacity), borderColor: opacity(colors.muted, 0.25)};
  const sourceRatio = imageExtent?.key === pictureKey ? imageExtent.ratio : width / Math.max(1, height);
  const imageWidth = Math.max(width, height * sourceRatio) * appearance.zoom;
  const imageHeight = Math.max(height, width / Math.max(0.01, sourceRatio)) * appearance.zoom;
  return <View style={[styles.root, {backgroundColor: colors.background, overflow: 'hidden'}]} onLayout={({nativeEvent}) => {
    const next = nativeEvent.layout;
    setDimensions(previous => previous.width === next.width && previous.height === next.height ? previous : next);
  }}>
    {wallpaper && <Image source={wallpaper} accessible={false} resizeMode="cover" resizeMethod="resize"
      style={{position: 'absolute', width: imageWidth, height: imageHeight,
        left: (width - imageWidth) * (appearance.x + 1) / 2, top: (height - imageHeight) * (appearance.y + 1) / 2}}
      onLoad={({nativeEvent}) => {
        const {width: w, height: h} = nativeEvent.source;
        if (w > 0 && h > 0) setImageExtent(previous =>
          previous?.key === pictureKey && previous.ratio === w / h ? previous : {key: pictureKey, ratio: w / h});
      }}
      onError={() => setMissingBackground(pictureKey)}/>}
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, {backgroundColor: opacity('#000000', appearance.dim)}]}/>
    <View style={[styles.chrome, compact && styles.compactChrome]}>
      <Pressable onPress={onParents} accessibilityRole="button" accessibilityLabel="Hörwelt Elternmodus" style={styles.shortcut}>
        <Text style={[styles.brand, {color: colors.text}]}>Hörwelt</Text>
      </Pressable>
      {!compact && <View style={styles.dateBlock}>
        {ownStatus && <Text style={[styles.clock, {color: colors.text}]}>{timeFormat.format(time)}</Text>}
        <Text style={[styles.date, {color: colors.muted}]}>{dateFormat.format(time)}</Text>
      </View>}
      <View style={styles.chromeRight}>
        {ownStatus && <View style={styles.deviceStatus} accessible accessibilityLabel={typeof info?.battery?.level === 'number' && info.battery.level >= 0 ?
          'Akku ' + info.battery.level + ' Prozent' + (info.battery.isCharging ? ', lädt' : '') : 'Akkustand unbekannt'}>
          <Icon name={info?.battery?.isCharging ? 'battery-charging' : 'battery'} size={17} color={colors.muted}/>
          <Text style={[styles.statusText, {color: colors.muted}]}>{typeof info?.battery?.level === 'number' ? info.battery.level + ' %' : '–'}</Text>
        </View>}
        <Pressable onPress={onQuick} accessibilityRole="button" accessibilityLabel="WLAN"
          accessibilityHint={info?.wifi?.isConnected ? 'Verbunden · öffnet Schnelleinstellungen' : 'Öffnet Schnelleinstellungen'}
          style={styles.shortcut}>
          <Icon name="wifi" size={17} color={info?.wifi?.isConnected ? colors.accent : colors.muted}/>
          <Icon name="tune-variant" size={18} color={colors.text}/>
        </Pressable>
      </View>
      {compact && <View style={styles.compactDate}>
        {ownStatus && <Text style={[styles.clock, {color: colors.text}]}>{timeFormat.format(time)}</Text>}
        <Text style={[styles.date, {color: colors.muted}]}>{dateFormat.format(time)}</Text>
      </View>}
    </View>
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View onLayout={selected === 0 ? ({nativeEvent}) => {
        const next = Math.ceil(nativeEvent.layout.height);
        setHeaderHeight(previous => previous === next ? previous : next);
      } : undefined}>
        <View style={[styles.budgets, surface]}>
          <BudgetRing size={compact ? 65 : 75} scope={state?.device} label="Hörzeit" ink={colors.hearing} colors={colors}/>
          <View style={{width: StyleSheet.hairlineWidth, backgroundColor: opacity(colors.muted, 0.3)}}/>
          <BudgetRing size={compact ? 65 : 75} scope={state?.screen} label="Bildschirmzeit" ink={colors.screen} colors={colors}/>
        </View>
        {selected === 0 && player && <View style={[styles.card, surface]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.eyebrow, {color: colors.accent}]}>Weiterhören</Text>
            {['paused', 'playing'].includes(player.playback ?? '') && <Text style={{color: colors.muted, fontSize: 11}}>
              {player.playback === 'playing' ? 'Wird abgespielt' : 'Pausiert'}
            </Text>}
          </View>
          <View style={styles.cardBody}>
            <Pressable onPress={() => onLaunch?.(player.package)} accessibilityRole="button" accessibilityLabel={player.app + ' öffnen'} style={styles.openCard}>
              <AppPicture uri={player.cover || icons[player.package]} label={player.app} size={49} colors={colors}/>
              <View style={styles.playerText}>
                <Text numberOfLines={2} style={[styles.track, {color: colors.text}]}>{player.title || player.app}</Text>
                {(player.title || player.subtitle) && <Text style={{fontSize: 12, color: colors.muted}} numberOfLines={2}>
                  {[player.title ? player.app : '', player.subtitle].filter(Boolean).join(' · ')}
                </Text>}
                {progress.remaining !== null && <Text style={{fontSize: 12, color: colors.accent}}>
                  Rest der Medieneinheit: {elapsedLabel(progress.remaining, true)}
                </Text>}
              </View>
            </Pressable>
            {player.transport && <Pressable style={[styles.play, {backgroundColor: colors.accent}]}
              accessibilityRole="button" accessibilityLabel={player.transport === 'play' ? 'Wiedergabe' : 'Pause'}
              onPress={() => onTransport?.(player)} disabled={sending || !onTransport}>
              <Text style={[styles.playSymbol, {color: colors.background}]}>{player.transport === 'play' ? '▶' : 'Ⅱ'}</Text>
            </Pressable>}
          </View>
          {progress.fraction !== null && <View style={[styles.progress, {backgroundColor: opacity(colors.muted, 0.25)}]}>
            <View style={{width: `${progress.fraction * 100}%` as const, height: '100%', backgroundColor: colors.accent, borderRadius: 3}}/>
          </View>}
          {(progress.current !== null || progress.total !== null) && <View style={styles.cardHeader}>
            <Text style={{color: colors.muted, fontSize: 11}}>{progress.current === null ? '' : elapsedLabel(progress.current)}</Text>
            <Text style={{color: colors.muted, fontSize: 11}}>{progress.total === null ? '' : elapsedLabel(progress.total)}</Text>
          </View>}
        </View>}
      </View>
      <View {...swipe.panHandlers} style={[styles.grid, {gap: metrics.gap}]}>
        {current.apps.map(app => {
          const pkg = app.packageName;
          const scope = appStates.get(pkg);
          const label = scope?.app || app.displayName || pkg;
          const status = timeStatus(scope);
          const remaining = scope?.combined_remaining_seconds;
          const active = playing.has(pkg);
          const brief = status.blocked ? 'Gesperrt'
            : typeof remaining === 'number' && remaining > 0 ? elapsedLabel(remaining * 1000, true).replace(/(Min\.).*/, '$1')
            : status.label.replace('Zeitstatus ', '');
          return <Pressable key={pkg} onPress={() => onLaunch?.(pkg)} accessibilityRole="button"
            accessibilityLabel={label + ', ' + status.label + (active ? ', läuft' : '')}
            style={[styles.tile, {width: metrics.tileWidth, minHeight: metrics.tileHeight},
              appearance.tiles !== 'free' && {backgroundColor: opacity(colors.card, appearance.tiles === 'soft' ? 0.35 : appearance.opacity)}]}>
            <View style={[styles.iconFrame, {borderColor: active ? colors.accent : 'transparent'}]}>
              <AppPicture uri={status.blocked ? mutedIcons[pkg] || icons[pkg] : icons[pkg]} label={label} size={appearance.icon} colors={colors} muted={status.blocked}/>
              {status.blocked ? <View style={[styles.lock, {backgroundColor: colors.background}]}>
                <Icon name="lock" size={13} color={colors.muted}/>
              </View> : active && <Equalizer animate={data.animate} color={colors.accent}/>}
            </View>
            <Text style={[styles.tileLabel, {color: colors.text}]}>{label}</Text>
            <Text style={[styles.tileTime, {color: status.blocked ? colors.blocked : colors.muted}]}>{brief}</Text>
          </Pressable>;
        })}
      </View>
      {!visible.length && <Text style={[styles.empty, {color: colors.muted}]}>Hier erscheinen freigegebene Apps.</Text>}
    </ScrollView>
    {pages.length > 1 && <View style={styles.navigation}>
      <Pressable style={styles.navArrow} onPress={() => setPage(selected - 1)} disabled={selected === 0}
        accessibilityRole="button" accessibilityLabel="Vorherige Seite"><Text style={{color: colors.muted}}>‹</Text></Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dots} contentContainerStyle={styles.dotRow}>
        {pages.map((item, index) => <Pressable style={styles.dotButton} key={item.key}
          onPress={() => setPage(index)} accessibilityRole="button" accessibilityLabel={item.name + ', Seite ' + (index + 1)}
          accessibilityState={{selected: index === selected}}>
          <View style={[styles.dot, {backgroundColor: index === selected ? colors.text : opacity(colors.muted, 0.45)}]}/>
        </Pressable>)}
      </ScrollView>
      <Pressable style={styles.navArrow} onPress={() => setPage(selected + 1)} disabled={selected + 1 >= pages.length}
        accessibilityRole="button" accessibilityLabel="Nächste Seite"><Text style={{color: colors.muted}}>›</Text></Pressable>
    </View>}
  </View>;
}

const textShadow = {textShadowColor: '#031321', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 3};
const styles = StyleSheet.create({
  root: {flex: 1},
  safeArea: {flex: 1, backgroundColor: '#102C41'},
  chrome: {marginHorizontal: 10, paddingVertical: 2, minHeight: 55, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  compactChrome: {flexWrap: 'wrap'},
  shortcut: {minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 3},
  brand: {fontSize: 13, fontWeight: '800', ...textShadow},
  dateBlock: {position: 'absolute', left: '22%', right: '22%', alignItems: 'center'},
  compactDate: {width: '100%', alignItems: 'center'},
  clock: {fontWeight: '700', fontSize: 28, fontVariant: ['tabular-nums'], ...textShadow},
  date: {fontSize: 11, textAlign: 'center', ...textShadow},
  chromeRight: {marginLeft: 'auto', alignItems: 'center', justifyContent: 'flex-end', flexDirection: 'row'},
  deviceStatus: {alignItems: 'center'},
  statusText: {fontSize: 9, ...textShadow},
  content: {paddingHorizontal: 16, paddingTop: 3, paddingBottom: 4},
  budgets: {flexDirection: 'row', alignItems: 'stretch', borderWidth: 1, borderRadius: 20, paddingVertical: 5, marginBottom: 8},
  budget: {flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingHorizontal: 2},
  budgetLabel: {fontWeight: '600', fontSize: 13, textAlign: 'center'},
  dial: {alignItems: 'center', justifyContent: 'center'},
  arc: {position: 'absolute', top: 0},
  dialValue: {fontWeight: '800', fontSize: 23, fontVariant: ['tabular-nums'], includeFontPadding: false},
  dialLabel: {fontSize: 11, textAlign: 'center'},
  card: {borderWidth: 1, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6, gap: 3, marginBottom: 6},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6},
  cardBody: {flexDirection: 'row', alignItems: 'center', gap: 7},
  openCard: {flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8},
  playerText: {flex: 1},
  eyebrow: {fontSize: 13, fontWeight: '800'},
  track: {fontWeight: '800', fontSize: 16},
  play: {width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center'},
  playSymbol: {fontSize: 20, fontWeight: '900'},
  progress: {height: 4, borderRadius: 3, overflow: 'hidden'},
  grid: {flexDirection: 'row', flexWrap: 'wrap', paddingTop: 3},
  tile: {borderRadius: 15, paddingHorizontal: 1, paddingVertical: 2, alignItems: 'center', justifyContent: 'flex-start'},
  tileLabel: {fontSize: 12, textAlign: 'center', fontWeight: '700', ...textShadow},
  tileTime: {fontSize: 11, textAlign: 'center', ...textShadow},
  iconFrame: {borderWidth: 1.5, borderRadius: 17, padding: 2, marginBottom: 2},
  fallback: {justifyContent: 'center', alignItems: 'center'},
  mutedIcon: {opacity: 0.4},
  equalizer: {position: 'absolute', right: -4, bottom: -1, padding: 3, borderRadius: 5, flexDirection: 'row', gap: 2, alignItems: 'flex-end', backgroundColor: '#123536'},
  lock: {position: 'absolute', right: -3, bottom: -1, padding: 3, borderRadius: 5},
  empty: {padding: 10},
  navigation: {flexDirection: 'row', alignItems: 'center', alignSelf: 'center', maxWidth: '100%'},
  dots: {flexGrow: 0, flexShrink: 1},
  dotRow: {alignItems: 'center'},
  dotButton: {minWidth: 36, height: 44, alignItems: 'center', justifyContent: 'center'},
  dot: {borderRadius: 4, width: 7, height: 7},
  navArrow: {width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center'},
});
