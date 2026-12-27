export type Palette = {
  background: string; card: string; text: string; muted: string;
  accent: string; hearing: string; screen: string; blocked: string;
};
type Theme = {id: string; name: string; palette: string; background: string};
type Picture = {id: string; name: string; uri: string};
export type Layout = {
  columns: 3 | 4; start: number; pages: Record<string, string>;
  apps: Record<string, {page: number; order: number}>;
};
export type Appearance = {
  zoom: number; x: number; y: number; dim: number; opacity: number; icon: number;
  accent: string | null; tiles: 'free' | 'soft' | 'classic';
};
export const DEFAULT_APPEARANCE: Appearance = {
  zoom: 1, x: 0, y: 0, dim: 0.26, opacity: 0.72, icon: 52, accent: null, tiles: 'free',
};
export type LauncherSettings = {
  version: 1; theme: string; palette: string | null; background: string | null;
  layout: Layout;
  appearance?: Appearance;
  themes: Record<string, Theme>; palettes: Record<string, {name: string; colors: Palette}>;
  pictures: Record<string, Picture>;
};

const palette = (background: string, card: string, accent: string, hearing: string, screen: string): Palette =>
  ({background, card, accent, hearing, screen, text: '#F8FAFC', muted: '#C0CCE4', blocked: '#FFB7BF'});

export const BUILTIN_PALETTES = {
  space: palette('#102C41', '#263F55', '#94E2CC', '#94E2CC', '#ADC8FF'),
  adventure: palette('#17281E', '#263A2E', '#C7EEAC', '#C7EEAC', '#FFDA92'),
  neon: palette('#15102A', '#2D2142', '#E8B4FF', '#8CF5F7', '#FFB6EA'),
  comic: palette('#261B35', '#3E2A4D', '#FFE188', '#C7E9FF', '#FFE188'),
  ocean: palette('#0B2639', '#173A4D', '#A1EBF0', '#A1EBF0', '#FFF1B0'),
  huehner: palette('#2A211E', '#3F2B26', '#FFD6A0', '#FFD6A0', '#C9E9B2'),
  insekten: palette('#112D2C', '#183F37', '#D6F2AA', '#DDFA9F', '#BEE2FF'),
  lava: palette('#27191F', '#422733', '#FFBB91', '#FFBB91', '#FFBCE0'),
  hippie: palette('#261E3A', '#3C2C53', '#FFD2EA', '#BAF5E3', '#FFD2EA'),
  modern: palette('#191F29', '#2A333F', '#CFDDFC', '#BCF1D3', '#FFD6AC'),
};

export const BUILTIN_THEMES: Record<string, Theme> = Object.fromEntries(
  Object.entries({space: 'Space', adventure: 'Adventure', neon: 'Neon', comic: 'Comic', ocean: 'Ocean',
    modern: 'Modern', huehner: 'Hühner', insekten: 'Insekten', lava: 'Lava', hippie: 'Hippie-Batik'}).map(([id, name]) => {
    return [id, {id, name, palette: id, background: id}];
  }),
);
export const DEFAULT_DESIGN: LauncherSettings = {
  version: 1, theme: 'space', palette: null, background: null,
  layout: {columns: 3, start: 0, pages: {}, apps: {}},
  themes: {}, palettes: {}, pictures: {},
};

export function resolveDesign(settings: LauncherSettings) {
  const theme = settings.themes[settings.theme] ?? BUILTIN_THEMES[settings.theme] ?? BUILTIN_THEMES.space;
  const colors = (id: string) => settings.palettes[id]?.colors ?? BUILTIN_PALETTES[id as keyof typeof BUILTIN_PALETTES];
  const background = (id: string | null) =>
    id && (id === 'none' || own(BUILTIN_THEMES, id) || own(settings.pictures, id)) ? id : null;
  const base = (settings.palette ? colors(settings.palette) : undefined) ?? colors(theme.palette) ?? BUILTIN_PALETTES.space;
  const appearance = checkedAppearance(settings.appearance);
  const accent = appearance.accent;
  return {theme, appearance, colors: accent && contrast(accent, base.card) >= 4.5 && contrast(accent, base.background) >= 4.5
    ? {...base, accent} : base,
    background: background(settings.background) ?? background(theme.background) ?? 'none'};
}

const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);
const safeId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(id) && id !== 'constructor' && id !== 'prototype';
const validName = (name: unknown): name is string =>
  typeof name === 'string' && name.trim().length > 0 && name.length <= 48 && !/[\x00-\x1f]/.test(name);
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const hex = (v: unknown): v is string => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v);
export function checkedAppearance(value: unknown): Appearance {
  const data = isObject(value) ? value : {};
  const range = (key: keyof Appearance, min: number, max: number, fallback: number) => {
    const n = data[key];
    return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {zoom: range('zoom', 1, 2.5, 1), x: range('x', -1, 1, 0), y: range('y', -1, 1, 0),
    dim: range('dim', 0.16, 0.85, 0.26), opacity: range('opacity', 0.55, 1, 0.72),
    icon: range('icon', 40, 66, 52), accent: hex(data.accent) ? data.accent : null,
    tiles: data.tiles === 'soft' || data.tiles === 'classic' ? data.tiles : 'free'};
}
export function opacity(color: string, alpha: number) {
  return color + Math.round(alpha * 255).toString(16).padStart(2, '0');
}
export function elapsedLabel(ms: number, words = false) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = seconds % 60;
  if (words) return [hours ? hours + ' Std.' : '', minutes ? minutes + ' Min.' : '', rest || !seconds ? rest + ' Sek.' : ''].filter(Boolean).join(' ');
  return (hours ? hours + ':' + String(minutes).padStart(2, '0') : String(minutes)) + ':' + String(rest).padStart(2, '0');
}
export function mediaProgress(position: unknown, duration: unknown) {
  const total = typeof duration === 'number' && Number.isFinite(duration) && duration > 0 ? duration : null;
  const current = typeof position === 'number' && Number.isFinite(position) && position >= 0
    ? total === null ? position : Math.min(position, total) : null;
  return {current, total, remaining: current !== null && total !== null ? total - current : null,
    fraction: current !== null && total !== null ? current / total : null};
}
/** Display native seconds precisely below an hour, and use hours/minutes above it. */
export function remainingLabel(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  if (whole === 0) return '0:00';
  if (whole >= 3600) return [Math.floor(whole / 3600) + ' Std.',
    Math.floor(whole / 60) % 60 ? Math.floor(whole / 60) % 60 + ' Min.' : ''].filter(Boolean).join(' ');
  return elapsedLabel(whole * 1000, true);
}

export function budgetDial(scope?: TimeScope) {
  const hasDaily = scope?.daily_remaining_seconds !== undefined;
  const rawRemaining = hasDaily ? scope?.daily_remaining_seconds : scope?.remaining_seconds;
  const remaining = typeof rawRemaining === 'number' && Number.isFinite(rawRemaining) ? Math.max(0, rawRemaining)
    : rawRemaining === null ? null : undefined;
  const rawTotal = scope?.effective_budget_seconds;
  const total = typeof rawTotal === 'number' && Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : undefined;
  const unlimited = remaining === null;
  const fraction = typeof remaining === 'number' && total !== undefined ? Math.min(1, remaining / total) : 0;
  const warning = typeof remaining === 'number' && total !== undefined && remaining > 0 &&
    remaining <= Math.min(60, total / 4);
  return {remaining, total, unlimited, fraction, warning};
}
export function showOwnClock(statusBar: boolean | null | undefined, windowFocused: boolean) {
  return statusBar === false && windowFocused;
}

export type WifiInfo = {isEnabled?: boolean; isConnected?: boolean};
export function wifiStatus(info?: WifiInfo | null) {
  if (info?.isEnabled === false) return {icon: 'wifi-off', label: 'WLAN aus'} as const;
  if (info?.isEnabled === true && info.isConnected === true) return {icon: 'wifi', label: 'WLAN verbunden'} as const;
  if (info?.isEnabled === true && info.isConnected === false) return {icon: 'wifi-alert', label: 'WLAN an, ohne Verbindung'} as const;
  return {icon: 'wifi-strength-outline', label: 'WLAN-Status unbekannt', unknown: true} as const;
}
const paletteKeys = Object.keys(BUILTIN_PALETTES.space) as (keyof Palette)[];

function luminance(color: string) {
  const input = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * input[0] + 0.7152 * input[1] + 0.0722 * input[2];
}
function contrast(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function checkedPalette(value: unknown): Palette | null {
  if (!isObject(value) || Object.keys(value).length !== paletteKeys.length ||
    !paletteKeys.every(k => own(value, k) && hex(value[k]))) return null;
  const colors = value as Palette;
  const clear = (ink: string, surface: string) => contrast(ink, surface) >= 4.5;
  return paletteKeys.filter(k => k !== 'background' && k !== 'card')
    .every(k => clear(colors[k], colors.card) && clear(colors[k], colors.background)) ? colors : null;
}

export function importDesign(settings: LauncherSettings, json: string): LauncherSettings {
  if (json.length > 65_536) throw new Error('Die Designdatei ist zu groß.');
  const raw: unknown = JSON.parse(json);
  if (!isObject(raw) || raw.version !== 1 || !safeId(raw.id) || !validName(raw.name)) {
    throw new Error('Ungültiges Designformat. Erwartet wird Version 1.');
  }
  const {id, name} = raw;
  if (own(BUILTIN_THEMES, id) || id === 'none') throw new Error('Diese Kennung ist reserviert.');
  const only = (keys: string[]) => Object.keys(raw).every(key => keys.includes(key));
  if (raw.kind === 'palette' && only(['version', 'kind', 'id', 'name', 'colors'])) {
    const colors = checkedPalette(raw.colors);
    if (!colors) throw new Error('Die Palette braucht acht gültige Farben mit ausreichendem Kontrast.');
    if (!own(settings.palettes, id) && Object.keys(settings.palettes).length >= 24) throw new Error('Paletten-Speicher voll.');
    return {...settings, palettes: {...settings.palettes, [id]: {name, colors}}};
  }
  if (raw.kind === 'theme' && only(['version', 'kind', 'id', 'name', 'palette', 'background']) &&
      safeId(raw.palette) && (own(BUILTIN_PALETTES, raw.palette) || own(settings.palettes, raw.palette)) &&
      safeId(raw.background) && (raw.background === 'none' || own(BUILTIN_THEMES, raw.background) ||
        own(settings.pictures, raw.background))) {
    if (!own(settings.themes, id) && Object.keys(settings.themes).length >= 24) throw new Error('Vorlagen-Speicher voll.');
    return {...settings, themes: {...settings.themes, [id]: {id, name, palette: raw.palette, background: raw.background}}};
  }
  throw new Error('Verwende lokale Bild- und Paletten-Kennungen aus der Designübersicht.');
}

export function gridMetrics(width: number, height: number, scale: number, preferred: 3 | 4, reserved: number) {
  const usable = Math.max(0, width - 32);
  const columns = scale >= 1.25 || usable < 297 ? 2 : preferred === 4 && usable >= 348 ? 4 : 3;
  const gap = 8;
  const tileWidth = Math.max(48, Math.floor((usable - (columns - 1) * gap) / columns));
  const tileHeight = Math.ceil(52 + 39 * Math.max(1, scale));
  const rows = Math.max(1, Math.min(3, Math.floor((height - reserved + gap) / (tileHeight + gap))));
  return {columns, gap, tileWidth, tileHeight, capacity: columns * rows};
}

export function appPages<T extends {packageName: string}>(apps: T[], layout: Layout, capacity: number) {
  const groups = new Map<number, T[]>();
  for (const app of apps) {
    const page = layout.apps[app.packageName]?.page ?? 0;
    groups.set(page, [...(groups.get(page) ?? []), app]);
  }
  const pages = Array.from(groups.keys()).sort((a, b) => a - b).flatMap(page => {
    const group = groups.get(page)!.sort((a, b) =>
      (layout.apps[a.packageName]?.order ?? Number.MAX_SAFE_INTEGER) -
      (layout.apps[b.packageName]?.order ?? Number.MAX_SAFE_INTEGER));
    const name = layout.pages[page] || (page === 0 ? 'Start' : 'Apps ' + (page + 1));
    return Array.from({length: Math.ceil(group.length / capacity)}, (_, index) => ({
      key: page + ':' + index, page, name: index ? name + ' · ' + (index + 1) : name,
      apps: group.slice(index * capacity, (index + 1) * capacity),
    }));
  });
  const start = pages.findIndex(page => page.page === layout.start);
  if (start > 0) pages.unshift(...pages.splice(start, 1));
  return pages.length ? pages : [{key: '0:0', page: 0, name: 'Start', apps: [] as T[]}];
}

export type TimeScope = {
  category?: 'hearing' | 'screen' | 'exempt'; package?: string; app?: string;
  remaining_seconds?: number | null; combined_remaining_seconds?: number | null;
  block_reasons?: string[]; combined_block_reasons?: string[];
  daily_remaining_seconds?: number | null;
  device_locked?: boolean;
  effective_budget_seconds?: number | null; limits_enabled?: boolean;
  used_seconds?: number; limit_minutes?: number; version_stamp?: string;
};
export function timeStatus(scope: TimeScope | undefined, app = true) {
  const reasons = (app ? scope?.combined_block_reasons : scope?.block_reasons) ?? [];
  const remaining = app ? scope?.combined_remaining_seconds : scope?.remaining_seconds;
  if (scope?.device_locked === true || reasons.includes('device_lock')) return {label: 'Handy gesperrt', blocked: true};
  if (reasons.includes('teams_supervision_required')) return {label: 'Telefon nur mit Elternfreigabe', blocked: true};
  if (reasons.some(reason => reason.endsWith('manual'))) return {label: 'Manuell gesperrt', blocked: true};
  if (reasons.some(reason => reason.endsWith('schedule'))) return {label: 'Außerhalb der Nutzungszeit', blocked: true};
  if (reasons.some(reason => reason.endsWith('access_required'))) return {label: 'Überwachung fehlt', blocked: true};
  if (remaining === 0 || reasons.some(reason => reason.endsWith('daily_limit'))) {
    const label = reasons.includes('app_daily_limit') ? 'Individuelles App-Limit erreicht' :
      reasons.includes('screen_daily_limit') ? 'Bildschirmzeit aufgebraucht' :
        reasons.includes('hearing_daily_limit') ? 'Hörzeit aufgebraucht' : 'Keine Zeit mehr';
    return {label, blocked: true};
  }
  if (remaining === null) return {label: scope?.category === 'exempt' ? 'Ausgenommen' : 'Unbegrenzt', blocked: false};
  if (typeof remaining === 'number' && remaining > 0) return {
    label: 'Noch ' + remainingLabel(remaining), blocked: false,
  };
  return {label: 'Zeitstatus unbekannt', blocked: false};
}

export function moveApp(layout: Layout, packages: string[], pkg: string, direction: -1 | 1, acrossPages: boolean): Layout {
  const current = layout.apps[pkg]?.page ?? 0;
  const page = acrossPages ? Math.max(0, Math.min(23, current + direction)) : current;
  if (acrossPages && page === current) return layout;
  const same = packages.filter(key => (layout.apps[key]?.page ?? 0) === page)
    .sort((a, b) => (layout.apps[a]?.order ?? Number.MAX_SAFE_INTEGER) - (layout.apps[b]?.order ?? Number.MAX_SAFE_INTEGER));
  const index = same.indexOf(pkg);
  if (index >= 0) same.splice(index, 1);
  same.splice(index < 0 ? same.length : Math.max(0, Math.min(same.length, index + direction)), 0, pkg);
  const apps = {...layout.apps};
  same.forEach((key, order) => { apps[key] = {page, order}; });
  return {...layout, apps};
}
