import type { Accommodation, Assignment, Day, Place, Reservation, RoadtripPreferences } from '@trek/shared';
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
import { assignmentsForDays, placesForDays } from '@trek/web/pages/tripPlanner/tripPlannerModel';
import { dayWeatherAnchor } from '@trek/web/utils/dayWeather';

import type { AssignmentsMap, DayNotesMap } from '../trip/tripStore';

export interface StoredTrip {
  days: Day[];
  assignments: AssignmentsMap;
  dayNotes: DayNotesMap;
  reservations: Reservation[];
  accommodations: Accommodation[];
  places: Place[];
  enabledAddons: Record<string, boolean>;
  roadtripPreferences: RoadtripPreferences;
}

export interface PlanTrip extends StoredTrip {
  toursEnabled: boolean;
  hideServiceStops: boolean;
}

export function plannerTripOf(stored: StoredTrip): PlanTrip {
  const hideServiceStops = stored.roadtripPreferences.roadtrip_service_stops_in_days === false;
  return {
    ...stored,
    assignments: assignmentsForDays(stored.assignments, { roadtripMode: false, hideServiceStops }),
    places: placesForDays(stored.places, hideServiceStops, stored),
    toursEnabled: !!stored.enabledAddons.tours,
    hideServiceStops,
  };
}

export interface DayPlan {
  day: Day;
  dayLabel: string;
  rows: PlanRow[];
  hotelLegs: HotelLegs;
  hotelChips: HotelChip[];
  /** The number each stop carries on the map (#2584). */
  stopNumbers: Map<number, number>;
  upNext: UpNext | null;
  weatherAnchor: { lat: number; lng: number; name: string | null } | null;
  canOpenMaps: boolean;
}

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
  const { rows, bookendOwners } = buildPlanTimeline({ merged, reservations: trip.reservations, routeSegments: legs, dayId: day.id, toursEnabled: trip.toursEnabled, places: trip.places });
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
