import type { Accommodation, Assignment, Category, Day, DayNote, Place, Reservation, RoadtripPreferences, RoadtripVia, Trip } from '@trek/shared';
import { findFocusDayId } from '@trek/web/components/Planner/today';
import { plannerAddonsOf } from '@trek/web/utils/tripAddons';
import { create } from 'zustand';

import { HttpError } from '../api/http';
import { trekApi } from '../api/trek';
import { canDo } from './permissions';

export type AssignmentsMap = Record<string, Assignment[]>;
/** The notes of each day, by day id, as the web's tripStore keeps them (`day.notes_items`). */
export type DayNotesMap = Record<string, DayNote[]>;

interface TripState {
  trip: Trip | null;
  days: Day[];
  assignments: AssignmentsMap;
  dayNotes: DayNotesMap;
  places: Place[];
  categories: Category[];
  reservations: Reservation[];
  accommodations: Accommodation[];
  selectedDayId: number | null;
  canEditPlaces: boolean;
  /** Whether the instance looks up photos for places without one (app-config `places_photos_enabled`). */
  placesPhotos: boolean;
  /** Which addons apply to this trip, as the web's planner reads them (usePlannerAddons): they decide its sections. */
  enabledAddons: Record<string, boolean>;
  /** This account's driving settings for the trip, read while the road trip addon is on (useLoadRoadtripSettings). */
  roadtripPreferences: RoadtripPreferences;
  /** The road trip's vias by day, read while its addon is on (useRoadtripVias): the roads the days drive. */
  roadtripVias: Record<number, RoadtripVia[]>;
  load: (tripId: number) => Promise<void>;
  refresh: () => Promise<void>;
  selectDay: (dayId: number) => void;
  clear: () => void;
}

const EMPTY = {
  trip: null,
  days: [],
  assignments: {},
  dayNotes: {},
  places: [],
  categories: [],
  reservations: [],
  accommodations: [],
  selectedDayId: null,
  canEditPlaces: false,
  placesPhotos: true,
  enabledAddons: {},
  roadtripPreferences: {},
  roadtripVias: {},
};

function viasByDay(vias: RoadtripVia[]): Record<number, RoadtripVia[]> {
  const byDay: Record<number, RoadtripVia[]> = {};
  for (const via of vias) (byDay[via.day_id] ??= []).push(via);
  return byDay;
}

export const canEditTrip = (s: TripState, tripId: number): boolean => s.trip?.id === tripId && s.canEditPlaces;

export const useTripStore = create<TripState>((set, get) => ({
  ...EMPTY,
  load: async (tripId) => {
    const [trip, days, places, categories, reservations, accommodations, instanceAddons, tripAddons, user, config] = await Promise.all([
      trekApi.trip(tripId),
      trekApi.days(tripId),
      trekApi.places(tripId),
      trekApi.categories().catch(() => [] as Category[]),
      // The plan draws without its bookings rather than not at all, as the web's planner loads them apart.
      trekApi.reservations(tripId).catch(() => [] as Reservation[]),
      trekApi.accommodations(tripId).catch(() => [] as Accommodation[]),
      // An unreadable list is an unknown one: the planner then guesses the core sections.
      trekApi.instanceAddons().then(
        (addons) => ({ addons, known: true }),
        () => ({ addons: [], known: false })
      ),
      // Unreadable, every addon follows the instance, as on the web.
      trekApi.tripAddons(tripId).catch(() => []),
      trekApi.me(),
      trekApi.appConfig(),
    ]);
    const enabledAddons = plannerAddonsOf(tripAddons, instanceAddons);
    const previous = get().trip?.id === tripId ? get() : EMPTY;
    const [roadtripPreferences, roadtripVias] = enabledAddons.roadtrip
      ? await Promise.all([
          // Unread, the settings are the defaults, as the web's store has them before they answer.
          trekApi.roadtripPreferences(tripId).catch(() => previous.roadtripPreferences),
          trekApi.roadtripVias(tripId).then(viasByDay, (err: unknown) =>
            // A 404 (the addon off for the instance) or 403 means there are none. Anything
            // else keeps the list on screen, as the web does: emptying it would re-route the
            // day along roads the traveller steered away from.
            err instanceof HttpError && (err.status === 404 || err.status === 403) ? {} : previous.roadtripVias
          ),
        ])
      : [{}, {}];
    const assignments: AssignmentsMap = {};
    const dayNotes: DayNotesMap = {};
    for (const day of days) {
      assignments[String(day.id)] = day.assignments ?? [];
      dayNotes[String(day.id)] = day.notes_items ?? [];
    }
    const keep = get().trip?.id === tripId ? get().selectedDayId : null;
    set({
      trip,
      days,
      assignments,
      dayNotes,
      places,
      categories,
      reservations,
      accommodations,
      // The day the phone plan opens on (useMTripDayResume): today, else the next day ahead, else the first.
      selectedDayId: keep ?? findFocusDayId(days) ?? days[0]?.id ?? null,
      canEditPlaces: canDo('place_edit', config.permissions, user, trip),
      placesPhotos: config.placesPhotos,
      enabledAddons,
      roadtripPreferences,
      roadtripVias,
    });
  },
  refresh: async () => {
    const id = get().trip?.id;
    if (id !== undefined) await get().load(id);
  },
  selectDay: (dayId) => {
    if (get().days.some((d) => d.id === dayId)) set({ selectedDayId: dayId });
  },
  clear: () => set(EMPTY),
}));
