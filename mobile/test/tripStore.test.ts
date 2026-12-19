import { afterEach, describe, expect, it, vi } from 'vitest';

import { useTripStore } from '../src/trip/tripStore';
import { fakeTrek, TRIP_ID } from './harness/fakeTrek';

async function openOn(today: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${today}T09:00:00`));
  fakeTrek();
  useTripStore.getState().clear();
  await useTripStore.getState().load(TRIP_ID);
  return useTripStore.getState().selectedDayId;
}

afterEach(() => vi.useRealTimers());

describe('the day a trip opens on, as on the web phone', () => {
  it('is today while the trip runs', async () => {
    expect(await openOn('2027-06-12')).toBe(30);
  });

  it('is the first day before the trip', async () => {
    expect(await openOn('2027-01-04')).toBe(29);
  });

  it('is the first day once every day has passed', async () => {
    expect(await openOn('2027-09-01')).toBe(29);
  });

  it('stays where the user is when the trip reloads', async () => {
    await openOn('2027-06-12');
    useTripStore.setState({ selectedDayId: 31 });
    await useTripStore.getState().refresh();
    expect(useTripStore.getState().selectedDayId).toBe(31);
  });
});
