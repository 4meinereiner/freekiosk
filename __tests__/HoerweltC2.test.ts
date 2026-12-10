import {budgetDial, checkedAppearance, elapsedLabel, mediaProgress, resolveDesign, DEFAULT_DESIGN} from '../src/hoerwelt/launcherModel';
import {latestValueWriter} from '../src/hoerwelt/quickLevels';

test('displays the native effective budget and the fraction left after a bonus', () => {
  expect(budgetDial({remaining_seconds: 900, effective_budget_seconds: 900}).fraction).toBe(1);
  expect(budgetDial({remaining_seconds: 450, effective_budget_seconds: 900}).fraction).toBe(0.5);
  expect(budgetDial({remaining_seconds: 0, effective_budget_seconds: 900}).fraction).toBe(0);
  expect(budgetDial({remaining_seconds: null, effective_budget_seconds: null})).toMatchObject({unlimited: true, fraction: 0});
  expect(budgetDial(undefined)).toMatchObject({unlimited: false, remaining: undefined, total: undefined});
});
test('uses only supplied position and duration, including unknown and long media', () => {
  expect(mediaProgress(null, 5000)).toEqual({current: null, total: 5000, remaining: null, fraction: null});
  expect(mediaProgress(6000, 5000)).toEqual({current: 5000, total: 5000, remaining: 0, fraction: 1});
  expect(elapsedLabel(3665000)).toBe('1:01:05');
  expect(elapsedLabel(1455000, true)).toBe('24 Min. 15 Sek.');
});
test('migrates the former design shape and validates independent appearance settings', () => {
  expect(resolveDesign(DEFAULT_DESIGN).appearance.tiles).toBe('free');
  expect(checkedAppearance({zoom: 7, x: -3, y: NaN, tiles: 'script', accent: 'https://test.invalid'}))
    .toMatchObject({zoom: 2.5, x: -1, y: 0, tiles: 'free', accent: null});
});
test('a queued slider write is replaced by the last selected value', async () => {
  const calls: number[] = [];
  let release = () => {};
  const write = latestValueWriter(value => {
    calls.push(value);
    return new Promise<void>(resolve => {release = resolve;});
  });
  write(10);
  write(20);
  write(35);
  expect(calls).toEqual([10]);
  release();
  await Promise.resolve();
  expect(calls).toEqual([10, 35]);
  release();
});
