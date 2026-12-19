import { afterEach, describe, expect, it } from 'vitest';

import { themeOf } from '../src/theme/theme';
import { launchApp } from './harness/app';
import { setColorScheme } from './harness/reactNative';

afterEach(() => setColorScheme('light'));

/** The screen's background, as painted. */
function screenBackground(container: HTMLElement): string {
  const painted = [...container.querySelectorAll<HTMLElement>('div')].map((el) => el.style.backgroundColor);
  const known = [themeOf('light').m.bg, themeOf('dark').m.bg];
  const found = painted.find((bg) => known.includes(bg));
  if (!found) throw new Error(`no screen background among ${[...new Set(painted)].join(' | ')}`);
  return found;
}

describe("the account's appearance setting", () => {
  it.each([
    [true, 'light', 'dark'],
    ['dark', 'light', 'dark'],
    [false, 'dark', 'light'],
    ['light', 'dark', 'light'],
    ['auto', 'dark', 'dark'],
    ['auto', 'light', 'light'],
  ] as const)('dark_mode %s on a %s phone paints the %s screen', async (setting, os, expected) => {
    setColorScheme(os);
    const { container } = await launchApp({ 'GET /settings': { settings: { dark_mode: setting } } });
    expect(screenBackground(container)).toBe(themeOf(expected).m.bg);
  });

  it('paints an account that never chose light on a dark phone, as the web does', async () => {
    setColorScheme('dark');
    const { container } = await launchApp({ 'GET /settings': { settings: {} } });
    expect(screenBackground(container)).toBe(themeOf('light').m.bg);
  });
});
