import type {
  Accommodation,
  Assignment,
  Category,
  Day,
  DayNote,
  Place,
  Reservation,
  RoadtripPreferences,
  RoadtripVia,
  Trip,
  TripAddon,
  WeatherResult,
} from '@trek/shared';

import type { PermissionLevels } from '../trip/permissions';
import type { SessionUser } from './auth';
import { api } from './http';

export type DayWithAssignments = Day & { assignments?: Assignment[]; notes_items?: DayNote[] };

export const trekApi = {
  trips: () => api<{ trips: Trip[] }>('GET', '/trips').then((r) => r.trips),
  trip: (id: number) => api<{ trip: Trip }>('GET', `/trips/${id}`).then((r) => r.trip),
  days: (id: number) => api<{ days: DayWithAssignments[] }>('GET', `/trips/${id}/days`).then((r) => r.days),
  places: (id: number) => api<{ places: Place[] }>('GET', `/trips/${id}/places`).then((r) => r.places),
  reservations: (id: number) => api<{ reservations: Reservation[] }>('GET', `/trips/${id}/reservations`).then((r) => r.reservations),
  accommodations: (id: number) =>
    api<{ accommodations: Accommodation[] }>('GET', `/trips/${id}/accommodations`).then((r) => r.accommodations ?? []),
  weather: (lat: number, lng: number, date: string, lang: string, signal?: AbortSignal) =>
    api<WeatherResult>('GET', `/weather?${new URLSearchParams({ lat: String(lat), lng: String(lng), date, lang })}`, undefined, signal),
  instanceAddons: () => api<{ addons?: { id: string; enabled: boolean }[] }>('GET', '/addons').then((r) => r.addons ?? []),
  tripAddons: (id: number) => api<{ addons?: TripAddon[] }>('GET', `/trips/${id}/addons`).then((r) => r.addons ?? []),
  roadtripPreferences: (id: number) =>
    api<{ preferences?: RoadtripPreferences }>('GET', `/trips/${id}/roadtrip/preferences`).then((r) => r.preferences ?? {}),
  roadtripVias: (id: number) => api<{ vias?: RoadtripVia[] }>('GET', `/trips/${id}/roadtrip/vias`).then((r) => r.vias ?? []),
  categories: () => api<{ categories: Category[] }>('GET', '/categories').then((r) => r.categories),
  me: () => api<{ user: SessionUser }>('GET', '/auth/me').then((r) => r.user),
  appConfig: () =>
    api<{ permissions?: PermissionLevels; places_photos_enabled?: boolean }>('GET', '/auth/app-config').then((r) => ({
      permissions: r.permissions ?? {},
      placesPhotos: r.places_photos_enabled !== false,
    })),
};
