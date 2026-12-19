import type { Accommodation, Assignment, Category, Day, DayNote, Place, Reservation, Trip } from '@trek/shared';
import { findFocusDayId } from '@trek/web/components/Planner/today';
import { create } from 'zustand';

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
  /** The instance's switched-on addons, which decide the trip's sections in the dock. */
  enabledAddons: string[];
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
  enabledAddons: [],
};

export const canEditTrip = (s: TripState, tripId: number): boolean => s.trip?.id === tripId && s.canEditPlaces;

export const useTripStore = create<TripState>((set, get) => ({
  ...EMPTY,
  load: async (tripId) => {
    const [trip, days, places, categories, reservations, accommodations, addons, user, config] = await Promise.all([
      trekApi.trip(tripId),
      trekApi.days(tripId),
      trekApi.places(tripId),
      trekApi.categories().catch(() => [] as Category[]),
      // The plan draws without its bookings rather than not at all, as the web's planner loads them apart.
      trekApi.reservations(tripId).catch(() => [] as Reservation[]),
      trekApi.accommodations(tripId).catch(() => [] as Accommodation[]),
      trekApi.enabledAddons().catch(() => [] as string[]),
      trekApi.me(),
      trekApi.appConfig(),
    ]);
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
      enabledAddons: addons,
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
