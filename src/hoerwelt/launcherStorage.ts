import AsyncStorage from '@react-native-async-storage/async-storage';
import {BUILTIN_THEMES, DEFAULT_DESIGN, LauncherSettings, checkedAppearance, checkedPalette} from './launcherModel';

export const DESIGN_KEY = '@hoerwelt_launcher_design_v1';
export const LOCAL_PICTURE = /^file:\/\/\/[^?#]+\/hoerwelt_design\/bild-[0-9a-f]{32}\.jpg$/;
const assetKey = /^[a-z][a-z0-9-]{0,39}$/;

export async function readLauncherDesign(): Promise<LauncherSettings> {
  const contents = await AsyncStorage.getItem(DESIGN_KEY);
  if (!contents) return DEFAULT_DESIGN;
  try {
    const saved: Partial<LauncherSettings> = JSON.parse(contents);
    if (saved?.version !== 1) return DEFAULT_DESIGN;
    const entries = <T>(record: Record<string, T> | undefined): [string, T][] =>
      record && typeof record === 'object' && !Array.isArray(record) ? Object.entries(record) : [];
    const key = (v: unknown): v is string =>
      typeof v === 'string' && assetKey.test(v) && !['constructor','prototype'].includes(v);
    const palettes = Object.fromEntries(entries(saved.palettes)
      .filter(([id, v]) => key(id) && typeof v?.name === 'string' && checkedPalette(v.colors)));
    const pictures = Object.fromEntries(entries(saved.pictures)
      .filter(([id, v]) => key(id) && v?.id === id && typeof v.name === 'string' && LOCAL_PICTURE.test(v.uri)));
    const themes = Object.fromEntries(entries(saved.themes)
      .filter(([id, v]) => key(id) && v?.id === id && typeof v.name === 'string' && key(v.palette) && key(v.background)));
    const apps = Object.fromEntries(entries(saved.layout?.apps).filter(([id, v]) =>
      /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(id) &&
      Number.isInteger(v?.page) && v.page >= 0 && v.page < 24 && Number.isInteger(v.order)));
    const pages = Object.fromEntries(entries(saved.layout?.pages).filter(([id, v]) =>
      /^\d{1,2}$/.test(id) && typeof v === 'string' && v.length <= 32));
    return {version: 1, themes, palettes, pictures, theme: key(saved.theme) ? saved.theme : DEFAULT_DESIGN.theme,
      palette: key(saved.palette) ? saved.palette : null, background: key(saved.background) ? saved.background : null,
      ...(saved.appearance ? {appearance: checkedAppearance(saved.appearance)} : {}),
      layout: {apps, pages, columns: saved.layout?.columns === 4 ? 4 : 3,
        start: typeof saved.layout?.start === 'number' && Number.isInteger(saved.layout.start) &&
          saved.layout.start >= 0 && saved.layout.start < 24 ? saved.layout.start : 0}};
  } catch {
    return DEFAULT_DESIGN;
  }
}

export function saveLauncherDesign(settings: LauncherSettings) {
  return AsyncStorage.setItem(DESIGN_KEY, JSON.stringify(settings));
}

export const BUILTIN_PICTURES: Record<keyof typeof BUILTIN_THEMES, number> = {
  space: require('../assets/hoerwelt/space-c2.jpg'),
  adventure: require('../assets/hoerwelt/adventure-c2.jpg'),
  neon: require('../assets/hoerwelt/neon-c2.jpg'),
  comic: require('../assets/hoerwelt/comic-c2.jpg'),
  ocean: require('../assets/hoerwelt/ocean-c2.jpg'),
  huehner: require('../assets/hoerwelt/huehner-c2.jpg'),
  insekten: require('../assets/hoerwelt/insekten-c2.jpg'),
  lava: require('../assets/hoerwelt/lava-c2.jpg'),
  hippie: require('../assets/hoerwelt/hippie-c2.jpg'),
  modern: require('../assets/hoerwelt/modern-c2.jpg'),
};
