import type { Trip } from '@trek/shared';
import { describe, expect, it } from 'vitest';

import { canDo } from '../src/trip/permissions';

const trip = (owner: number, isOwner?: number): Trip =>
  ({ id: 9, user_id: owner, title: 'Kyoto', currency: 'EUR', is_archived: 0, reminder_days: 3, is_owner: isOwner }) as Trip;
const member = { id: 2, role: 'user' };

describe('canDo', () => {
  it('lets an admin edit whatever the level', () => {
    expect(canDo('place_edit', { place_edit: 'trip_owner' }, { id: 1, role: 'admin' }, trip(5, 0))).toBe(true);
  });

  it('lets a member edit places at the trip_member level and not at trip_owner', () => {
    expect(canDo('place_edit', { place_edit: 'trip_member' }, member, trip(5, 0))).toBe(true);
    expect(canDo('place_edit', { place_edit: 'trip_owner' }, member, trip(5, 0))).toBe(false);
  });

  it('counts the owner by the is_owner flag or the owner id', () => {
    expect(canDo('place_edit', { place_edit: 'trip_owner' }, member, trip(5, 1))).toBe(true);
    expect(canDo('place_edit', { place_edit: 'trip_owner' }, member, trip(2))).toBe(true);
  });

  it('allows an action with no configured level, as the web does', () => {
    expect(canDo('place_edit', {}, member, trip(5, 0))).toBe(true);
  });
});
