import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {BudgetRing, LauncherView} from '../src/components/HoerweltLauncher';
import {budgetDial, remainingLabel, BUILTIN_PALETTES, DEFAULT_DESIGN, checkedPalette, showOwnClock, wifiStatus,
  type TimeScope, type WifiInfo} from '../src/hoerwelt/launcherModel';
import {createManagedApp} from '../src/types/managedApps';

jest.mock('../src/components/HoerweltArc', () => 'HoerweltArc');
jest.mock('../src/components/HoerweltQuickMenu', () => 'QuickMenu');
jest.mock('../src/components/Icon', () => 'Icon');
jest.mock('../src/utils/AppLauncherModule', () => ({}));

const colors = BUILTIN_PALETTES.space;
async function ring(scope?: TimeScope) {
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { view = ReactTestRenderer.create(<BudgetRing scope={scope} size={75} colors={colors}
    ink={colors.hearing} label="Hörzeit"/>); });
  return view;
}
test.each([0, 1, 25, 49, 50, 51, 75, 99, 100])('native Arc-View receives %i percent', async percent => {
  const view = await ring({effective_budget_seconds: 100, daily_remaining_seconds: percent, remaining_seconds: percent});
  const arcs = view.root.findAllByType('HoerweltArc' as any);
  if (!percent) expect(arcs).toHaveLength(0);
  else expect(arcs[0].props).toMatchObject({fraction: percent / 100, ink: colors.hearing});
  await act(async () => view.unmount());
});
test('neutral track only for unknown, unlimited and exhausted budgets', async () => {
  for (const [scope, label] of [[undefined, '–'], [{daily_remaining_seconds: null}, '∞'],
    [{daily_remaining_seconds: 0, effective_budget_seconds: 240, remaining_seconds: 0}, '0:00']] as const) {
    const view = await ring(scope);
    expect(view.root.findAllByType('HoerweltArc' as any)).toHaveLength(0);
    expect(view.root.findAllByProps({children: label}).length).toBeGreaterThan(0);
    await act(async () => view.unmount());
  }
});
test('daily bonus, tiny budgets and policy restrictions stay distinct in the renderer', async () => {
  const scope = {effective_budget_seconds: 480, daily_remaining_seconds: 120, remaining_seconds: 0};
  for (const [reason, label] of [['manual', 'Manuell gesperrt'], ['schedule', 'Außerhalb der Nutzungszeit']]) {
    const view = await ring({...scope, block_reasons: [reason]});
    expect(view.root.findByType('HoerweltArc' as any).props.fraction).toBe(0.25);
    expect(view.root.findAllByProps({children: label}).length).toBeGreaterThan(0);
    await act(async () => view.unmount());
  }
  expect(budgetDial({effective_budget_seconds: 240, daily_remaining_seconds: 3})).toMatchObject({fraction: 0.0125, warning: true});
  expect(budgetDial({effective_budget_seconds: 240, daily_remaining_seconds: 240}).warning).toBe(false);
  expect(remainingLabel(4500)).toBe('1 Std. 15 Min.');
  expect(remainingLabel(123)).toBe('2 Min. 3 Sek.');
  expect(remainingLabel(3)).toBe('3 Sek.');
});
test('every built-in palette keeps contrast and separate budget inks', () => {
  for (const palette of Object.values(BUILTIN_PALETTES)) {
    expect(checkedPalette(palette)).not.toBeNull();
    expect(palette.hearing).not.toBe(palette.screen);
  }
});
test.each<[WifiInfo | null, string]>([
  [{isEnabled: false, isConnected: true}, 'wifi-off'],
  [{isEnabled: true, isConnected: false}, 'wifi-alert'],
  [{isEnabled: true, isConnected: true}, 'wifi'],
  [null, 'wifi-strength-outline'],
])('returns visibly distinct Wi-Fi state for %p', (info, icon) => expect(wifiStatus(info).icon).toBe(icon));
test('clock is suppressed when the system bar is visible, unconfirmed or window loses focus', () => {
  for (const state of [true, null, undefined]) expect(showOwnClock(state, true)).toBe(false);
  expect(showOwnClock(false, false)).toBe(false);
  expect(showOwnClock(false, true)).toBe(true);
});
test('shared view removes equalizer when playback ends and shows the inline warning', async () => {
  const pkg = 'de.ph1b.audiobook';
  const base = {device: {}, screen: {}, apps: [{package: pkg}], status_bar_visible: true, hearing_feedback: 'Jetzt Hörpause'};
  const data = {design: DEFAULT_DESIGN, info: null, wifi: null, setWifi: jest.fn(), windowFocused: true, screenAwake: true,
    time: new Date(), icons: {}, mutedIcons: {}, animate: false, visible: [createManagedApp(pkg, 'Voice')]};
  let view!: ReactTestRenderer.ReactTestRenderer;
  const frame = (playing: string[]) => <LauncherView design={DEFAULT_DESIGN} data={{...data, state: {...base, playing_packages: playing}}}/>;
  await act(async () => {view = ReactTestRenderer.create(frame([pkg]));});
  expect(view.root.findAllByProps({accessibilityLabel: 'Wird abgespielt'}).length).toBeGreaterThan(0);
  expect(view.root.findAllByProps({children: 'Jetzt Hörpause'}).length).toBeGreaterThan(0);
  await act(async () => view.update(frame([])));
  expect(view.root.findAllByProps({accessibilityLabel: 'Wird abgespielt'})).toHaveLength(0);
  await act(async () => view.unmount());
});
