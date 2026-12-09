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
export type LauncherSettings = {
  version: 1; theme: string; palette: string | null; background: string | null;
  layout: Layout;
  themes: Record<string, Theme>; palettes: Record<string, {name: string; colors: Palette}>;
  pictures: Record<string, Picture>;
};

const palette = (background: string, card: string, accent: string, hearing: string, screen: string): Palette =>
  ({background, card, accent, hearing, screen, text: '#F8FAFC', muted: '#C0CCE4', blocked: '#FFB7BF'});

export const BUILTIN_PALETTES = {
  space: palette('#11182D', '#222C45', '#94E2CC', '#94E2CC', '#FFC69A'),
  adventure: palette('#17281E', '#263A2E', '#C7EEAC', '#C7EEAC', '#FFDA92'),
  neon: palette('#15102A', '#2D2142', '#E8B4FF', '#8CF5F7', '#FFB6EA'),
  comic: palette('#261B35', '#3E2A4D', '#FFE188', '#C7E9FF', '#FFE188'),
  ocean: palette('#0B2639', '#173A4D', '#A1EBF0', '#A1EBF0', '#FFF1B0'),
  modern: palette('#191F29', '#2A333F', '#CFDDFC', '#BCF1D3', '#FFD6AC'),
};

export const BUILTIN_THEMES: Record<string, Theme> = Object.fromEntries(
  ['Space', 'Adventure', 'Neon', 'Comic', 'Ocean', 'Modern'].map(name => {
    const id = name.toLowerCase();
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
  return {theme, colors: (settings.palette ? colors(settings.palette) : undefined) ?? colors(theme.palette) ?? BUILTIN_PALETTES.space,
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
  used_seconds?: number; limit_minutes?: number; version_stamp?: string;
};
export function timeStatus(scope: TimeScope | undefined, app = true) {
  const reasons = (app ? scope?.combined_block_reasons : scope?.block_reasons) ?? [];
  const remaining = app ? scope?.combined_remaining_seconds : scope?.remaining_seconds;
  if (reasons.some(reason => reason.endsWith('manual'))) return {label: 'Gesperrt', blocked: true};
  if (reasons.some(reason => reason.endsWith('schedule'))) return {label: 'Außerhalb der Nutzungszeit', blocked: true};
  if (reasons.some(reason => reason.endsWith('access_required'))) return {label: 'Überwachung fehlt', blocked: true};
  if (remaining === 0 || reasons.some(reason => reason.endsWith('daily_limit'))) {
    const label = reasons.includes('app_daily_limit') ? 'App-Zeit aufgebraucht' :
      reasons.includes('screen_daily_limit') ? 'Bildschirmzeit aufgebraucht' :
        reasons.includes('hearing_daily_limit') ? 'Hörzeit aufgebraucht' : 'Keine Zeit mehr';
    return {label, blocked: true};
  }
  if (remaining === null) return {label: scope?.category === 'exempt' ? 'Ausgenommen' : 'Unbegrenzt', blocked: false};
  if (typeof remaining === 'number' && remaining > 0) return {
    label: remaining < 60 ? 'Unter 1 Min.' : 'Noch ' + Math.floor(remaining / 60) + ' Min.', blocked: false,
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
