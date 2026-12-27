import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Animated, AppState, DeviceEventEmitter, Image, NativeModules, PanResponder, Pressable, ScrollView,
  StyleSheet, Text, ToastAndroid, View, useWindowDimensions} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import Icon from './Icon';
import HoerweltArc from './HoerweltArc';
import HoerweltWifiStatus from './HoerweltWifiStatus';
import HoerweltQuickMenu from './HoerweltQuickMenu';
import HoerweltBluetoothAudio from './HoerweltBluetoothAudio';
import AppLauncherModule from '../utils/AppLauncherModule';
import {TEAMS_PACKAGE, type ManagedApp} from '../types/managedApps';
import {appPages, budgetDial, DEFAULT_DESIGN, elapsedLabel, gridMetrics, mediaProgress, opacity,
  remainingLabel, resolveDesign, showOwnClock, timeStatus, wifiStatus, type LauncherSettings, type Palette, type TimeScope, type WifiInfo} from '../hoerwelt/launcherModel';
import {BUILTIN_PICTURES, readLauncherDesign} from '../hoerwelt/launcherStorage';

type Player = {package: string; app: string; title?: string | null; subtitle?: string | null; cover?: string | null;
  playback?: string; estimated_position_ms?: number | null; position_ms?: number | null; duration_ms?: number | null; transport?: 'play' | 'pause' | null};
type LauncherState = {device: TimeScope; screen: TimeScope; apps: TimeScope[]; playing_packages?: string[];
  player?: Player | null; status_bar_visible?: boolean | null; screen_interactive?: boolean;
  hearing_feedback?: string | null; lock_task_active?: boolean; device_owner?: boolean};
type DeviceInfo = {battery?: {level: number; isCharging: boolean}; wifi?: WifiInfo};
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
  const [windowFocused, setWindowFocused] = useState(true);
  const [screenAwake, setScreenAwake] = useState(true);
  const [wifi, setWifi] = useState<WifiInfo | null>(null);
  const [icons, setIcons] = useState<Record<string, string>>({});
  const visible = useMemo(() => apps.filter(app => app.showOnHomeScreen &&
    (installed === null || installed.some(s => s.package === app.packageName))), [apps, installed]);
  useEffect(() => {
    if (!focused) return;
    let alive = true;
    let pending = false;
    let screenOn = true;
    let focusEpoch = 0;
    const poll = async () => {
      if (!alive || pending || !screenOn || AppState.currentState === 'background') return;
      pending = true;
      const epoch = focusEpoch;
      setTime(new Date());
      try {
        const [snapshot, device, wireless] = await Promise.allSettled([
          Promise.resolve().then(() => NativeModules.MqttModule.hoerweltLauncherState()),
          Promise.resolve().then(() => NativeModules.SystemInfoModule.getSystemInfo()),
          Promise.resolve().then(() => NativeModules.WifiControlModule.getWifiInfo()),
        ]);
        if (!alive || !screenOn || epoch !== focusEpoch) return;
        if (snapshot.status === 'fulfilled') {
          const next = JSON.parse(snapshot.value) as LauncherState;
          if (readDesign) launcherStatusBar = next.status_bar_visible;
          else if (launcherStatusBar !== undefined) next.status_bar_visible = launcherStatusBar;
          setInstalled(next.apps);
          setState(next);
          if (next.screen_interactive === false) {
            screenOn = false;
            setScreenAwake(false);
          } else if (next.screen_interactive === true) {
            setScreenAwake(true);
          }
        } else setState(null);
        setWifi(wireless.status === 'fulfilled' ? wireless.value : null);
        setInfo(device.status === 'fulfilled' ? device.value : null);
      } catch {
        if (alive) setState(null);
      } finally {pending = false;}
    };
    const load = () => {if (readDesign) void readLauncherDesign().then(result => {if (alive) setDesign(result);}).catch(() => {});};
    const subscription = AppState.addEventListener('change', status => {
      setActive(status === 'active');
      if (status === 'active') {screenOn = true; load(); void poll();}
    });
    const setHost = (visible: boolean) => {
      if (readDesign) NativeModules.MqttModule?.hoerweltLauncherVisible?.(visible);
    };
    setHost(true);
    const blur = AppState.addEventListener('blur', () => {focusEpoch++; setWindowFocused(false);});
    const focus = AppState.addEventListener('focus', () => {
      focusEpoch++;
      screenOn = true;
      setState(previous => previous ? {...previous, status_bar_visible: null} : previous);
      setWindowFocused(true);
      void poll();
    });
    const display = DeviceEventEmitter.addListener('onScreenStateChanged', (isOn: boolean) => {
      focusEpoch++;
      screenOn = isOn;
      setScreenAwake(isOn);
      if (isOn) void poll();
    });
    load();
    void poll();
    const timer = setInterval(poll, 1000);
    return () => {
      alive = false;
      setHost(false);
      clearInterval(timer);
      subscription.remove(); blur.remove(); focus.remove(); display.remove();
    };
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
  return {design, state, info, wifi, setWifi, windowFocused, screenAwake, time, icons, mutedIcons, visible,
    animate: focused && active && windowFocused && screenAwake && state?.screen_interactive === true};
}

type Data = ReturnType<typeof useLauncherData>;
export default function HoerweltLauncher({apps, focused = true, onLaunch, onParents}: Props) {
  const data = useLauncherData(apps, focused, true);
  const [quick, setQuick] = useState<false | 'quick' | 'bluetooth'>(false);
  const [closeMenu, setCloseMenu] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const [sending, setSending] = useState(false);
  const locked = data.state?.device?.device_locked === true;
  useEffect(() => {
    if (!focused || !data.screenAwake || locked) {setQuick(false); setCloseMenu(false);}
  }, [focused, data.screenAwake, locked]);
  const closeApps = async (pkg: string) => {
    if (closingRef.current || !focused || !data.screenAwake) return;
    closingRef.current = true;
    setClosing(true);
    try {
      const result = JSON.parse(await NativeModules.MqttModule.hoerweltCloseApps(pkg));
      if (result.executed) {
        setCloseMenu(false);
        ToastAndroid.show(pkg ? 'App wird geschlossen' : 'Apps werden geschlossen', ToastAndroid.SHORT);
      } else {
        Alert.alert('Apps schließen', result.error === 'media_stop_unconfirmed'
          ? 'Android konnte die Wiedergabe nicht sicher anhalten. Falls du noch etwas hörst, sag deinen Eltern Bescheid.'
          : 'Nicht alle Apps konnten geschlossen werden. Bitte versuche es noch einmal.');
      }
    } catch {Alert.alert('Apps schließen', 'Das Schließen ist gerade nicht verfügbar.');}
    finally {closingRef.current = false; setClosing(false);}
  };
  const launch = (pkg: string) => {
    const scope = data.state?.apps.find(app => app.package === pkg);
    const status = timeStatus(scope);
    const reasons = scope?.combined_block_reasons ?? [];
    // Recheck technical access in the native launcher, since the display snapshot can be stale.
    const recheckAccess = reasons.length > 0 && reasons.every(reason =>
      reason === 'media_access_required' || reason === 'foreground_access_required');
    if (status.blocked && !recheckAccess) Alert.alert('Diese App ist gerade nicht verfügbar', status.label);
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
  if (locked) {
    const colors = resolveDesign(data.design).colors;
    return <SafeAreaProvider style={styles.root}><SafeAreaView style={[styles.root, {backgroundColor: colors.background}]}>
      <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 24}}>
        <Icon name="lock" size={72} color={colors.text}/>
        <Text style={{fontSize: 24, fontWeight: '700', color: colors.text, textAlign: 'center'}}>Hörwelt ist gerade gesperrt</Text>
        <Text style={{color: colors.muted, textAlign: 'center'}}>Deine Eltern können das Handy wieder freigeben.</Text>
        <Pressable onPress={onParents} accessibilityRole="button" accessibilityLabel="Hörwelt Elternmodus" style={styles.shortcut}>
          <Text style={{color: colors.accent, fontWeight: '700'}}>Elternbereich</Text>
        </Pressable>
      </View>
    </SafeAreaView></SafeAreaProvider>;
  }
  return <SafeAreaProvider style={styles.root}>
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.root} importantForAccessibility={quick ? 'no-hide-descendants' : 'auto'}>
        {closeMenu ? <CloseAppsView data={data} busy={closing} onBack={() => setCloseMenu(false)} onClose={closeApps}/>
          : <LauncherView data={data} design={data.design} onLaunch={launch} onParents={onParents} onQuick={() => setQuick('quick')} onBluetooth={() => setQuick('bluetooth')}
              onTransport={transport} sending={sending} onCloseApps={() => setCloseMenu(true)}/>}

      </View>
      {quick === 'quick' && focused && data.screenAwake && <HoerweltQuickMenu colors={resolveDesign(data.design).colors} wifiChange={data.setWifi} battery={data.info?.battery?.level} onBluetooth={() => setQuick('bluetooth')} onClose={() => setQuick(false)}/>}
      {quick === 'bluetooth' && focused && data.screenAwake && <HoerweltBluetoothAudio colors={resolveDesign(data.design).colors} onClose={() => setQuick(false)}/>}
    </SafeAreaView>
  </SafeAreaProvider>;
}

function CloseAppsView({data, busy, onBack, onClose}: {
  data: Data; busy: boolean; onBack: () => void; onClose: (pkg: string) => void;
}) {
  const {colors} = resolveDesign(data.design);
  const labels = new Map(data.state?.apps.map(app => [app.package, app.app]));
  return <View style={[styles.root, styles.closePanel, {backgroundColor: colors.background}]}>
    <Pressable onPress={onBack} disabled={busy} style={styles.closeRow} accessibilityRole="button" accessibilityLabel="Zurück">
      <Text style={{color: colors.text, fontSize: 16}}>‹ Zurück</Text>
    </Pressable>
    <Pressable onPress={() => onClose('')} disabled={busy} accessibilityRole="button"
      accessibilityLabel="Alle Apps schließen" style={[styles.closeRow, {backgroundColor: colors.accent}]}>
      <Text style={{color: colors.background, fontSize: 17, fontWeight: '700'}}>{busy ? 'Bitte warten …' : 'Alle Apps schließen'}</Text>
    </Pressable>
    <ScrollView style={styles.root}>
      {data.visible.map(app => {
        const label = app.packageName === TEAMS_PACKAGE ? 'Telefon' : labels.get(app.packageName) || app.displayName || app.packageName;
        return <Pressable key={app.packageName} onPress={() => onClose(app.packageName)} disabled={busy}
          accessibilityRole="button" accessibilityLabel={label + ' schließen'}
          style={[styles.closeRow, {backgroundColor: colors.card, flexDirection: 'row', justifyContent: 'space-between'}]}>
          <Text style={{color: colors.text, flex: 1, fontSize: 16}}>{label}</Text>
          <Text style={{color: colors.text, fontSize: 14}}>Schließen</Text>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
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

export function BudgetRing({scope, label, ink, colors, size}: {scope?: TimeScope; label: string; ink: string; colors: Palette; size: number}) {
  const dial = budgetDial(scope);
  const policy = timeStatus(scope, false);
  const value = typeof dial.remaining === 'number' ? remainingLabel(dial.remaining) : dial.unlimited ? '∞' : '–';
  const singleUnit = /^(\d+) (Std\.|Min\.|Sek\.)$/.exec(value);
  const notice = policy.blocked ? policy.label : dial.warning ? 'Bald aufgebraucht' : '';
  const total = dial.total !== undefined ? 'von ' + remainingLabel(dial.total) : dial.unlimited ? 'Unbegrenzt' : 'Zeitstatus unbekannt';
  return <View style={styles.budget} accessible accessibilityLabel={[label, value, total, notice].filter(Boolean).join(', ')}>
    <Text style={[styles.budgetLabel, {color: colors.text}]}>{label}</Text>
    <View style={[styles.dial, {width: size, height: size}]}>
      <View style={[StyleSheet.absoluteFill, {borderWidth: 5, borderRadius: size / 2,
        borderColor: opacity(colors.muted, dial.unlimited ? 0.75 : 0.34)}]}/>
      {HoerweltArc && dial.fraction > 0 && <HoerweltArc testID="budget-colored-arc"
        style={StyleSheet.absoluteFill} fraction={dial.fraction} ink={ink}/>}
      <Text allowFontScaling={false} style={[styles.dialValue, {color: colors.text}, !singleUnit && value.length >= 6 && styles.dialLongValue]}>
        {singleUnit?.[1] ?? value.replace(/ (?!Std\.|Min\.|Sek\.)/g, '\n')}
      </Text>
      {singleUnit && <Text allowFontScaling={false} style={{color: colors.muted, fontSize: 11}}>{singleUnit[2]}</Text>}
    </View>
    <Text numberOfLines={1} style={[styles.dialLabel, {color: colors.muted}]}>{total}</Text>
    <Text numberOfLines={1} style={[styles.notice, {color: colors.muted}]}>{notice || ' '}</Text>
  </View>;
}

export function LauncherView({data, design, onLaunch, onParents, onQuick, onBluetooth, onTransport, sending = false, onCloseApps}: {
  data: Data; design: LauncherSettings; onLaunch?: Actions['onLaunch']; onParents?: () => void;
  onQuick?: () => void; onBluetooth?: () => void; onTransport?: (player: Player) => void; sending?: boolean; onCloseApps?: () => void;
}) {
  const window = useWindowDimensions();
  const [dimensions, setDimensions] = useState({width: 0, height: 0});
  const [headerHeight, setHeaderHeight] = useState(0);
  const [page, setPage] = useState(0);
  const [imageExtent, setImageExtent] = useState<{key: string; ratio: number} | null>(null);
  const [missingBackground, setMissingBackground] = useState<string | null>(null);
  const {state, wifi, windowFocused, time, icons, mutedIcons, visible} = data;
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
    (headerHeight || (player ? 204 : 106)) + 116 + (onCloseApps ? 48 : 0) + Math.max(0, appearance.icon - 52) * 3);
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
  const ownStatus = showOwnClock(state?.status_bar_visible, windowFocused);
  const wireless = wifiStatus(wifi);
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
        {!!onBluetooth && <Pressable onPress={onBluetooth} accessibilityRole="button" accessibilityLabel="Bluetooth Kopfhörer" style={styles.shortcut}>
          <Icon name="headphones" size={22} color={colors.text}/>
        </Pressable>}
        <Pressable onPress={onQuick} accessibilityRole="button" accessibilityLabel="WLAN"
          accessibilityHint={wireless.label + ' · öffnet Schnelleinstellungen'}
          style={styles.shortcut}>
          <HoerweltWifiStatus info={wifi} size={19} color={colors.text}/>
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
        <Text testID="launcher-hearing-feedback" numberOfLines={1} style={[styles.feedback, {color: colors.text}]}>
          {state?.hearing_feedback || ' '}
        </Text>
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
                  {(() => {
                    const unit = /^(kapitel|chapter)\s+\d/i.test(player.subtitle ?? '') ? 'Kapitel: ' :
                      /^(folge|episode)\s+\d/i.test(player.subtitle ?? '') ? 'Folge: ' : '';
                    return unit ? unit + 'noch ' + remainingLabel(Math.ceil(progress.remaining! / 1000)) :
                      'Noch ' + remainingLabel(Math.ceil(progress.remaining! / 1000));
                  })()}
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
          const label = pkg === TEAMS_PACKAGE ? 'Telefon' : scope?.app || app.displayName || pkg;
          const status = timeStatus(scope);
          const remaining = scope?.combined_remaining_seconds;
          const active = playing.has(pkg);
          const brief = status.blocked ? 'Gesperrt'
            : typeof remaining === 'number' && remaining > 0 ? remainingLabel(remaining)
            : status.label.replace('Zeitstatus ', '');
          return <Pressable key={pkg} onPress={() => onLaunch?.(pkg)} accessibilityRole="button"
            accessibilityLabel={label + ', ' + status.label + (active ? ', läuft' : '')}
            style={[styles.tile, {width: metrics.tileWidth, minHeight: metrics.tileHeight},
              appearance.tiles !== 'free' && {backgroundColor: opacity(colors.card, appearance.tiles === 'soft' ? 0.35 : appearance.opacity)}]}>
            <View style={[styles.iconFrame, {borderColor: active ? colors.accent : 'transparent'}]}>
              {pkg === TEAMS_PACKAGE ? <View style={[styles.fallback, {width: appearance.icon, height: appearance.icon}]}>
                <Icon name="phone" size={Math.round(appearance.icon * 0.7)} color={status.blocked ? colors.muted : colors.accent}/>
              </View> : <AppPicture uri={status.blocked ? mutedIcons[pkg] || icons[pkg] : icons[pkg]} label={label}
                size={appearance.icon} colors={colors} muted={status.blocked}/>}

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
    {onCloseApps && <Pressable onPress={onCloseApps} accessibilityRole="button" accessibilityLabel="Apps schließen"
      style={styles.closeShortcut}>
      <Text style={{color: colors.text, fontSize: 14, fontWeight: '700'}}>Apps schließen</Text>
    </Pressable>}
  </View>;
}

const textShadow = {textShadowColor: '#031321', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 3};
const styles = StyleSheet.create({
  root: {flex: 1},
  safeArea: {flex: 1, backgroundColor: '#102C41'},
  closeShortcut: {minHeight: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 20},
  closePanel: {padding: 16, gap: 8},
  closeRow: {minHeight: 52, borderRadius: 12, justifyContent: 'center', padding: 12, marginBottom: 8, alignItems: 'center', gap: 8},
  chrome: {marginHorizontal: 10, paddingVertical: 2, minHeight: 55, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  compactChrome: {flexWrap: 'wrap'},
  shortcut: {minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 3},
  brand: {fontSize: 13, fontWeight: '800', ...textShadow},
  dateBlock: {position: 'absolute', left: '22%', right: '22%', alignItems: 'center'},
  compactDate: {width: '100%', alignItems: 'center'},
  clock: {fontWeight: '700', fontSize: 28, fontVariant: ['tabular-nums'], ...textShadow},
  date: {fontSize: 11, textAlign: 'center', ...textShadow},
  chromeRight: {marginLeft: 'auto', alignItems: 'center', justifyContent: 'flex-end', flexDirection: 'row'},
  content: {paddingHorizontal: 16, paddingTop: 3, paddingBottom: 4},
  budgets: {flexDirection: 'row', alignItems: 'stretch', borderWidth: 1, borderRadius: 20, paddingVertical: 5, marginBottom: 8},
  budget: {flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingHorizontal: 2},
  budgetLabel: {fontWeight: '600', fontSize: 13, textAlign: 'center'},
  dial: {alignItems: 'center', justifyContent: 'center'},
  dialValue: {fontWeight: '800', fontSize: 23, fontVariant: ['tabular-nums'], includeFontPadding: false},
  dialLongValue: {fontSize: 11, lineHeight: 14, textAlign: 'center'},
  dialLabel: {fontSize: 11, textAlign: 'center'},
  notice: {fontSize: 10, textAlign: 'center'},
  feedback: {fontSize: 11, textAlign: 'center', marginBottom: 3},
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

