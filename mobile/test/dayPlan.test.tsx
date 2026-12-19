import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { launchApp, settle } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';
import { kyotoRoutes as routes } from './harness/kyoto';

const openPlan = async (settings?: Record<string, unknown>) => {
  const app = await launchApp(routes(settings), TRIP_ID, 'plan');
  await settle();
  return app;
};

describe('the day plan (Travel view)', () => {
  it("shows the day's stops, the next one, and the legs between them, routed as the web routes them", async () => {
    const { server } = await openPlan();
    expect(screen.getAllByText('Fushimi Inari Taisha')).toHaveLength(2); // Up next, and the first row
    expect(screen.getByText('Nishiki Market')).toBeTruthy();
    expect(screen.getByText('Hanamikoji-dori, Higashiyama Ward')).toBeTruthy();
    expect(screen.getByText('11 min')).toBeTruthy();
    expect(screen.getByText('6.3 km')).toBeTruthy();
    expect(screen.getByText('3 min')).toBeTruthy();
    expect(screen.getByText('1.6 km')).toBeTruthy();
    expect(screen.getByText('21°')).toBeTruthy();
    expect(screen.getByText('Day 1')).toBeTruthy();
    // The relay was asked once for the day's three stops, with this account's token and no cookie.
    const [relay, ...more] = server.to('POST /routing/valhalla/route');
    expect(more).toHaveLength(0);
    expect((relay!.body as { locations: unknown[] }).locations).toHaveLength(3);
    expect(relay!.headers.authorization).toBe('Bearer token-ana');
    expect(relay!.credentials).toBe('omit');
  });

  it('switches to the day a chip names', async () => {
    await openPlan();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sat 12' })));
    await settle();
    expect(screen.getAllByText('Arashiyama Bamboo Grove').length).toBeGreaterThan(0);
    expect(screen.queryByText('Nishiki Market')).toBeNull();
    expect(screen.getByText('Day 2')).toBeTruthy();
  });

  it('writes the legs in the unit the account chose', async () => {
    await openPlan({ distance_unit: 'imperial' });
    expect(screen.queryByText('6.3 km')).toBeNull();
    expect(screen.getByText(/^3\.9 mi$/)).toBeTruthy();
  });

  it('offers only what it has as controls: back, the days and More', async () => {
    await openPlan();
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names).toEqual(['Fri 11', 'Sat 12', 'Sun 13', 'Back', 'More']);
    // Plan, Places, the map, the day picker and the other sections are drawn but hidden from VoiceOver.
    for (const word of ['Plan', 'Places']) expect(screen.getByText(word).closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it('opens the assistant from More, and comes back to the plan', async () => {
    await openPlan();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'More' })));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Ask TREK' })));
    await settle();
    expect(screen.getByText('What are we planning?')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back' })));
    await settle();
    expect(screen.getByText('Nishiki Market')).toBeTruthy();
  });
});
