import type { Assignment, Category, Day, Place, Trip } from '@trek/shared';

import type { PermissionLevels } from '../trip/permissions';
import type { SessionUser } from './auth';
import { api } from './http';

export type DayWithAssignments = Day & { assignments?: Assignment[] };

export const trekApi = {
  trips: () => api<{ trips: Trip[] }>('GET', '/trips').then((r) => r.trips),
  trip: (id: number) => api<{ trip: Trip }>('GET', `/trips/${id}`).then((r) => r.trip),
  days: (id: number) => api<{ days: DayWithAssignments[] }>('GET', `/trips/${id}/days`).then((r) => r.days),
  places: (id: number) => api<{ places: Place[] }>('GET', `/trips/${id}/places`).then((r) => r.places),
  categories: () => api<{ categories: Category[] }>('GET', '/categories').then((r) => r.categories),
  me: () => api<{ user: SessionUser }>('GET', '/auth/me').then((r) => r.user),
  permissionLevels: () =>
    api<{ permissions?: PermissionLevels }>('GET', '/auth/app-config').then((r) => r.permissions ?? {}),
};
