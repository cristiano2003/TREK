import { describe, expect, it } from 'vitest';

import { launchApp } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';

const addon = (id: string, enabled: boolean, instanceEnabled = true) => ({
  id,
  name: id,
  icon: null,
  enabled,
  instanceEnabled,
  overridden: enabled !== instanceEnabled,
});

/** The sections the dock seats, by the icon each draws (lucide's class names the icon). */
function dockIcons(): string[] {
  const dock = document.querySelector('[aria-label="Navigation"]');
  return [...(dock?.querySelectorAll('svg') ?? [])].map((svg) => (svg.getAttribute('class') ?? '').split(' ')[1] ?? '');
}

describe("the dock follows the trip's own addons", () => {
  it('leaves out a section the owner switched off for this trip', async () => {
    await launchApp(
      {
        'GET /addons': { addons: [{ id: 'packing', enabled: true }, { id: 'budget', enabled: true }] },
        [`GET /trips/${TRIP_ID}/addons`]: { tripId: TRIP_ID, addons: [addon('packing', false), addon('budget', true)] },
      },
      TRIP_ID,
      'plan'
    );
    expect(dockIcons()).toEqual(['lucide-map', 'lucide-train-front', 'lucide-ticket', 'lucide-wallet', 'lucide-ellipsis']);
  });

  it('seats a section the owner switched on for this trip though the instance has it off', async () => {
    await launchApp(
      {
        'GET /addons': { addons: [{ id: 'packing', enabled: false }, { id: 'budget', enabled: false }] },
        [`GET /trips/${TRIP_ID}/addons`]: { tripId: TRIP_ID, addons: [addon('packing', true, false), addon('budget', false, false)] },
      },
      TRIP_ID,
      'plan'
    );
    expect(dockIcons()).toEqual(['lucide-map', 'lucide-train-front', 'lucide-ticket', 'lucide-package-check', 'lucide-ellipsis']);
  });

  it("follows the instance where the trip's list cannot be read", async () => {
    await launchApp({ 'GET /addons': { addons: [{ id: 'packing', enabled: true }, { id: 'budget', enabled: false }] } }, TRIP_ID, 'plan');
    expect(dockIcons()).toEqual(['lucide-map', 'lucide-train-front', 'lucide-ticket', 'lucide-package-check', 'lucide-ellipsis']);
  });
});
