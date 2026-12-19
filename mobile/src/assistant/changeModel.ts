import type { AssistantPlanEdits } from '@trek/shared';
import type { ChangeItem } from '@trek/web/components/Assistant/assistantParts';
import { undoLeftMs } from '@trek/web/components/Assistant/assistantParts';
import { buildDayAfter, changedDays, type DayChange, type TimelineStop } from '@trek/web/components/Assistant/dayAfterModel';
import { useEffect, useMemo, useState } from 'react';

import type { Translate } from '../i18n';
import { intlLocale } from '../i18n';
import { useTripStore } from '../trip/tripStore';

export function dayChangesOf(items: readonly ChangeItem[], excluded: ReadonlySet<string>): DayChange[] {
  return items.flatMap((i) =>
    i.state === 'pending' && i.preview?.effect && !excluded.has(i.toolCallId)
      ? [{ toolCallId: i.toolCallId, effect: i.preview.effect, subject: i.preview.subject }]
      : []
  );
}

export function excludedOf(items: readonly ChangeItem[], choices: Readonly<Record<string, boolean>>): ReadonlySet<string> {
  return new Set(items.flatMap(({ toolCallId }) => (choices[toolCallId] === false ? [toolCallId] : [])));
}

export function undoableNow(item: ChangeItem, undone: Readonly<Record<string, true>>, now: number): boolean {
  return item.state === 'applied' && !undone[item.toolCallId] && !!item.preview?.undoable && undoLeftMs(item.applied, now) > 0;
}

export function useUndoClock(items: readonly ChangeItem[]): number {
  const [now, setNow] = useState(() => Date.now());
  const next = Math.min(...items.map((i) => undoLeftMs(i.applied, now)).filter((ms) => ms > 0));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setNow(Date.now()), next + 50);
    return () => clearTimeout(timer);
  }, [next]);
  return now;
}

export interface WeekDay {
  id: number;
  n: number;
  weekday: string | null;
  ids: string[];
}

const WEEK_FROM_DAYS = 3;

export function useWeekDays(tripId: number, pending: readonly ChangeItem[]): WeekDay[] {
  const days = useTripStore((s) => (s.trip?.id === tripId ? s.days : null));
  return useMemo(() => {
    if (!days) return [];
    const byDay = new Map<number, string[]>();
    for (const item of pending) {
      const id = item.preview?.effect?.dayId ?? item.preview?.dayId ?? null;
      if (id !== null) byDay.set(id, [...(byDay.get(id) ?? []), item.toolCallId]);
    }
    if (byDay.size < WEEK_FROM_DAYS) return [];
    const weekdayOf = (date: string | null | undefined) =>
      date && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
        : null;
    return days.flatMap((day, index) => {
      const ids = byDay.get(day.id);
      return ids ? [{ id: day.id, n: index + 1, weekday: weekdayOf(day.date), ids }] : [];
    });
  }, [days, pending]);
}

function problemOf(stop: TimelineStop, t: Translate): string | null {
  const lead = stop.lead;
  if (lead?.overlapsWith) return t('assistant.change.timeline.overlap', { place: lead.overlapsWith });
  if (lead?.shortBy != null) return `${stop.name}: ${t('assistant.change.timeline.tight', { count: lead.shortBy })}`;
  return null;
}

export function useFitCheck(tripId: number, changes: readonly DayChange[], t: Translate): string[] | null {
  const here = useTripStore((s) => s.trip?.id === tripId);
  const days = useTripStore((s) => s.days);
  const assignments = useTripStore((s) => s.assignments);
  const places = useTripStore((s) => s.places);
  return useMemo(() => {
    if (!here || changes.length === 0) return null;
    const stops = changedDays(changes).flatMap((dayId) => {
      const day = days.find((d) => d.id === dayId);
      if (!day) return [];
      return buildDayAfter({ dayId, assignments, places, changes, defaultMode: day.default_transport_mode }).stops;
    });
    const measured = stops.some((stop) => stop.lead?.travelMinutes != null);
    const problems = stops.map((stop) => problemOf(stop, t)).filter((line): line is string => line !== null);
    return measured || problems.length > 0 ? problems : null;
  }, [here, days, assignments, places, changes, t]);
}

export function invalidEdits(
  pending: readonly ChangeItem[],
  excluded: ReadonlySet<string>,
  planEdits: Readonly<Record<string, AssistantPlanEdits>>
): boolean {
  return pending.some((i) => !excluded.has(i.toolCallId) && planEdits[i.toolCallId]?.noteTitle?.trim() === '');
}
