import type { WeatherResult } from '@trek/shared';
import type { RouteSegment } from '@trek/web/types';
import { dayRouteRuns, routeDayRuns } from '@trek/web/components/Map/dayRouteLegs';
import { toDisplayTemp } from '@trek/web/components/Planner/dayDetailModel';
import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { trekApi } from '../api/trek';
import { t, useLocale } from '../i18n';
import { useSettings } from '../settings';
import { useTripStore } from '../trip/tripStore';
import { type DayPlan, dayPlanOf, plannerTripOf } from './dayPlanModel';

/** The road profile the web's planner routes in until a day or a leg says otherwise (usePlannerMapView). */
const ROUTE_PROFILE = 'driving';
/** The up-next countdown is re-evaluated this often, as on the web. */
const NOW_TICK_MS = 30_000;

export interface DayPlanView {
  plan: DayPlan | null;
  /** Today's forecast in the account's unit, once it has answered. */
  weatherTemp: number | null;
  weatherMain: string | undefined;
}

/**
 * The selected day of the open trip, as the web's useMPlanTimeline builds it for the
 * Travel view: its rows and up-next card from the store, its travel legs routed by
 * the web's own route modules (cancelled when the day changes), its forecast.
 */
export function useDayPlan(dayId: number | null): DayPlanView {
  const trip = useTripStore(
    useShallow((s) => ({
      tripId: s.trip?.id ?? null,
      days: s.days,
      assignments: s.assignments,
      dayNotes: s.dayNotes,
      reservations: s.reservations,
      accommodations: s.accommodations,
      places: s.places,
      enabledAddons: s.enabledAddons,
      roadtripPreferences: s.roadtripPreferences,
      roadtripVias: s.roadtripVias,
    }))
  );
  const planner = useMemo(() => plannerTripOf(trip), [trip]);
  const settings = useSettings((s) => s.settings);
  const language = useLocale((s) => s.language);
  const optimizeFromAccommodation = settings.optimize_from_accommodation !== false;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), NOW_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const [routed, setRouted] = useState<{ dayId: number; legs: RouteSegment[] } | null>(null);
  useEffect(() => {
    if (dayId == null) return;
    const controller = new AbortController();
    // As useRouteCalculation routes it: the stored trip, the service stops as the traveller keeps them.
    const runs = dayRouteRuns(dayId, {
      days: trip.days,
      assignments: trip.assignments,
      reservations: trip.reservations,
      accommodations: trip.accommodations,
      optimizeFromAccommodation,
      toursEnabled: planner.toursEnabled,
      places: trip.places,
      includeLocatedBookings: true,
      mirrorServiceStops: !planner.hideServiceStops,
    });
    const day = trip.days.find((d) => d.id === dayId);
    routeDayRuns(dayId, runs, {
      assignments: trip.assignments,
      viasByDay: trip.roadtripVias,
      defaultMode: day?.default_transport_mode || ROUTE_PROFILE,
      tripId: trip.tripId,
      distanceUnit: settings.distance_unit,
      signal: controller.signal,
    }).then(
      (result) => setRouted({ dayId, legs: result.legs }),
      // An abort belongs to the day left behind; any other failure leaves the rows without legs.
      () => controller.signal.aborted || setRouted({ dayId, legs: [] })
    );
    return () => controller.abort();
  }, [dayId, trip, planner, optimizeFromAccommodation, settings.distance_unit]);
  const legs = routed?.dayId === dayId ? routed.legs : NO_LEGS;

  const plan = useMemo(
    () =>
      dayId == null
        ? null
        : dayPlanOf(planner, dayId, legs, now, {
            optimizeFromAccommodation,
            // MDaySheet's label, which the pill shares.
            dayLabel: (day, index) => day.title || t('planner.dayN', { n: day.day_number || index + 1 }),
          }),
    // `language` redraws the label in a new language.
    [planner, dayId, legs, now, optimizeFromAccommodation, language]
  );

  const anchor = plan?.weatherAnchor ?? null;
  const date = plan?.day.date?.slice(0, 10) ?? null;
  const [weather, setWeather] = useState<{ key: string; result: WeatherResult | null } | null>(null);
  const weatherKey = anchor && date ? `${anchor.lat},${anchor.lng},${date},${language}` : null;
  useEffect(() => {
    if (!anchor || !date || !weatherKey) return;
    const controller = new AbortController();
    trekApi.weather(anchor.lat, anchor.lng, date, language, controller.signal).then(
      (result) => setWeather({ key: weatherKey, result: result.error ? null : result }),
      () => controller.signal.aborted || setWeather({ key: weatherKey, result: null })
    );
    return () => controller.abort();
    // The key names everything the request reads.
  }, [weatherKey]);
  const forecast = weather && weather.key === weatherKey ? weather.result : null;

  return {
    plan,
    weatherTemp: forecast ? toDisplayTemp(forecast.temp, settings.temperature_unit === 'fahrenheit') : null,
    weatherMain: forecast?.main,
  };
}

const NO_LEGS: RouteSegment[] = [];
