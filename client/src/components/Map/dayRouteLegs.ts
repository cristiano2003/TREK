import type { RoadtripVia } from '@trek/shared';
import type { DistanceUnit, RouteSegment, RouteVia } from '../../types';
import { dayViaLookup, foldViaLegs, threadVias, viasOnDayLeg } from '../../utils/dayRouteVias';
import { resolveLegMode } from '../Planner/legMode';
import { isServiceStopType } from '../Roadtrip/roadtripModel';
import { buildDayRouteRuns, hotelBookendOf, type DayRouteInputs } from './dayRoutePlan';
import { calculateRouteWithRetries, type RouteProfileKey } from './routeRetry';

type RouteRun = ReturnType<typeof buildDayRouteRuns>[number];

/**
 * The runs of waypoints a day is routed through, with the road trip's service stops
 * left out when the user keeps them out of the days. An empty list means the day has
 * no route at all.
 */
export function dayRouteRuns(dayId: number, inputs: DayRouteInputs & { mirrorServiceStops: boolean }): RouteRun[] {
  const { mirrorServiceStops, ...plan } = inputs;
  return buildDayRouteRuns(dayId, {
    ...plan,
    assignments: Object.fromEntries(
      Object.entries(plan.assignments || {}).map(([id, entries]) => [
        id,
        entries.filter((a) => mirrorServiceStops || !isServiceStopType(a.place?.stop_type)),
      ])
    ),
  });
}

interface DayRouteLegOptions {
  /** The stored assignments, the hidden lodging and service rows included: the via anchors count them. */
  assignments: DayRouteInputs['assignments'];
  viasByDay: Record<number, RoadtripVia[]>;
  /** The day's whole-day mode, else the live picker profile. */
  defaultMode: RouteProfileKey;
  tripId: number | null;
  distanceUnit: DistanceUnit | undefined;
  signal?: AbortSignal;
}

interface DayRouteLegs {
  /** One polyline per stretch, split where walking and riding meet. */
  polylines: [number, number][][];
  /** Per polyline: true where the stretch is walked (#2532). */
  walking: boolean[];
  /** One segment per leg, tagged with the mode it was routed in. */
  legs: RouteSegment[];
  /** Charging stops / rest areas a plugin route places on the line. */
  vias: RouteVia[];
}

/**
 * Routes a day's runs leg by leg (#1281): each leg uses its origin's saved mode,
 * else `defaultMode`. Legs are concatenated back into one polyline per run, and
 * each segment is tagged with the mode it drew in so the connector shows the
 * matching icon and duration. A failed request leaves its legs as straight lines
 * without times; an abort rejects with the AbortError.
 */
export async function routeDayRuns(dayId: number, runs: RouteRun[], opts: DayRouteLegOptions): Promise<DayRouteLegs> {
  const viaLookup = dayViaLookup(opts.assignments || {}, opts.viasByDay);
  const polylines: [number, number][][] = [];
  const walking: boolean[] = [];
  const legs: RouteSegment[] = [];
  const vias: RouteVia[] = [];
  for (const run of runs) {
    let polyline: [number, number][] = [];
    let polylineWalks = false;
    const finishPolyline = () => {
      if (polyline.length >= 2) {
        polylines.push(polyline);
        walking.push(polylineWalks);
      }
    };
    // Append a leg's coordinates, dropping the point shared with the previous
    // leg so concatenated legs don't leave a duplicate at each junction. A switch
    // between walking and riding starts a new polyline at the shared point, so the
    // walked part can be drawn in its own style without a gap (#2532).
    const pushCoords = (coords: [number, number][], walks: boolean) => {
      if (polyline.length > 0 && walks !== polylineWalks) {
        const joint = polyline[polyline.length - 1];
        finishPolyline();
        polyline = [joint];
      }
      polylineWalks = walks;
      for (const c of coords) {
        const last = polyline[polyline.length - 1];
        if (last && last[0] === c[0] && last[1] === c[1]) continue;
        polyline.push(c);
      }
    };
    // Neighbouring legs that resolve to the SAME mode travel as one
    // multi-waypoint request — the router answers with one leg per pair, so
    // the per-connector segments stay exactly as they were, and a day without
    // per-leg overrides is back to a single call per run.
    let i = 0;
    while (i < run.length - 1) {
      const mode = resolveLegMode(run[i], run[i + 1], opts.defaultMode);
      let end = i + 1;
      while (end < run.length - 1 && resolveLegMode(run[end], run[end + 1], opts.defaultMode) === mode) end++;
      const chunk = run.slice(i, end + 1);
      const straight = (): [number, number][] => chunk.map((p) => [p.lat, p.lng] as [number, number]);
      const { waypoints, stopAt } = threadVias(chunk, (from, to) => viasOnDayLeg(viaLookup, dayId, mode, from, to));
      try {
        // A busy router is waited out rather than left as straight lines until the next edit.
        const r = await calculateRouteWithRetries(waypoints, {
          signal: opts.signal,
          profile: mode,
          tripId: opts.tripId,
          dayId,
        });
        pushCoords(r.coordinates.length >= 2 ? r.coordinates : straight(), mode === 'walking');
        // Leg k runs from chunk[k] to chunk[k + 1]; a hotel bookend says so on the
        // segment, which is how the phone timeline finds it (#2501).
        foldViaLegs(r.legs, stopAt, opts.distanceUnit).forEach((leg, k) => {
          const hotelBookend = chunk[k + 1] ? hotelBookendOf(chunk[k], chunk[k + 1]) : undefined;
          legs.push(hotelBookend ? { ...leg, mode, hotelBookend } : { ...leg, mode });
        });
        if (r.vias) vias.push(...r.vias);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') throw err;
        // Routing failed for these legs — fall back to straight lines, no times.
        pushCoords(straight(), mode === 'walking');
      }
      i = end;
    }
    finishPolyline();
  }
  return { polylines, walking, legs, vias };
}
