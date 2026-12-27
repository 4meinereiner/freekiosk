import {appPages, BUILTIN_PALETTES, DEFAULT_DESIGN, gridMetrics, importDesign, moveApp, resolveDesign,
  timeStatus} from '../src/hoerwelt/launcherModel';
import {DESIGN_KEY, readLauncherDesign, saveLauncherDesign} from '../src/hoerwelt/launcherStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';

const apps = Array.from({length: 12}, (_, number) => ({packageName: 'org.hoerwelt.app' + number}));
test('A15 capacity, four columns and large font use the available window', () => {
  expect(gridMetrics(384, 832, 1, 3, 380)).toMatchObject({columns: 3, capacity: 9});
  expect(gridMetrics(384, 832, 1, 4, 380)).toMatchObject({columns: 4, capacity: 12});
  expect(gridMetrics(330, 360, 1.4, 4, 310)).toMatchObject({columns: 2, capacity: 2});
});
test('keeps zero or one app on Start and paginates without stale blank pages', () => {
  expect(appPages([], DEFAULT_DESIGN.layout, 9)).toHaveLength(1);
  expect(appPages(apps.slice(0, 1), DEFAULT_DESIGN.layout, 9)[0].apps).toHaveLength(1);
  expect(appPages(apps, DEFAULT_DESIGN.layout, 9).map(page => page.apps.length)).toEqual([9, 3]);
  const layout = moveApp(DEFAULT_DESIGN.layout, apps.map(a => a.packageName), apps[2].packageName, 1, true);
  expect(appPages(apps, {...layout, start: 1}, 9)[0].apps).toEqual([apps[2]]);
  expect(appPages(apps.filter(app => app !== apps[2]), layout, 9).some(page => page.page === 1)).toBe(false);
  expect(appPages([apps[3]], layout, 9)[0].apps).toEqual([apps[3]]);
});
test('formats only native remaining values, including exclusion and block reasons', () => {
  expect(timeStatus({remaining_seconds: 99, combined_remaining_seconds: 300}).label).toBe('Noch 5 Min.');
  expect(timeStatus({combined_remaining_seconds: 15}).label).toBe('Noch 15 Sek.');
  expect(timeStatus({combined_remaining_seconds: null, category: 'exempt'}).label).toBe('Ausgenommen');
  expect(timeStatus({combined_remaining_seconds: null}).label).toBe('Unbegrenzt');
  expect(timeStatus({combined_remaining_seconds: 0, combined_block_reasons: ['screen_daily_limit']}))
    .toEqual({label: 'Bildschirmzeit aufgebraucht', blocked: true});
  expect(timeStatus({combined_remaining_seconds: 0, combined_block_reasons: ['app_schedule']}).blocked).toBe(true);
  expect(timeStatus(undefined).label).toBe('Zeitstatus unbekannt');
});
test('changes template, palette and image independently', () => {
  const customization = {...DEFAULT_DESIGN, palette: 'neon', background: 'ocean'};
  expect(resolveDesign({...customization, theme: 'modern'})).toMatchObject({
    colors: BUILTIN_PALETTES.neon, background: 'ocean',
  });
  expect(resolveDesign({...customization, background: 'none'}).background).toBe('none');
  expect(resolveDesign({...customization, palette: 'unknown'}).colors).toEqual(BUILTIN_PALETTES.space);
});
test('accepts versioned local imports and rejects URLs, scripts, low contrast and huge payloads', () => {
  const palette = {version: 1, kind: 'palette', id: 'morgens', name: 'Morgens', colors: BUILTIN_PALETTES.modern};
  const withPalette = importDesign(DEFAULT_DESIGN, JSON.stringify(palette));
  const theme = {version: 1, kind: 'theme', id: 'meins', name: 'Mein Design', palette: 'morgens', background: 'ocean'};
  expect(importDesign(withPalette, JSON.stringify(theme)).themes.meins.background).toBe('ocean');
  for (const invalid of [{...theme, background: 'https://other.invalid/img'}, {...theme, script: 'x'}, {...theme, version: 2},
    {...palette, colors: {...palette.colors, text: palette.colors.card}}, {...theme, id: 'constructor'}]) {
    expect(() => importDesign(withPalette, JSON.stringify(invalid))).toThrow();
  }
  expect(() => importDesign(withPalette, ' '.repeat(65_537))).toThrow();
});
test('uses local update-stable storage and falls back from damaged config or external picture', async () => {
  await saveLauncherDesign({...DEFAULT_DESIGN, theme: 'ocean', background: 'none'});
  expect(await readLauncherDesign()).toMatchObject({version: 1, theme: 'ocean', background: 'none'});
  await AsyncStorage.setItem(DESIGN_KEY, JSON.stringify({...DEFAULT_DESIGN, pictures: {
    evil: {id: 'evil', name: 'Evil', uri: 'https://external.invalid/'},
  }}));
  expect((await readLauncherDesign()).pictures).toEqual({});
  await AsyncStorage.setItem(DESIGN_KEY, '[broken');
  expect(await readLauncherDesign()).toEqual(DEFAULT_DESIGN);
});

test('Komplettsperre blockiert auch ausgenommene Apps', () => {
  expect(timeStatus({category: 'exempt', device_locked: true, combined_remaining_seconds: null})).toEqual({label: 'Handy gesperrt', blocked: true});
});
