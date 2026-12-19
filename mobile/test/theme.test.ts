import { describe, expect, it } from 'vitest';

import { themeOf } from '../src/theme/theme';

describe('theme', () => {
  it('reads the light tokens as the page computes them', () => {
    const light = themeOf('light');
    expect(light.m.bg).toBe('rgb(242, 242, 247)');
    expect(light.surface.card).toBe('rgb(255, 255, 255)');
    expect(light.accent.subtle).toBe('rgb(241, 245, 249)');
    expect(light.edge.faint).toBe('rgba(0, 0, 0, 0.06)');
    expect(light.success.soft).toBe('rgb(220, 252, 231)');
  });

  it('mixes colours like color-mix(in srgb), premultiplied', () => {
    const light = themeOf('light');
    expect(light.tint.neutral).toBe('rgba(17, 24, 39, 0.07)');
    expect(light.tint.done).toBe('rgba(22, 163, 74, 0.09)');
    const [r, g, b, a] = light.mascotBg.match(/[\d.]+/g)!.map(Number);
    expect(a).toBeCloseTo(0.829, 3);
    expect(r! / 255).toBeCloseTo(0.925282, 3);
    expect(g! / 255).toBeCloseTo(0.926938, 3);
    expect(b! / 255).toBeCloseTo(0.930486, 3);
  });

  it('reads the dark tokens, the screen gradient included', () => {
    const dark = themeOf('dark');
    expect(dark.m.bg).toBe('rgb(10, 10, 12)');
    expect(dark.surface.card).toBe('rgb(19, 19, 22)');
    expect(dark.accent.DEFAULT).toBe('rgb(228, 228, 231)');
    expect(dark.tint.neutral).toBe('rgba(228, 228, 231, 0.07)');
    expect(dark.m.screenBackgroundImage).toBe('radial-gradient(120% 80% at 50% -10%, #17171C 0%, #0C0C0F 55%, #08080A 100%)');
  });
});
