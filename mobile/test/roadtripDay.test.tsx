import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { launchApp, settle } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';
import { fushimi, gion, kyotoDays, kyotoRoutes, nishiki, place, stop, tripAddon } from './harness/kyoto';

type Location = { lat: number; lon: number };

/** Every place the relay was asked to route through, in the order it was asked. */
const routed = (server: Awaited<ReturnType<typeof launchApp>>['server']) =>
  server.to('POST /routing/valhalla/route').flatMap((c) => (c.body as { locations: Location[] }).locations.map((l) => [l.lat, l.lon]));

const roadtripOn = { [`GET /trips/${TRIP_ID}/addons`]: { tripId: TRIP_ID, addons: [tripAddon('roadtrip', true, false)] } };

const openPlan = async (overrides: Record<string, unknown>) => {
  const app = await launchApp(overrides, TRIP_ID, 'plan');
  await settle();
  return app;
};

describe("the day plan reads the road trip as the web's planner does", () => {
  it("routes the day through the road trip's vias (#2580)", async () => {
    const via = { id: 1, day_id: 29, after_order_index: 0, sequence: 0, lat: 34.99, lng: 135.75 };
    const { server } = await openPlan({
      ...kyotoRoutes(),
      ...roadtripOn,
      [`GET /trips/${TRIP_ID}/roadtrip/vias`]: { vias: [via], tracks: [] },
    });
    expect(routed(server)).toEqual([
      [fushimi.lat, fushimi.lng],
      [via.lat, via.lng],
      [nishiki.lat, nishiki.lng],
      [gion.lat, gion.lng],
    ]);
  });

  const fuel = { ...place(119, 'Shell Kyoto', 34.985, 135.77, 'Kujo-dori', '10:00'), stop_type: 'fuel' };
  const withFuel = kyotoDays([stop(1, 29, 0, fushimi), stop(5, 29, 1, fuel), stop(2, 29, 2, nishiki), stop(3, 29, 3, gion)]);

  it('leaves the service stops out of the day, list and route, when the traveller keeps them out of the days', async () => {
    const { server } = await openPlan({
      ...kyotoRoutes({}, withFuel, [fushimi, fuel, nishiki, gion]),
      ...roadtripOn,
      [`GET /trips/${TRIP_ID}/roadtrip/preferences`]: { tripId: TRIP_ID, preferences: { roadtrip_service_stops_in_days: false } },
    });
    expect(screen.queryByText('Shell Kyoto')).toBeNull();
    expect(routed(server)).toEqual([
      [fushimi.lat, fushimi.lng],
      [nishiki.lat, nishiki.lng],
      [gion.lat, gion.lng],
    ]);
  });

  it('keeps them in the day where the traveller did not say otherwise', async () => {
    const { server } = await openPlan({ ...kyotoRoutes({}, withFuel, [fushimi, fuel, nishiki, gion]), ...roadtripOn });
    expect(screen.getByText('Shell Kyoto')).toBeTruthy();
    expect(routed(server)).toContainEqual([fuel.lat, fuel.lng]);
  });

  it('ends the route at a tour that has no line yet, with the tours addon on for the trip', async () => {
    // A place no other test routes through, so no route of an earlier test answers from the cache.
    const path = place(120, "Philosopher's Path", 35.0266, 135.7948, 'Sakyo Ward', '14:00');
    const tour = stop(6, 29, 1, path, { tour_place_id: path.id });
    const { server } = await openPlan({
      ...kyotoRoutes({}, kyotoDays([stop(1, 29, 0, fushimi), tour, stop(3, 29, 2, gion)]), [fushimi, path, gion]),
      [`GET /trips/${TRIP_ID}/addons`]: { tripId: TRIP_ID, addons: [tripAddon('tours', true, false)] },
    });
    // The drive reaches where the tour starts; where it ends, and so the way on, is not known yet.
    expect(routed(server)).toEqual([
      [fushimi.lat, fushimi.lng],
      [path.lat, path.lng],
    ]);
  });
});
