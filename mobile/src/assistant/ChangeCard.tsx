import type { ChangeItem } from '@trek/web/components/Assistant/assistantParts';
import { Check, CheckCheck, CircleCheck, ListChecks, LoaderCircle, MapPin, TriangleAlert, Undo2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { badgeFont, font, TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { IconButton, T } from '../ui/primitives';
import { ChangeRows } from './ChangeRows';
import { dayChangesOf, excludedOf, invalidEdits, undoableNow, useFitCheck, useUndoClock, useWeekDays, type WeekDay } from './changeModel';
import { chatOf, useChatStore } from './chatStore';

function CardHead({ open, count, actions }: { open: boolean; count: number; actions: React.ReactNode }) {
  const theme = useTheme();
  const Icon = open ? ListChecks : CheckCheck;
  return (
    <View style={[styles.head, { backgroundColor: open ? theme.tint.neutral : theme.tint.done }]}>
      <View style={styles.headRow}>
        <View style={[styles.headTile, { backgroundColor: theme.surface.card, boxShadow: theme.shadow.sm }]}>
          <Icon size={15} strokeWidth={2} color={open ? theme.info.DEFAULT : theme.success.DEFAULT} />
          <View
            style={[
              styles.count,
              {
                backgroundColor: theme.surface.card,
                boxShadow: `0 0 0 1px ${theme.edge.DEFAULT}, ${theme.shadow.sm}`,
              },
            ]}
          >
            <T style={[styles.countText, { color: theme.content.secondary }]}>{count}</T>
          </View>
        </View>
        <View style={styles.headTitle}>
          <T numberOfLines={2} style={[styles.title, { color: theme.content.DEFAULT }]}>
            {t(open ? 'assistant.change.title' : 'assistant.change.doneTitle')}
          </T>
        </View>
        <View style={styles.headActions}>{actions}</View>
      </View>
    </View>
  );
}

function FitPill({ problems }: { problems: string[] }) {
  const theme = useTheme();
  const ok = problems.length === 0;
  const tone = ok ? theme.success : theme.warning;
  const Icon = ok ? CircleCheck : TriangleAlert;
  const pill = (
    <View style={[styles.fit, { backgroundColor: tone.soft }]}>
      <Icon size={12} strokeWidth={2} color={tone.DEFAULT} />
      <T fit numberOfLines={1} style={[TYPE.caption(500), { color: tone.DEFAULT }]}>
        {ok ? t('assistant.check.ok') : t('assistant.check.issues', { count: problems.length })}
      </T>
    </View>
  );
  if (ok) return pill;
  return <Pressable onPress={() => Alert.alert(problems.slice(0, 3).join('\n'))}>{pill}</Pressable>;
}

function WeekOverview({
  days,
  excluded,
  disabled,
  onToggleDay,
}: {
  days: readonly WeekDay[];
  excluded: ReadonlySet<string>;
  disabled: boolean;
  onToggleDay: (ids: readonly string[], include: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View accessibilityRole="none" accessibilityLabel={t('assistant.week.title')} style={styles.week}>
      {days.map((day) => {
        const on = day.ids.filter((id) => !excluded.has(id)).length;
        const taken = on > 0;
        const count = taken ? on : day.ids.length;
        const weekday = day.weekday ?? t('assistant.week.day');
        return (
          <Pressable
            key={day.id}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: taken, disabled }}
            accessibilityLabel={`${weekday} ${day.n}, ${t('assistant.week.changes', { count })}`}
            onPress={() => onToggleDay(day.ids, !taken)}
            style={[
              styles.weekDay,
              taken
                ? { backgroundColor: theme.accent.DEFAULT, boxShadow: theme.shadow.sm }
                : { backgroundColor: theme.surface.secondary },
            ]}
          >
            <T style={[font(12, 15), { color: taken ? theme.accent.text : theme.content.faint, opacity: taken ? 0.75 : 1 }]}>
              {weekday}
            </T>
            <T
              style={[
                font(14, 17.5, 600),
                { fontVariant: ['tabular-nums'], color: taken ? theme.accent.text : theme.content.faint },
                !taken && { textDecorationLine: 'line-through' },
              ]}
            >
              {day.n}
            </T>
            <View
              style={[
                styles.weekCount,
                { backgroundColor: taken ? theme.surface.card : theme.surface.tertiary, borderColor: theme.surface.card },
              ]}
            >
              <T style={[badgeFont(12, 600), { fontVariant: ['tabular-nums'], color: taken ? theme.content.DEFAULT : theme.content.faint }]}>
                {count}
              </T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function DialogButton({
  primary = false,
  disabled,
  onPress,
  icon,
  label,
}: {
  primary?: boolean;
  disabled?: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  label: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.dialogButton,
        primary
          ? { backgroundColor: theme.accent.DEFAULT, paddingHorizontal: 16 }
          : { backgroundColor: theme.surface.card, paddingHorizontal: 14, boxShadow: `0 0 0 1px ${theme.edge.faint}, ${theme.shadow.sm}` },
        disabled && { opacity: 0.5 },
      ]}
    >
      {icon}
      <T fit numberOfLines={1} style={[font(13, 19.5, 500), { color: primary ? theme.accent.text : theme.content.DEFAULT }]}>
        {label}
      </T>
    </Pressable>
  );
}

function UndoAllButton({ tripId, toolCallIds }: { tripId: number; toolCallIds: readonly string[] }) {
  const undoBlock = useChatStore((s) => s.undoBlock);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const { done, stale, failed } = await undoBlock(tripId, toolCallIds);
      if (failed > 0) Alert.alert(t('assistant.change.undoAllFailed', { count: failed }));
      else if (stale > 0) Alert.alert(t('assistant.change.undoAllPartial', { done, stale }));
    } finally {
      setBusy(false);
    }
  };
  return <IconButton icon={busy ? LoaderCircle : Undo2} label={t('assistant.change.undoAll')} disabled={busy} onPress={() => void run()} />;
}

export function ChangeCard({ tripId, items }: { tripId: number; items: ChangeItem[] }) {
  const theme = useTheme();
  const isRunning = useChatStore((s) => chatOf(s, tripId).isRunning);
  const undone = useChatStore((s) => chatOf(s, tripId).undone);
  const choices = useChatStore((s) => chatOf(s, tripId).changeChoices);
  const planEdits = useChatStore((s) => chatOf(s, tripId).planEdits);
  const decide = useChatStore((s) => s.decide);
  const undo = useChatStore((s) => s.undo);
  const choosePlanChanges = useChatStore((s) => s.choosePlanChanges);
  const savePlanEdit = useChatStore((s) => s.savePlanEdit);
  const excluded = useMemo(() => excludedOf(items, choices), [items, choices]);
  const now = useUndoClock(items);

  const pending = items.filter((i) => i.state === 'pending');
  const chosen = pending.filter((i) => !excluded.has(i.toolCallId)).length;
  const invalid = invalidEdits(pending, excluded, planEdits);
  const changes = useMemo(() => dayChangesOf(items, excluded), [items, excluded]);
  const undoable = items.filter((i) => undoableNow(i, undone, now)).map((i) => i.toolCallId);
  const week = useWeekDays(tripId, pending);
  const [showAll, setShowAll] = useState(false);
  const folded = week.length > 0 && !showAll;
  const fit = useFitCheck(tripId, changes, t);

  const toggleDay = (ids: readonly string[], include: boolean) => choosePlanChanges(tripId, ids, include);
  const toggle = (toolCallId: string) => toggleDay([toolCallId], excluded.has(toolCallId));
  const submit = (applyChosen: boolean) =>
    decide(
      tripId,
      pending.map((i) => {
        const approved = applyChosen && !excluded.has(i.toolCallId);
        const edits = approved ? planEdits[i.toolCallId] : undefined;
        return { toolCallId: i.toolCallId, approved, ...(edits ? { planEdits: edits } : {}) };
      })
    );
  const runUndo = async (toolCallId: string) => {
    const outcome = await undo(tripId, toolCallId);
    if (outcome === 'stale') Alert.alert(t('assistant.change.undoStale'));
    else if (outcome === 'failed') Alert.alert(t('assistant.change.undoFailed'));
  };

  const open = pending.length > 0;
  const actions = open ? (
    <>
      {fit && <FitPill problems={fit} />}
      {changes.length > 0 && <IconButton icon={MapPin} label={t('assistant.change.viewOnMap')} />}
    </>
  ) : (
    undoable.length >= 2 && <UndoAllButton tripId={tripId} toolCallIds={undoable} />
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface.card, borderColor: theme.edge.faint, boxShadow: theme.shadow.card },
      ]}
    >
      <View style={styles.clip}>
        <CardHead open={open} count={items.length} actions={actions} />
        <View style={[styles.body, !open && { paddingBottom: 12 }]}>
          {open && week.length > 0 && (
            <WeekOverview days={week} excluded={excluded} disabled={isRunning} onToggleDay={toggleDay} />
          )}
          {folded && (
            <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} style={styles.showAll}>
              <T style={[TYPE.caption(500), { color: theme.content.muted, textAlign: 'center' }]}>
                {t('assistant.week.showAll', { count: pending.length })}
              </T>
            </Pressable>
          )}
          <ChangeRows
            items={items}
            folded={folded}
            excluded={excluded}
            disabled={isRunning}
            undone={undone}
            undoable={undoable}
            onToggle={toggle}
            onUndo={(id) => void runUndo(id)}
            planEdits={planEdits}
            onEdit={(id, patch) => savePlanEdit(tripId, id, patch)}
          />
        </View>
        {open && (
          <View style={[styles.foot, { backgroundColor: theme.surface.secondary, borderTopColor: theme.edge.faint }]}>
            <DialogButton label={t('assistant.change.discard')} disabled={isRunning} onPress={() => void submit(false)} />
            <DialogButton
              primary
              label={pending.length === 1 ? t('assistant.change.apply') : t('assistant.change.applyN', { count: chosen })}
              disabled={isRunning || chosen === 0 || invalid}
              onPress={() => void submit(true)}
              icon={<Check size={14} strokeWidth={2} color={theme.accent.text} />}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1 },
  clip: { borderRadius: 15, overflow: 'hidden' },
  head: { paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headTile: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    top: -4,
    end: -4,
    height: 16,
    minWidth: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { ...badgeFont(12, 500, 'Geist'), fontVariant: ['tabular-nums'] },
  headTitle: { flex: 1, minWidth: 0 },
  title: { ...font(13.5, 16.875, 700), letterSpacing: -0.135 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  fit: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, borderRadius: 12, paddingHorizontal: 8 },
  body: { paddingHorizontal: 14 },
  week: { flexDirection: 'row', gap: 8, paddingTop: 4, marginBottom: 8 },
  weekDay: { flex: 1, flexBasis: 0, minWidth: 0, alignItems: 'center', borderRadius: 8, paddingVertical: 6 },
  weekCount: {
    position: 'absolute',
    top: -6,
    end: -6,
    height: 20,
    minWidth: 20,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showAll: { marginBottom: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  foot: {
    marginTop: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dialogButton: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, paddingVertical: 8 },
});
