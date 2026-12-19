import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildAssignment, buildDay, buildPlace } from '../../../tests/helpers/factories';
import type { RouteSegment } from '../../types';
import { dayRouteRuns, routeDayRuns } from './dayRouteLegs';

const mocks = vi.hoisted(() => ({ route: vi.fn() }));
vi.mock('./RouteCalculator', async (importActual) => ({
  ...(await importActual<typeof import('./RouteCalculator')>()),
  calculateRouteWithLegs: mocks.route,
}));

const leg = (from: [number, number], to: [number, number], minutes: number): RouteSegment => ({
  mid: from,
  from,
  to,
  distance: minutes * 1000,
  duration: minutes * 60,
  distanceText: `${minutes} km`,
  durationText: `${minutes} min`,
  walkingText: '',
  drivingText: '',
});

/** Three stops; the second one is walked to the third. */
function day(serviceStop = false) {
  const stops = [
    buildAssignment({ id: 11, day_id: 1, order_index: 0, place: buildPlace({ id: 1, lat: 1, lng: 1 }) }),
    buildAssignment({
      id: 12,
      day_id: 1,
      order_index: 1,
      leg_transport_mode: 'walking',
      place: buildPlace({ id: 2, lat: 2, lng: 2, ...(serviceStop ? { stop_type: 'fuel' } : {}) }),
    }),
    buildAssignment({ id: 13, day_id: 1, order_index: 2, place: buildPlace({ id: 3, lat: 3, lng: 3 }) }),
  ];
  return {
    days: [buildDay({ id: 1 })],
    assignments: { '1': stops },
    reservations: [],
    accommodations: [],
    optimizeFromAccommodation: false,
  };
}

beforeEach(() => {
  mocks.route.mockReset().mockImplementation(async (points: Array<{ lat: number; lng: number }>) => ({
    coordinates: points.map((p) => [p.lat, p.lng]),
    legs: points.slice(1).map((p, i) => leg([points[i].lat, points[i].lng], [p.lat, p.lng], i + 5)),
  }));
});

describe('dayRouteRuns', () => {
  it('keeps a service stop in the run unless the days leave them out', () => {
    const inputs = day(true);
    expect(dayRouteRuns(1, { ...inputs, mirrorServiceStops: true })[0]).toHaveLength(3);
    expect(dayRouteRuns(1, { ...inputs, mirrorServiceStops: false })[0]).toHaveLength(2);
  });
});

describe('routeDayRuns', () => {
  const opts = (inputs: ReturnType<typeof day>) => ({
    assignments: inputs.assignments,
    viasByDay: {},
    defaultMode: 'driving',
    tripId: 7,
    distanceUnit: 'metric' as const,
  });

  it('routes each run of one mode in one request and tags every leg with its mode', async () => {
    const inputs = day();
    const runs = dayRouteRuns(1, { ...inputs, mirrorServiceStops: true });
    const result = await routeDayRuns(1, runs, opts(inputs));
    expect(mocks.route.mock.calls.map((call) => [call[1].profile, call[0].length])).toEqual([
      ['driving', 2],
      ['walking', 2],
    ]);
    expect(result.legs.map((l) => [l.mode, l.durationText])).toEqual([
      ['driving', '5 min'],
      ['walking', '5 min'],
    ]);
    // The walked stretch is its own polyline, starting at the shared point.
    expect(result.polylines).toEqual([
      [
        [1, 1],
        [2, 2],
      ],
      [
        [2, 2],
        [3, 3],
      ],
    ]);
    expect(result.walking).toEqual([false, true]);
  });

  it('leaves a failed stretch as a straight line without times', async () => {
    mocks.route.mockRejectedValueOnce(new Error('router down'));
    const inputs = day();
    const result = await routeDayRuns(1, dayRouteRuns(1, { ...inputs, mirrorServiceStops: true }), opts(inputs));
    expect(result.legs.map((l) => l.mode)).toEqual(['walking']);
    expect(result.polylines[0]).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it('rejects with the abort when the day is left', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    mocks.route.mockRejectedValueOnce(abort);
    const inputs = day();
    await expect(routeDayRuns(1, dayRouteRuns(1, { ...inputs, mirrorServiceStops: true }), opts(inputs))).rejects.toBe(
      abort
    );
  });
});
