import { suggestionsFor, tripPhase } from '@trek/web/components/Assistant/assistantModel';
import { dayLabel } from '@trek/web/utils/dayLabel';
import { localIsoDate } from '@trek/web/utils/localDate';
import { useEffect, useMemo } from 'react';

import { intlLocale, t } from '../i18n';
import { canEditTrip, useTripStore } from '../trip/tripStore';
import { chatOf, useChatStore } from './chatStore';

export interface ReadySuggestion {
  id: string;
  prompt: string;
}

export function useAssistantContext(tripId: number) {
  const trip = useTripStore((s) => (s.trip?.id === tripId ? s.trip : null));
  const days = useTripStore((s) => s.days);
  const hasPlaces = useTripStore((s) => s.places.length > 0);
  const selectedDayId = useTripStore((s) => s.selectedDayId);
  const focus = useChatStore((s) => chatOf(s, tripId).focus);
  const setFocus = useChatStore((s) => s.setFocus);

  const here = trip !== null;
  useEffect(() => {
    if (!here) return;
    const current = chatOf(useChatStore.getState(), tripId).focus;
    if (current?.placeIds?.length) return;
    if (selectedDayId === null) {
      if (current) setFocus(tripId, null);
    } else if (current?.dayId !== selectedDayId) {
      setFocus(tripId, { dayId: selectedDayId });
    }
  }, [here, selectedDayId, tripId, setFocus]);

  const focusLabel = useMemo(() => {
    if (!trip || !focus || focus.dayId === undefined) return null;
    const index = days.findIndex((d) => d.id === focus.dayId);
    const day = days[index];
    return day ? dayLabel(day, index, t, intlLocale()) : null;
  }, [trip, focus, days]);

  const canEdit = useTripStore((s) => canEditTrip(s, tripId));
  const suggestions = useMemo((): ReadySuggestion[] => {
    const phase = trip
      ? tripPhase({ startDate: trip.start_date ?? null, endDate: trip.end_date ?? null, hasPlaces, today: localIsoDate() })
      : 'upcoming';
    return suggestionsFor({ phase, canEdit, place: null, day: focusLabel }).map((s) => ({
      id: s.id,
      prompt: t(s.labelKey, s.params),
    }));
  }, [trip, hasPlaces, canEdit, focusLabel]);

  const clearFocus = () => setFocus(tripId, null);

  return { focusLabel, suggestions, canEdit, clearFocus };
}
