import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { launchApp, settle } from './harness/app';
import { DAYS, fixture, TRIP_ID } from './harness/fakeTrek';

const category = { id: 3, name: 'Attraction', color: '#8b5cf6', icon: '🏛️' };
const place = (id: number, name: string, lat: number, lng: number, address: string, time: string) => ({
  id,
  name,
  lat,
  lng,
  address,
  place_time: time,
  category_id: 3,
  category,
  image_url: null,
  google_place_id: null,
  osm_id: null,
});
const stop = (id: number, dayId: number, order: number, p: ReturnType<typeof place>) => ({
  id,
  day_id: dayId,
  place_id: p.id,
  order_index: order,
  notes: null,
  route_excluded: false,
  leg_transport_mode: null,
  incoming_leg_transport_mode: null,
  place: p,
});

const fushimi = place(115, 'Fushimi Inari Taisha', 34.9671, 135.7727, '68 Fukakusa Yabunouchicho, Fushimi Ward', '08:00');
const nishiki = place(116, 'Nishiki Market', 35.005, 135.7649, 'Nishikikoji-dori, Nakagyo Ward', '12:00');
const gion = place(117, 'Gion evening walk', 35.0037, 135.7788, 'Hanamikoji-dori, Higashiyama Ward', '18:00');
const bamboo = place(118, 'Arashiyama Bamboo Grove', 35.017, 135.6713, 'Sagaogurayama, Ukyo Ward', '09:00');

/** Kyoto: three stops on the first day (the parity trip's day), one on the second. */
const days = [
  { ...DAYS[0], assignments: [stop(1, 29, 0, fushimi), stop(2, 29, 1, nishiki), stop(3, 29, 2, gion)] },
  { ...DAYS[1], title: null, assignments: [stop(4, 30, 0, bamboo)] },
  DAYS[2],
];

const routes = (settings: Record<string, unknown> = {}) => ({
  'GET /settings': { settings: { dark_mode: false, ...settings } },
  [`GET /trips/${TRIP_ID}/days`]: { days },
  [`GET /trips/${TRIP_ID}/places`]: { places: [fushimi, nishiki, gion, bamboo] },
  'GET /addons': { addons: [{ id: 'packing', enabled: true }, { id: 'budget', enabled: true }] },
  'GET /weather': { temp: 21, main: 'Drizzle', description: '', type: 'climate' },
  'GET /maps/place-photo/*': { photoUrl: null },
  // The TREK services' Valhalla, as it answered for this day: 11 min 6.3 km, then 3 min 1.6 km.
  'POST /routing/valhalla/route': JSON.parse(fixture('relay-kyoto-day.json')),
});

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
