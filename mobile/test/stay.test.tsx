import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { launchApp, settle } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';
import { bamboo, fushimi, gion, kyotoDays, kyotoRoutes, nishiki, place, stop } from './harness/kyoto';

const hotel = { ...place(121, 'Hotel Kanra Kyoto', 34.9955, 135.7611, '190 Kitamachi, Shimogyo Ward', '15:00'), stop_type: 'hotel' };
const stay = {
  id: 9,
  trip_id: TRIP_ID,
  place_id: hotel.id,
  start_day_id: 29,
  end_day_id: 31,
  check_in: '15:00:00',
  check_out: '11:00:00',
  place_name: hotel.name,
  place_lat: hotel.lat,
  place_lng: hotel.lng,
};
/** The stop booking the stay put on its first night, as the server stores it. */
const booked = stop(7, 29, 3, hotel, { accommodation_id: stay.id });

const openPlan = async () => {
  await launchApp(
    {
      ...kyotoRoutes({}, kyotoDays([stop(1, 29, 0, fushimi), stop(2, 29, 1, nishiki), stop(3, 29, 2, gion), booked]), [fushimi, nishiki, gion, bamboo, hotel]),
      [`GET /trips/${TRIP_ID}/accommodations`]: { accommodations: [stay] },
    },
    TRIP_ID,
    'plan'
  );
  await settle();
};

describe('a booked stay on the day plan', () => {
  it("is the day's stay chip, not a stop of its own", async () => {
    await openPlan();
    expect(screen.queryByText('190 Kitamachi, Shimogyo Ward')).toBeNull();
    expect(screen.getByLabelText('Check-in · Hotel Kanra Kyoto · 15:00')).toBeTruthy();
  });

  it('reads as the night in between, then the check-out, on the following days', async () => {
    await openPlan();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sat 12' })));
    await settle();
    expect(screen.getByLabelText('Stay · Hotel Kanra Kyoto')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sun 13' })));
    await settle();
    expect(screen.getByLabelText('Check-out · Hotel Kanra Kyoto · 11:00')).toBeTruthy();
  });
});
