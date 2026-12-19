import type { Accommodation, Assignment, Day, Place, Reservation } from '@trek/shared';
import type { RouteSegment } from '@trek/web/types';
import { dayExportStops } from '@trek/web/components/Planner/dayRoute';
import { stopNumbersOfDay } from '@trek/web/components/Planner/stopNumbers';
import {
  buildPlanTimeline,
  findUpNext,
  hotelChipsForDay,
  hotelLegsForDay,
  type HotelChip,
  type HotelLegs,
  type PlanRow,
  type UpNext,
} from '@trek/web/mobile/screens/trip/plan/planTimelineModel';
import {
  getMergedItems,
  getTransportForDay,
  hasCarrierEndpointOnDay,
  isCarrierTransport,
  stopDayIds,
} from '@trek/web/utils/dayMerge';
import { getDayBookendHotels } from '@trek/web/utils/dayOrder';
import { dayWeatherAnchor } from '@trek/web/utils/dayWeather';

import type { AssignmentsMap, DayNotesMap } from '../trip/tripStore';

/** What the day plan is drawn from: the trip as the store holds it. */
export interface PlanTrip {
  days: Day[];
  assignments: AssignmentsMap;
  dayNotes: DayNotesMap;
  reservations: Reservation[];
  accommodations: Accommodation[];
  places: Place[];
}

/** One day of the Travel view, everything the web's useMPlanTimeline derives for it (mode 'go'). */
export interface DayPlan {
  day: Day;
  /** "Day 1", or the day's own title, as the pill and the day sheet name it. */
  dayLabel: string;
  rows: PlanRow[];
  hotelLegs: HotelLegs;
  hotelChips: HotelChip[];
  /** The number each stop carries on the map (#2584). */
  stopNumbers: Map<number, number>;
  upNext: UpNext | null;
  /** Where the forecast is for: the first located stop, else the morning's hotel. */
  weatherAnchor: { lat: number; lng: number; name: string | null } | null;
  /** Whether the day can be handed to a maps app, which is when the web shows its Maps button. */
  canOpenMaps: boolean;
}

/**
 * Derives one day of the plan with the web's own models, as useMPlanTimeline does:
 * the merged rows, the legs slotted under the rows they leave, the hotel bookends,
 * the up-next pick and the weather's anchor. `legs` are the day's routed segments
 * (routeDayRuns); until they arrive the rows stand without connectors.
 */
export function dayPlanOf(
  trip: PlanTrip,
  dayId: number,
  legs: RouteSegment[],
  now: Date,
  opts: { optimizeFromAccommodation: boolean; dayLabel: (day: Day, index: number) => string }
): DayPlan | null {
  const index = trip.days.findIndex((d) => d.id === dayId);
  const day = trip.days[index];
  if (!day) return null;
  const dayAssignments: Assignment[] = [...(trip.assignments[String(day.id)] ?? [])].sort((a, b) => a.order_index - b.order_index);
  const dayTransports = getTransportForDay({
    reservations: trip.reservations,
    dayId: day.id,
    dayAssignmentIds: dayAssignments.map((a) => a.id),
    days: trip.days,
    stopDays: stopDayIds(trip.assignments),
  });
  const merged = getMergedItems({ dayAssignments, dayNotes: trip.dayNotes[String(day.id)] ?? [], dayTransports, dayId: day.id });
  const { rows, bookendOwners } = buildPlanTimeline({ merged, reservations: trip.reservations, routeSegments: legs, dayId: day.id, toursEnabled: false, places: trip.places });
  const located = merged.some((it) => it.type === 'transport' && hasCarrierEndpointOnDay(it.data, day.id));
  const booked = merged.some((it) => it.type === 'transport' && isCarrierTransport(it.data));
  const anchor = dayWeatherAnchor(
    dayAssignments,
    () => getDayBookendHotels(day, trip.days, trip.accommodations).morning,
    (a) => a.place?.lat != null && a.place?.lng != null
  );
  return {
    day,
    dayLabel: opts.dayLabel(day, index),
    rows,
    hotelLegs: hotelLegsForDay(day, trip.days, trip.accommodations, legs, bookendOwners),
    hotelChips: hotelChipsForDay(day, trip.days, trip.accommodations),
    stopNumbers: stopNumbersOfDay(dayAssignments),
    upNext: findUpNext(day, dayAssignments, now),
    weatherAnchor: anchor.lat != null && anchor.lng != null ? { lat: anchor.lat, lng: anchor.lng, name: anchor.name } : null,
    canOpenMaps:
      dayExportStops(day, trip.days, dayAssignments, trip.accommodations, opts.optimizeFromAccommodation, { located, booked }).length > 0,
  };
}
