import type { Assignment, DayNote, Place } from '@trek/shared';
import { getNoteIcon, RES_ICONS } from '@trek/web/components/Planner/DayPlanSidebar.constants';
import { transportSubtitle, type TransportEntry } from '@trek/web/mobile/screens/trip/plan/planTimelineModel';
import type { RouteSegment } from '@trek/web/types';
import { getDisplayTimeForDay, getSpanPhase } from '@trek/web/utils/dayMerge';
import { splitNoteTime } from '@trek/web/utils/dayNoteTime';
import { formatTime, splitReservationDateTime } from '@trek/web/utils/formatters';
import { BedDouble, Bike, Car, Footprints, type LucideIcon, Ticket, Zap } from 'lucide-react-native';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { font, fontShifted } from '../theme/type';
import { type Theme, useTheme } from '../theme/theme';
import { T } from '../ui/primitives';
import { PlaceAvatar } from './PlaceAvatar';

export interface RowClock {
  language: string;
  timeFormat: string;
}

const fmtTime = (time: string | null | undefined, clock: RowClock): string =>
  time ? formatTime(time.slice(0, 5), clock.language, clock.timeFormat) : '';

function routeModeIcon(mode: string | null | undefined): LucideIcon {
  if (mode === 'walking') return Footprints;
  if (mode === 'cycling') return Bike;
  if (mode?.startsWith('plugin:')) return Zap;
  return Car;
}

const TYPE_ROW = {
  name: font(14, 20, 600),
  chip: fontShifted(12, 16.8, 600, 'Poppins', 0),
  sub: font(12, 14.4),
  caption: fontShifted(12, 16.8, 400, 'Poppins', 0),
  stop: font(9, 9, 700, 'Geist'),
  note: font(14, 21, 600),
  noteDetail: font(11.5, 16.1, 400, 'Geist'),
};

function TimeChip({ children, theme }: { children: string; theme: Theme }) {
  return (
    <View style={[styles.timeChip, { backgroundColor: theme.m.ic }]}>
      <T fit style={[TYPE_ROW.chip, styles.tabular, { color: theme.m.ink }]}>
        {children}
      </T>
    </View>
  );
}

function AvatarRing({ children, style }: { children: ReactNode; style?: object }) {
  const theme = useTheme();
  return (
    <View style={[styles.ringShadow, { boxShadow: theme.shadow.elevated }]}>
      <View style={[styles.ring, { borderColor: theme.m.avbr, backgroundColor: theme.m.ic }, style]}>{children}</View>
    </View>
  );
}

export const PlaceRow = memo(function PlaceRow({
  assignment,
  stopNumber,
  fullPlace,
  bookingLine,
  clock,
  photosEnabled,
}: {
  assignment: Assignment;
  stopNumber: number | undefined;
  fullPlace: Place | undefined;
  bookingLine: string | null;
  clock: RowClock;
  photosEnabled: boolean;
}) {
  const theme = useTheme();
  const place = assignment.place;
  const time = fmtTime(place?.place_time, clock);
  const sub = bookingLine ?? (place?.address || place?.description || '');
  const avatarPlace = fullPlace ?? {
    id: place?.id ?? assignment.place_id,
    name: place?.name ?? '',
    image_url: place?.image_url ?? null,
    google_place_id: place?.google_place_id ?? null,
    osm_id: null,
    lat: place?.lat ?? null,
    lng: place?.lng ?? null,
  };
  return (
    <View style={styles.placeRow}>
      <View style={styles.avatarSlot}>
        <AvatarRing>
          <PlaceAvatar
            place={avatarPlace}
            size={27}
            category={place?.category ? { color: place.category.color, icon: place.category.icon } : null}
            photosEnabled={photosEnabled}
          />
        </AvatarRing>
        {stopNumber != null && (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.stopNum, { backgroundColor: theme.m.act, boxShadow: `0 0 0 1.5px ${theme.m.bg}` }]}
          >
            <T style={[TYPE_ROW.stop, styles.tabular, { color: theme.m.actfg }]}>{stopNumber}</T>
          </View>
        )}
      </View>
      <View style={styles.column}>
        <View style={styles.titleRow}>
          <T numberOfLines={2} style={[TYPE_ROW.name, styles.shrink, { color: theme.m.ink }]}>
            {place?.name}
          </T>
          {time ? <TimeChip theme={theme}>{time}</TimeChip> : null}
        </View>
        {sub ? (
          <View style={styles.subRow}>
            {bookingLine && <Ticket size={12} strokeWidth={2} color={theme.m.muted} />}
            <T numberOfLines={1} style={[TYPE_ROW.sub, styles.shrink, { color: theme.m.muted }]}>
              {sub}
            </T>
          </View>
        ) : null}
        {assignment.notes ? (
          <View style={[styles.noteBubble, { backgroundColor: theme.m.ic }]}>
            <T numberOfLines={2} style={[TYPE_ROW.caption, { color: theme.m.muted }]}>
              {assignment.notes}
            </T>
          </View>
        ) : null}
      </View>
    </View>
  );
});

export const ConnRow = memo(function ConnRow({ seg }: { seg: RouteSegment }) {
  const theme = useTheme();
  const Icon = routeModeIcon(seg.mode);
  const duration = seg.durationText ?? (seg.mode === 'walking' ? seg.walkingText : seg.drivingText);
  return (
    <View style={styles.connRow} accessible accessibilityLabel={[duration, seg.distanceText].filter(Boolean).join(', ')}>
      <View style={[styles.rule, { backgroundColor: theme.m.rowbr }]} />
      <View style={[styles.legPill, { borderColor: theme.m.rowbr, backgroundColor: theme.m.glass, boxShadow: theme.shadow.elevated }]}>
        <Icon size={14} strokeWidth={2} color={theme.m.muted} />
        <View style={styles.legText}>
          <T fit style={[TYPE_ROW.chip, { color: theme.m.ink }]}>
            {duration}
          </T>
          {seg.distanceText ? (
            <T fit style={[TYPE_ROW.caption, { color: theme.m.muted }]}>
              {seg.distanceText}
            </T>
          ) : null}
        </View>
      </View>
      <View style={[styles.rule, { backgroundColor: theme.m.rowbr }]} />
    </View>
  );
});

export function HotelConnRow({ seg, name, placement }: { seg: RouteSegment; name: string; placement: 'top' | 'bottom' }) {
  const theme = useTheme();
  const hotel = (
    <View style={styles.hotelLine}>
      <BedDouble size={11} strokeWidth={2} color={theme.m.muted} />
      <T numberOfLines={1} style={[font(12, 16.8, 500), styles.shrink, { color: theme.m.muted }]}>
        {name}
      </T>
    </View>
  );
  return (
    <View style={styles.hotelRow}>
      {placement === 'top' ? hotel : null}
      <ConnRow seg={seg} />
      {placement === 'bottom' ? hotel : null}
    </View>
  );
}

function wash(hex: string, share: number): string {
  const n = Number.parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${share})`;
}

export function NoteRow({ note, clock }: { note: DayNote; clock: RowClock }) {
  const theme = useTheme();
  const Icon = getNoteIcon(note.icon) as LucideIcon;
  const coloured = note.color && /^#[0-9a-f]{3,8}$/i.test(note.color) ? note.color : null;
  const skin = coloured
    ? { background: wash(coloured, 0.11), border: wash(coloured, 0.38), iconBackground: wash(coloured, 0.22), iconColor: coloured }
    : { background: theme.m.ic, border: theme.edge.faint, iconBackground: theme.surface.hover, iconColor: theme.content.muted };
  const { time: noteTime, detail } = splitNoteTime(note.time);
  const time = noteTime ? fmtTime(noteTime, clock) : '';
  const [title, ...rest] = note.text.split('\n');
  const extra = rest.join('\n').trim();
  return (
    <View style={styles.noteRow}>
      <AvatarRing style={coloured ? { backgroundColor: skin.iconBackground, borderColor: skin.border } : undefined}>
        <Icon size={14} strokeWidth={2} color={skin.iconColor} />
      </AvatarRing>
      <View style={[styles.noteCard, { borderColor: skin.border, backgroundColor: skin.background }]}>
        <View style={styles.noteHead}>
          {time ? <TimeChip theme={theme}>{time}</TimeChip> : null}
          <T style={[TYPE_ROW.note, styles.shrink, { color: theme.m.ink }]}>{title}</T>
        </View>
        {extra ? <T style={[TYPE_ROW.noteDetail, { color: theme.m.muted }]}>{extra}</T> : null}
        {detail ? <T style={[TYPE_ROW.noteDetail, { color: theme.m.muted }]}>{detail}</T> : null}
      </View>
    </View>
  );
}

export function TransportRow({ res, dayId, clock }: { res: TransportEntry; dayId: number; clock: RowClock }) {
  const theme = useTheme();
  const Icon = ((RES_ICONS as Record<string, LucideIcon>)[res.type] ?? Ticket) as LucideIcon;
  const phase = getSpanPhase(res, dayId);
  const start = splitReservationDateTime(getDisplayTimeForDay(res, dayId)).time;
  const end = splitReservationDateTime(res.reservation_end_time).time;
  const time = start ? `${fmtTime(start, clock)}${phase === 'single' && end ? ` – ${fmtTime(end, clock)}` : ''}` : '';
  const sub = transportSubtitle(res, (key, params) =>
    t(key, params ? Object.fromEntries(Object.entries(params).map(([k, v]) => [k, v ?? ''])) : undefined)
  );
  return (
    <View style={styles.placeRow}>
      <AvatarRing>
        <Icon size={14} strokeWidth={2} color={theme.m.muted} />
      </AvatarRing>
      <View style={styles.column}>
        <View style={styles.titleRow}>
          <T numberOfLines={2} style={[TYPE_ROW.name, styles.shrink, { color: theme.m.ink }]}>
            {res.title}
          </T>
          {time ? <TimeChip theme={theme}>{time}</TimeChip> : null}
        </View>
        {sub ? (
          <T numberOfLines={1} style={[TYPE_ROW.sub, { color: theme.m.muted }]}>
            {sub}
          </T>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  shrink: { flexShrink: 1, minWidth: 0 },
  placeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  avatarSlot: { marginTop: 1, flexShrink: 0 },
  ringShadow: { width: 30, height: 30, borderRadius: 15 },
  ring: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopNum: {
    position: 'absolute',
    end: -4,
    bottom: -3,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6, minHeight: 20 },
  timeChip: { flexShrink: 0, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1, minWidth: 0 },
  noteBubble: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 6, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 },
  rule: { height: 1, flex: 1 },
  legPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 24,
    maxWidth: '85%',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  legText: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6, rowGap: 2 },
  hotelRow: { marginTop: 4 },
  hotelLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginVertical: 2 },
  noteCard: { flex: 1, minWidth: 0, borderRadius: 13, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 7 },
  noteHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, minWidth: 0 },
});
