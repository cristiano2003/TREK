import type { Assignment, Category, Day, Place, Trip } from '@trek/shared';
import { findFocusDayId } from '@trek/web/components/Planner/today';
import { create } from 'zustand';

import { trekApi } from '../api/trek';
import { canDo } from './permissions';

export type AssignmentsMap = Record<string, Assignment[]>;

interface TripState {
  trip: Trip | null;
  days: Day[];
  assignments: AssignmentsMap;
  places: Place[];
  categories: Category[];
  selectedDayId: number | null;
  canEditPlaces: boolean;
  load: (tripId: number) => Promise<void>;
  refresh: () => Promise<void>;
  clear: () => void;
}

const EMPTY = { trip: null, days: [], assignments: {}, places: [], categories: [], selectedDayId: null, canEditPlaces: false };

export const canEditTrip = (s: TripState, tripId: number): boolean => s.trip?.id === tripId && s.canEditPlaces;

export const useTripStore = create<TripState>((set, get) => ({
  ...EMPTY,
  load: async (tripId) => {
    const [trip, days, places, categories, user, levels] = await Promise.all([
      trekApi.trip(tripId),
      trekApi.days(tripId),
      trekApi.places(tripId),
      trekApi.categories().catch(() => [] as Category[]),
      trekApi.me(),
      trekApi.permissionLevels(),
    ]);
    const assignments: AssignmentsMap = {};
    for (const day of days) assignments[String(day.id)] = day.assignments ?? [];
    const keep = get().trip?.id === tripId ? get().selectedDayId : null;
    set({
      trip,
      days,
      assignments,
      places,
      categories,
      // The day the phone plan opens on (useMTripDayResume): today, else the next day ahead, else the first.
      selectedDayId: keep ?? findFocusDayId(days) ?? days[0]?.id ?? null,
      canEditPlaces: canDo('place_edit', levels, user, trip),
    });
  },
  refresh: async () => {
    const id = get().trip?.id;
    if (id !== undefined) await get().load(id);
  },
  clear: () => set(EMPTY),
}));
