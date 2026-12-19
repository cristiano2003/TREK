import { getIntlLanguage } from '@trek/shared';
import { findTodayDayId } from '@trek/web/components/Planner/today';
import { pickDockTabs } from '@trek/web/mobile/screens/trip/dockTabs';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Map as MapIcon, MoreHorizontal, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';

import { useChatStore } from '../assistant/chatStore';
import { t, useLocale } from '../i18n';
import { DayTimeline } from '../plan/Timeline';
import { useDayPlan } from '../plan/useDayPlan';
import { font } from '../theme/type';
import { useTheme } from '../theme/theme';
import { useTripStore } from '../trip/tripStore';
import { T } from '../ui/primitives';

const TYPE_SHELL = {
  segmentOn: font(13, 19.5, 600),
  segmentOff: font(13, 19.5, 500),
  dayChip: font(12, 18, 600),
  menuRow: font(14, 21, 600),
};

/** Hidden from VoiceOver and not pressable: a control whose feature this app does not have (see IconGlyph). */
const INERT = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/** The day chip's label, as MTripShell's dayChipLabel writes it: "Fri 11", else "Day 3". */
function dayChipLabel(date: string | null | undefined, language: string, fallback: string): string {
  if (date) {
    const day = new Date(`${date.slice(0, 10)}T00:00:00`);
    if (!Number.isNaN(day.getTime())) {
      return `${new Intl.DateTimeFormat(getIntlLanguage(language), { weekday: 'short' }).format(day)} ${day.getDate()}`;
    }
  }
  return fallback;
}

/** The dock's sections for the instance's addons, as useTripPlanner builds TRIP_TABS on a phone. */
function enabledTabIds(addons: string[]): Set<string> {
  const on = new Set(addons);
  return new Set([
    'plan',
    'transports',
    'buchungen',
    ...(on.has('roadtrip') ? ['roadtrip'] : []),
    ...(on.has('packing') ? ['listen'] : []),
    ...(on.has('budget') ? ['finanzplan'] : []),
  ]);
}

const TAB_LABEL_KEYS: Record<string, string> = {
  plan: 'trip.tabs.plan',
  roadtrip: 'roadtrip.title',
  transports: 'trip.tabs.transports',
  buchungen: 'trip.tabs.reservations',
  listen: 'trip.tabs.lists',
  finanzplan: 'trip.tabs.budget',
};

/** A round glass button of the top controls (MIconBtn, glass). */
function GlassRound({ children, label, onPress }: { children: React.ReactNode; label?: string; onPress?: () => void }) {
  const theme = useTheme();
  const style = [styles.round, { borderColor: theme.m.gbr, backgroundColor: theme.m.glass }];
  if (!onPress) {
    return (
      <View {...INERT} style={style}>
        {children}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={style}>
      {children}
    </Pressable>
  );
}

/** MTripShell's day chips: one per day, the selected one filled, today's ringed. Only choosing a day is ported. */
function DayChips({ dayId, onSelect }: { dayId: number | null; onSelect: (dayId: number) => void }) {
  const theme = useTheme();
  const days = useTripStore((s) => s.days);
  const language = useLocale((s) => s.language);
  const todayId = findTodayDayId(days);
  const [railWidth, setRailWidth] = useState(0);
  const active = days.findIndex((d) => d.id === dayId);
  // The pill under the active chip is measured as offsetLeft/offsetWidth are: whole points.
  const chipWidth = days.length > 0 ? (railWidth - 2 * (days.length - 1)) / days.length : 0;
  return (
    <View style={[styles.chipsRow, { top: 0 }]}>
      <View style={[styles.chipsGlass, { borderColor: theme.m.gbr, backgroundColor: theme.m.glass }]}>
        <View style={styles.rail} onLayout={(e) => setRailWidth(e.nativeEvent.layout.width)}>
          {active >= 0 && railWidth > 0 && (
            <View
              style={[
                styles.pill,
                {
                  backgroundColor: theme.m.act,
                  left: Math.round(active * (chipWidth + 2)),
                  width: Math.round(chipWidth),
                  boxShadow: '0 6px 16px -6px rgba(0,0,0,.4)',
                },
              ]}
            />
          )}
          {days.map((day, i) => {
            const on = day.id === dayId;
            const today = day.id === todayId;
            const label = dayChipLabel(day.date, language, t('planner.dayN', { n: day.day_number ?? i + 1 }));
            return (
              <Pressable
                key={day.id}
                accessibilityRole="button"
                accessibilityLabel={today ? `${label}, ${t('mobileTrip.today')}` : label}
                accessibilityState={{ selected: on }}
                onPress={() => !on && onSelect(day.id)}
                style={[styles.chip, today && !on && { boxShadow: `inset 0 0 0 1.5px ${theme.m.stInfo}` }]}
              >
                {today && <View style={[styles.todayDot, { backgroundColor: on ? theme.m.actfg : theme.m.stInfo }]} />}
                <T fit style={[TYPE_SHELL.dayChip, { color: on ? theme.m.actfg : theme.m.ink }]}>
                  {label}
                  </T>
                {on && (
                  <View {...INERT} style={styles.chipChevron}>
                    <ChevronDown size={11} strokeWidth={2.6} color={theme.m.actfg} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
      <GlassRound>
        <CalendarDays size={16} strokeWidth={2.2} color={theme.m.ink} />
      </GlassRound>
    </View>
  );
}

/** The More sheet (MMehrSheet) with what this app has of it: the assistant. */
function MoreSheet({ onClose, onAssistant }: { onClose: () => void; onAssistant: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const available = useChatStore((s) => s.status?.available === true);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="none" accessibilityLabel={t('common.close')} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        style={[
          styles.sheetRegion,
          { top: Math.round(insets.top) + 12 + 56, bottom: 84 + Math.round(insets.bottom) + 16 },
        ]}
        pointerEvents="box-none"
      >
        <View
          accessibilityViewIsModal
          accessibilityLabel={t('mobileTrip.more')}
          style={[
            styles.sheet,
            { backgroundColor: theme.m.sheetop, borderColor: theme.m.shbr, boxShadow: '0 -8px 40px -14px rgba(0,0,0,.45)' },
          ]}
        >
          {available && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('assistant.mobile.tile')}
              onPress={onAssistant}
              style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: theme.m.ic }]}
            >
              <View style={[styles.menuIcon, { backgroundColor: theme.m.ic }]}>
                <Sparkles size={17} strokeWidth={2} color={theme.m.muted} />
              </View>
              <T style={[TYPE_SHELL.menuRow, styles.flex1, { color: theme.m.ink }]}>{t('assistant.mobile.tile')}</T>
              <ChevronRight size={16} color={theme.m.muted} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * The trip on a phone (MTripShell) in its Travel view: the top controls, the day
 * chips, the selected day's plan and the dock. Back, the day chips and More are
 * live; the other controls are drawn as the web draws them and do nothing.
 */
export function TripScreen({ onBack, onAssistant }: { onBack: () => void; onAssistant: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { dayId, selectDay, addons, hasDays } = useTripStore(
    useShallow((s) => ({ dayId: s.selectedDayId, selectDay: s.selectDay, addons: s.enabledAddons, hasDays: s.days.length > 0 }))
  );
  const view = useDayPlan(dayId);
  const [moreOpen, setMoreOpen] = useState(false);
  const safeTop = Math.round(insets.top) + 12;
  const dock = pickDockTabs(enabledTabIds(addons));

  return (
    <View style={[styles.flex1, { backgroundColor: theme.m.bg }]}>
      <View style={[styles.flex1, theme.m.screenBackgroundImage !== 'none' && { backgroundImage: theme.m.screenBackgroundImage }]}>
        <View style={[styles.column, { top: safeTop + 102, bottom: Math.round(insets.bottom) + 90 }]}>
          <DayTimeline view={view} />
        </View>

        {hasDays && (
          <View style={[styles.chrome, { top: safeTop + 50 }]}>
            <DayChips dayId={dayId} onSelect={selectDay} />
          </View>
        )}

        <View style={[styles.chrome, styles.topRow, { top: safeTop }]}>
          <GlassRound label={t('common.back')} onPress={onBack}>
            <ChevronLeft size={19} strokeWidth={2.2} color={theme.m.ink} />
          </GlassRound>
          <View style={styles.segmentRegion} pointerEvents="box-none">
            <View style={[styles.segment, { borderColor: theme.m.gbr, backgroundColor: theme.m.glass }]}>
              <View accessible accessibilityRole="header" style={[styles.segmentItem, { backgroundColor: theme.m.act }]}>
                <T fit style={[TYPE_SHELL.segmentOn, { color: theme.m.actfg }]}>
                  {t('mobileTrip.travel')}
                </T>
              </View>
              {(['trip.mobilePlan', 'trip.mobilePlaces'] as const).map((key) => (
                <View key={key} {...INERT} style={styles.segmentItem}>
                  <T fit style={[TYPE_SHELL.segmentOff, { color: theme.m.ink }]}>
                    {t(key)}
                  </T>
                </View>
              ))}
            </View>
          </View>
          <GlassRound>
            <MapIcon size={18} strokeWidth={2} color={theme.m.ink} />
          </GlassRound>
        </View>

        <View
          accessibilityLabel={t('mobileNav.navigation')}
          style={[
            styles.dock,
            {
              bottom: Math.round(insets.bottom) + 12,
              borderColor: theme.m.gbr,
              backgroundColor: theme.m.dock,
              boxShadow: theme.shadow.dock,
            },
          ]}
        >
          {dock.map(({ id, icon: Icon }) => {
            const on = id === 'plan' && !moreOpen;
            return (
              <View
                key={id}
                {...(on ? { accessible: true, accessibilityLabel: t(TAB_LABEL_KEYS[id] ?? id), accessibilityState: { selected: true } } : INERT)}
                style={[styles.dockItem, on && { backgroundColor: theme.m.act }]}
              >
                <Icon size={20} strokeWidth={2} color={on ? theme.m.actfg : theme.m.muted} />
              </View>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('mobileTrip.more')}
            accessibilityState={{ expanded: moreOpen }}
            onPress={() => setMoreOpen((open) => !open)}
            style={[styles.dockItem, moreOpen && { backgroundColor: theme.m.ic, borderWidth: 1.5, borderColor: theme.m.act }]}
          >
            <MoreHorizontal size={20} strokeWidth={2.2} color={moreOpen ? theme.m.ink : theme.m.muted} />
          </Pressable>
        </View>

        {moreOpen && (
          <MoreSheet
            onClose={() => setMoreOpen(false)}
            onAssistant={() => {
              setMoreOpen(false);
              onAssistant();
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1, minWidth: 0 },
  column: { position: 'absolute', left: 16, right: 16, gap: 12 },
  chrome: { position: 'absolute', left: 16, right: 16 },
  topRow: { height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  segmentRegion: { position: 'absolute', top: 0, bottom: 0, left: 48, right: 48, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 3 },
  segmentItem: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  chipsRow: { flexDirection: 'row', gap: 6 },
  chipsGlass: { flex: 1, minWidth: 0, borderRadius: 999, borderWidth: 1, padding: 3 },
  // The rail scrolls on the web, so it clips the active pill's shadow to its own round box.
  rail: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 30, borderRadius: 999, overflow: 'hidden' },
  pill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 999 },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  todayDot: { width: 5, height: 5, borderRadius: 2.5 },
  chipChevron: { opacity: 0.7 },
  dock: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  dockItem: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  sheetRegion: { position: 'absolute', left: 16, right: 16, justifyContent: 'flex-end' },
  sheet: { borderRadius: 26, borderWidth: 1, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 8 },
  menuRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8 },
  menuIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
