import type { Reservation } from '@trek/shared';
import { weatherIconFor } from '@trek/web/components/Weather/weatherIcons';
import type { HotelChip, PlanRow } from '@trek/web/mobile/screens/trip/plan/planTimelineModel';
import { formatTime } from '@trek/web/utils/formatters';
import { BedDouble, CalendarDays, ChevronRight, LogIn, LogOut, Navigation } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { t, useLocale } from '../i18n';
import { useSettings } from '../settings';
import { font, fontShifted } from '../theme/type';
import { useTheme } from '../theme/theme';
import { useTripStore } from '../trip/tripStore';
import { T } from '../ui/primitives';
import type { DayPlan } from './dayPlanModel';
import { ConnRow, HotelConnRow, NoteRow, PlaceRow, type RowClock, TransportRow } from './Rows';
import type { DayPlanView } from './useDayPlan';

const TYPE_PLAN = {
  upNext: { ...font(10.5, 15.75, 500, 'Geist'), letterSpacing: 0.84, textTransform: 'uppercase' as const },
  upNextTime: font(11.5, 17.25, 500, 'Geist'),
  upNextName: font(18, 27, 700),
  upNextSub: font(12, 14.4, 500, 'Geist'),
  chip: fontShifted(12, 16.8, 600, 'Poppins', 0),
  empty: font(13, 19.5, 500, 'Geist'),
};

/** Hidden from VoiceOver and not pressable: a control whose feature this app does not have (see IconGlyph). */
const INERT = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/** PlaceRow's sub line for a stop with bookings: the first one's status and code (#2201). */
function bookingLineOf(linked: Reservation[]): string | null {
  const first = linked[0];
  if (!first) return null;
  const parts = [
    linked.length > 1 ? first.title : '',
    first.status === 'confirmed' ? t('dayplan.confirmed') : t('dayplan.pendingRes'),
    first.confirmation_number ? `#${first.confirmation_number}` : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

/** UpNextCard: the next stop of the day, its time, name and address, and the round arrow (the place sheet is not ported). */
function UpNextCard({ plan, clock }: { plan: DayPlan; clock: RowClock }) {
  const theme = useTheme();
  const upNext = plan.upNext;
  if (!upNext) return null;
  const place = upNext.assignment.place;
  const time = place?.place_time ? formatTime(place.place_time.slice(0, 5), clock.language, clock.timeFormat) : '';
  const sub = place?.address || place?.description || '';
  return (
    <View style={[styles.card, styles.upNext, { borderColor: theme.m.cbr, backgroundColor: theme.m.card }]}>
      <View style={styles.upNextHead}>
        <T numberOfLines={1} style={[TYPE_PLAN.upNext, { color: theme.m.muted }]}>
          {t('mobileTrip.upNext')}
        </T>
        {upNext.minutesUntil != null && (
          <View style={[styles.countdown, { backgroundColor: theme.m.ic }]}>
            <T style={[font(11, 16.5, 600), { color: theme.m.ink }]}>
              {t('mobileTrip.inCountdown', { time: countdownText(upNext.minutesUntil) })}
            </T>
          </View>
        )}
      </View>
      <View style={styles.upNextBody}>
        <View style={styles.shrink}>
          <View style={styles.upNextTitle}>
            {time ? (
              <View style={[styles.upNextTime, { backgroundColor: theme.m.ic }]}>
                <T fit style={[TYPE_PLAN.upNextTime, { color: theme.m.ink }]}>
                  {time}
                </T>
              </View>
            ) : null}
            <T numberOfLines={1} style={[TYPE_PLAN.upNextName, styles.shrink, { color: theme.m.ink }]}>
              {place?.name}
            </T>
          </View>
          {sub ? (
            <T numberOfLines={1} style={[TYPE_PLAN.upNextSub, styles.upNextSub, { color: theme.m.muted }]}>
              {sub}
            </T>
          ) : null}
        </View>
        <View {...INERT} style={[styles.upNextArrow, { backgroundColor: theme.m.act }]}>
          <ChevronRight size={16} strokeWidth={2.4} color={theme.m.actfg} />
        </View>
      </View>
    </View>
  );
}

/** fmtTransitDuration (components/Planner/transitDisplay.tsx, which reads the window to size itself), for a countdown in minutes. */
function countdownText(minutes: number): string {
  if (minutes < 60) return t('transit.min', { count: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

/** The stay chip's name for VoiceOver (MPlanTimeline's stayLabel): the icon alone tells check-out from check-in. */
function stayLabel(chip: HotelChip): string {
  const kind = chip.variant === 'checkin' ? t('day.checkIn') : chip.variant === 'checkout' ? t('day.checkOut') : t('mobileTrip.stay');
  return `${kind} · ${chip.name}${chip.time ? ` · ${chip.time.slice(0, 5)}` : ''}`;
}

/** HotelChipIcon: green in, red out, a bed for the nights between. */
function StayIcon({ variant }: { variant: HotelChip['variant'] }) {
  const theme = useTheme();
  if (variant === 'checkout') return <LogOut size={12} strokeWidth={2.2} color={theme.m.stDanger} />;
  if (variant === 'checkin') return <LogIn size={12} strokeWidth={2.2} color={theme.m.stConfirmed} />;
  return <BedDouble size={12} strokeWidth={2.2} color={theme.m.muted} />;
}

/**
 * TimelineHeader: the day pill, the day's stay chips, the forecast and the Maps
 * button. The day sheet, the stay's sheet and the maps apps are not ported, so the
 * stay chips are read, not pressed.
 */
function TimelineHeader({ plan, view }: { plan: DayPlan; view: DayPlanView }) {
  const theme = useTheme();
  const WeatherIcon = weatherIconFor(view.weatherMain);
  const chip = [styles.dayChip, { backgroundColor: theme.m.ic }];
  return (
    <View style={[styles.header, { borderBottomColor: theme.m.rowbr }]}>
      {/* The web's strip scrolls rather than cut a stay's name. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripRow}>
        <View {...INERT} style={[chip, styles.dayChipLabelled]}>
          <CalendarDays size={16} strokeWidth={2} color={theme.m.muted} />
          <T fit numberOfLines={1} style={[TYPE_PLAN.chip, { color: theme.m.ink }]}>
            {plan.dayLabel}
          </T>
          <ChevronRight size={11} strokeWidth={2.4} color={theme.m.faint} />
        </View>
        {plan.hotelChips.map((stay) => (
          <View key={stay.key} accessible accessibilityLabel={stayLabel(stay)} style={[chip, styles.dayChipLabelled]}>
            <StayIcon variant={stay.variant} />
            <T fit numberOfLines={1} style={[TYPE_PLAN.chip, { color: theme.m.ink }]}>
              {stay.name}
            </T>
            {stay.time && (
              <T fit style={[TYPE_PLAN.chip, styles.tabular, { color: theme.m.muted }]}>
                {stay.time.slice(0, 5)}
              </T>
            )}
          </View>
        ))}
      </ScrollView>
      {view.weatherTemp != null && (
        <View
          accessible
          accessibilityLabel={
            plan.weatherAnchor?.name
              ? `${view.weatherTemp}° · ${t('day.weatherFor', { name: plan.weatherAnchor.name })}`
              : `${view.weatherTemp}°`
          }
          style={[chip, styles.dayChipLabelled, styles.pushEnd]}
        >
          <WeatherIcon size={16} strokeWidth={2} color={theme.m.muted} />
          <T fit style={[TYPE_PLAN.chip, styles.tabular, { color: theme.m.ink }]}>{`${view.weatherTemp}°`}</T>
        </View>
      )}
      {plan.canOpenMaps && (
        <View {...INERT} style={[chip, styles.routeButton]}>
          <Navigation size={16} strokeWidth={2} color={theme.m.ink} />
        </View>
      )}
    </View>
  );
}

function Row({ row, plan, clock, photosEnabled }: { row: PlanRow; plan: DayPlan; clock: RowClock; photosEnabled: boolean }) {
  const places = useTripStore((s) => s.places);
  switch (row.kind) {
    case 'place':
      return (
        <PlaceRow
          assignment={row.assignment}
          stopNumber={plan.stopNumbers.get(row.assignment.id)}
          fullPlace={places.find((p) => p.id === row.assignment.place_id)}
          bookingLine={bookingLineOf(row.linkedReservations)}
          clock={clock}
          photosEnabled={photosEnabled}
        />
      );
    case 'transport':
    case 'transit':
      return <TransportRow res={row.res} dayId={plan.day.id} clock={clock} />;
    case 'note':
      return <NoteRow note={row.note} clock={clock} />;
    case 'conn':
      return <ConnRow seg={row.seg} />;
  }
}

/**
 * One day of the Travel view (MPlanTimeline's PlanDayPage in go mode): the UP NEXT
 * card, then the frosted card with the day's header and its rows.
 */
export function DayTimeline({ view }: { view: DayPlanView }) {
  const theme = useTheme();
  const language = useLocale((s) => s.language);
  const timeFormat = useSettings((s) => s.settings.time_format);
  const photosEnabled = useTripStore((s) => s.placesPhotos);
  const plan = view.plan;
  const clock: RowClock = { language, timeFormat };
  return (
    <>
      {plan && <UpNextCard plan={plan} clock={clock} />}
      <View style={[styles.card, styles.dayCard, { borderColor: theme.m.cbr, backgroundColor: theme.m.card }]}>
        {plan && <TimelineHeader plan={plan} view={view} />}
        <ScrollView style={styles.flex1} contentContainerStyle={styles.rows}>
          {plan?.hotelLegs.top && <HotelConnRow seg={plan.hotelLegs.top.seg} name={plan.hotelLegs.top.name} placement="top" />}
          {plan?.rows.map((row) => <Row key={row.key} row={row} plan={plan} clock={clock} photosEnabled={photosEnabled} />)}
          {plan?.hotelLegs.bottom && (
            <HotelConnRow seg={plan.hotelLegs.bottom.seg} name={plan.hotelLegs.bottom.name} placement="bottom" />
          )}
          {plan && plan.rows.length === 0 && (
            <View style={styles.empty}>
              <T style={[TYPE_PLAN.empty, { color: theme.m.muted }]}>{t('dayplan.emptyDay')}</T>
            </View>
          )}
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  shrink: { flexShrink: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
  card: { borderRadius: 22, borderWidth: 1 },
  upNext: { flexShrink: 0, paddingHorizontal: 16, paddingVertical: 14 },
  upNextHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  countdown: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  upNextBody: { marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  upNextTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  upNextTime: { flexShrink: 0, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  upNextSub: { marginTop: 2 },
  upNextArrow: { marginStart: 8, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  dayCard: { flex: 1, minHeight: 0, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, flexShrink: 0 },
  strip: { flex: 1, minWidth: 0 },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayChip: { height: 40, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  dayChipLabelled: { gap: 6, paddingHorizontal: 12 },
  pushEnd: { marginStart: 'auto' },
  routeButton: { width: 40 },
  rows: { paddingHorizontal: 14, paddingBottom: 8, paddingTop: 4 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32 },
});
