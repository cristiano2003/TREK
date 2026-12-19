/** The parity trip's Kyoto days, as the server sends them, and the routes that answer for them. */
import { DAYS, fixture, TRIP_ID } from './fakeTrek';

const category = { id: 3, name: 'Attraction', color: '#8b5cf6', icon: '🏛️' };

export const place = (id: number, name: string, lat: number, lng: number, address: string, time: string) => ({
  id,
  name,
  lat,
  lng,
  address,
  place_time: time,
  category_id: 3,
  category,
  image_url: null,
  google_place_id: null,
  osm_id: null,
});
type PlaceRow = ReturnType<typeof place> & Record<string, unknown>;

export const stop = (id: number, dayId: number, order: number, p: PlaceRow, extra: Record<string, unknown> = {}) => ({
  id,
  day_id: dayId,
  place_id: p.id,
  order_index: order,
  notes: null,
  route_excluded: false,
  leg_transport_mode: null,
  incoming_leg_transport_mode: null,
  place: p,
  ...extra,
});

export const fushimi = place(115, 'Fushimi Inari Taisha', 34.9671, 135.7727, '68 Fukakusa Yabunouchicho, Fushimi Ward', '08:00');
export const nishiki = place(116, 'Nishiki Market', 35.005, 135.7649, 'Nishikikoji-dori, Nakagyo Ward', '12:00');
export const gion = place(117, 'Gion evening walk', 35.0037, 135.7788, 'Hanamikoji-dori, Higashiyama Ward', '18:00');
export const bamboo = place(118, 'Arashiyama Bamboo Grove', 35.017, 135.6713, 'Sagaogurayama, Ukyo Ward', '09:00');

/** Three stops on the first day (the parity trip's day), one on the second. */
export const kyotoDays = (firstDay = [stop(1, 29, 0, fushimi), stop(2, 29, 1, nishiki), stop(3, 29, 2, gion)]) => [
  { ...DAYS[0], assignments: firstDay },
  { ...DAYS[1], title: null, assignments: [stop(4, 30, 0, bamboo)] },
  DAYS[2],
];

export const kyotoRoutes = (settings: Record<string, unknown> = {}, days = kyotoDays(), places: unknown[] = [fushimi, nishiki, gion, bamboo]) => ({
  'GET /settings': { settings: { dark_mode: false, ...settings } },
  [`GET /trips/${TRIP_ID}/days`]: { days },
  [`GET /trips/${TRIP_ID}/places`]: { places },
  'GET /addons': { addons: [{ id: 'packing', enabled: true }, { id: 'budget', enabled: true }] },
  'GET /weather': { temp: 21, main: 'Drizzle', description: '', type: 'climate' },
  'GET /maps/place-photo/*': { photoUrl: null },
  // The TREK services' Valhalla, as it answered for this day: 11 min 6.3 km, then 3 min 1.6 km.
  'POST /routing/valhalla/route': JSON.parse(fixture('relay-kyoto-day.json')),
});

/** A trip addon as GET /trips/:id/addons lists it. */
export const tripAddon = (id: string, enabled: boolean, instanceEnabled = true) => ({
  id,
  name: id,
  icon: null,
  enabled,
  instanceEnabled,
  overridden: enabled !== instanceEnabled,
});
