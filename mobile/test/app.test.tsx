import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { launchApp, settle } from './harness/app';
import { json, TRIP_ID } from './harness/fakeTrek';

describe('a trip that does not load', () => {
  it('offers to try again, and opens the assistant once the trip loads', async () => {
    let up = false;
    const tripRoute = { trip: { id: TRIP_ID, title: 'Kyoto', user_id: 1, start_date: '2027-06-11', end_date: '2027-06-13' } };
    await launchApp({ [`GET /trips/${TRIP_ID}`]: () => (up ? tripRoute : json(503, { error: 'down' })) });
    expect(screen.getByText('Something went wrong.')).toBeTruthy();

    up = true;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Try again' })));
    await settle();
    expect(screen.queryByText('Something went wrong.')).toBeNull();
    expect(screen.getByText('What are we planning?')).toBeTruthy();
  });

  it('goes back to the trip list', async () => {
    await launchApp({ [`GET /trips/${TRIP_ID}`]: () => json(503, { error: 'down' }) });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back' })));
    await settle();
    expect(screen.getByText('My Trips')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Kyoto/ })).toBeTruthy();
  });
});
