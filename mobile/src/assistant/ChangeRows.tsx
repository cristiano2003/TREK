import type { AssistantChangeLabelKey, AssistantChangePreview, AssistantChangeRow, AssistantPlanEdits } from '@trek/shared';
import type { ChangeItem } from '@trek/web/components/Assistant/assistantParts';
import { isDayNoteProposal, isVisitProposal, proposalNote } from '@trek/web/components/Assistant/assistantPlanFieldsModel';
import { TOOL_LABELS, verbLookOf } from '@trek/web/components/Assistant/cards/cardLooks';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  CircleSlash,
  Clock,
  Hash,
  ListOrdered,
  LoaderCircle,
  LogIn,
  LogOut,
  type LucideIcon,
  MapPin,
  Pencil,
  Tag,
  TriangleAlert,
  Undo2,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { badgeFont, font, TYPE } from '../theme/type';
import { type Theme, useTheme } from '../theme/theme';
import { useTripStore } from '../trip/tripStore';
import { IconButton, IconGlyph, T } from '../ui/primitives';
import { PlanEditSheet } from './PlanEditSheet';

type Tone = 'success' | 'info' | 'warning' | 'danger';

function verbLabel(preview: AssistantChangePreview): string {
  const own = preview.tool ? TOOL_LABELS[preview.tool]?.labelKey : undefined;
  return t(typeof own === 'string' ? own : verbLookOf(preview.verbKey).labelKey);
}

function KindTile({ preview, dimmed }: { preview: AssistantChangePreview | null; dimmed: boolean }) {
  const theme = useTheme();
  if (!preview) return <View style={[styles.tile, { backgroundColor: theme.surface.tertiary }]} />;
  const look = verbLookOf(preview.verbKey);
  const tone = (look.tone ?? 'info') as Tone;
  const Icon = look.Icon as unknown as LucideIcon;
  const bg = dimmed ? theme.surface.secondary : theme[tone].soft;
  const fg = dimmed ? theme.content.faint : theme[tone].DEFAULT;
  return (
    <View style={[styles.tile, { backgroundColor: bg }]}>
      <Icon size={14} strokeWidth={2.1} color={fg} />
    </View>
  );
}

const KEY_FIELDS: Partial<Record<AssistantChangeLabelKey, LucideIcon>> = {
  day: CalendarDays,
  time: Clock,
  endTime: Clock,
  checkIn: LogIn,
  checkOut: LogOut,
  dueDate: CalendarClock,
  category: Tag,
  price: Wallet,
  quantity: Hash,
  order: ListOrdered,
};
const KEY_ORDER = Object.keys(KEY_FIELDS) as AssistantChangeLabelKey[];
const MAX_FACTS = 3;

function ChangeFields({ rows, visit, edits }: { rows: AssistantChangeRow[]; visit: boolean; edits?: AssistantPlanEdits }) {
  const theme = useTheme();
  const categoryName = useTripStore((s) =>
    edits?.categoryId == null ? undefined : s.categories.find((c) => c.id === edits.categoryId)?.name
  );
  const dayWord = t('assistant.week.day');
  const shown = (row: AssistantChangeRow, value: string | null | undefined) =>
    row.labelKey === 'day' && value && /^#\d+$/.test(value) ? `${dayWord} ${value.slice(1)}` : (value ?? '');
  let editedRows = rows;
  if (visit && edits) {
    const fields = [
      ['time', edits.startTime],
      ['endTime', edits.endTime],
      ['category', edits.categoryId === null ? null : categoryName],
    ] as const;
    for (const [labelKey, after] of fields) {
      if (after === undefined) continue;
      editedRows = editedRows.filter((row) => row.labelKey !== labelKey);
      if (after) editedRows.push({ op: 'add', labelKey, before: null, after });
    }
  }
  const end = visit ? editedRows.find((row) => row.labelKey === 'endTime')?.after : undefined;
  const start = visit ? editedRows.find((row) => row.labelKey === 'time') : undefined;
  const visible =
    start?.after && end
      ? editedRows
          .filter((row) => row.labelKey !== 'endTime')
          .map((row) => (row === start ? { ...row, after: `${row.after} – ${end}` } : row))
      : editedRows;
  const facts = visible
    .filter((row) => row.labelKey in KEY_FIELDS && row.after)
    .sort((a, b) => KEY_ORDER.indexOf(a.labelKey) - KEY_ORDER.indexOf(b.labelKey))
    .slice(0, MAX_FACTS);
  return (
    <>
      {facts.map((row, i) => {
        const Icon = KEY_FIELDS[row.labelKey] ?? Tag;
        const before = row.op !== 'add' && row.before ? shown(row, row.before) : null;
        return (
          <View key={`${row.labelKey}-${i}`} style={[styles.pill, pillLook(theme)]}>
            <Icon size={10} strokeWidth={2.2} color={theme.content.faint} />
            {before !== null && (
              <>
                <T style={[styles.pillText, { color: theme.content.faint, textDecorationLine: 'line-through' }]}>{before}</T>
                <ArrowRight size={9} color={theme.content.faint} />
              </>
            )}
            <T numberOfLines={1} style={[styles.pillText, { color: theme.content.secondary }]}>
              {shown(row, row.after)}
            </T>
          </View>
        );
      })}
    </>
  );
}

const pillLook = (theme: Theme) => ({
  backgroundColor: theme.surface.card,
  boxShadow: `${theme.shadow.sm}, inset 0 0 0 1px ${theme.edge.faint}`,
});

const RECEIPT = {
  applying: { labelKey: 'assistant.change.applying', Icon: LoaderCircle, tone: 'muted' },
  applied: { labelKey: 'assistant.change.applied', Icon: Check, tone: 'success' },
  failed: { labelKey: 'assistant.change.failed', Icon: TriangleAlert, tone: 'danger' },
  discarded: { labelKey: 'assistant.change.discarded', Icon: CircleSlash, tone: 'faint' },
  expired: { labelKey: 'assistant.change.expired', Icon: CircleSlash, tone: 'faint' },
} as const;

function receiptColor(theme: Theme, tone: (typeof RECEIPT)[keyof typeof RECEIPT]['tone']): string {
  if (tone === 'success') return theme.success.DEFAULT;
  if (tone === 'danger') return theme.danger.DEFAULT;
  return tone === 'muted' ? theme.content.muted : theme.content.faint;
}

function ChangeHead({ item, struck }: { item: ChangeItem; struck: boolean }) {
  const theme = useTheme();
  const preview = item.preview;
  if (!preview) return <View style={[styles.skeleton, { backgroundColor: theme.surface.tertiary }]} />;
  return (
    <View style={styles.minW0}>
      <T
        numberOfLines={1}
        style={[font(14, 17.5, 600), { color: theme.content.DEFAULT }, struck && { textDecorationLine: 'line-through' }]}
      >
        {preview.subject}
      </T>
      <View style={styles.factsLine}>
        <T numberOfLines={1} style={[TYPE.faint(), { color: theme.content.faint }]}>
          {verbLabel(preview)}
        </T>
      </View>
    </View>
  );
}

function Receipt({
  item,
  undone,
  canUndo,
  onUndo,
}: {
  item: ChangeItem;
  undone: boolean;
  canUndo: boolean;
  onUndo: () => void;
}) {
  const theme = useTheme();
  if (item.state === 'pending') return null;
  const receipt = undone ? RECEIPT.discarded : RECEIPT[item.state];
  const { Icon } = receipt;
  const applied = item.state === 'applied' && !undone ? item.applied : null;
  const settled = item.state === 'discarded' || item.state === 'expired' || undone;
  const onMap = applied && (applied.entity === 'place' || applied.entity === 'assignment');
  return (
    <View style={styles.receipt}>
      <KindTile preview={item.preview} dimmed={settled} />
      <View style={[styles.flex1, settled && { opacity: 0.6 }]}>
        <ChangeHead item={item} struck={settled} />
      </View>
      {onMap && <IconGlyph icon={MapPin} />}
      {canUndo && <IconButton icon={Undo2} label={t('assistant.change.undo')} onPress={onUndo} />}
      <View
        accessibilityRole="image"
        accessibilityLabel={t(undone ? 'assistant.change.undone' : receipt.labelKey)}
        style={styles.mark}
      >
        <Icon size={15} strokeWidth={2.4} color={receiptColor(theme, receipt.tone)} />
      </View>
    </View>
  );
}

function PendingRow({
  item,
  excluded,
  withChoice,
  groupedDay,
  disabled,
  onToggle,
  edits,
  onEdit,
}: {
  item: ChangeItem;
  excluded: boolean;
  withChoice: boolean;
  groupedDay: boolean;
  disabled: boolean;
  onToggle: () => void;
  edits: AssistantPlanEdits | undefined;
  onEdit: (patch: AssistantPlanEdits) => void;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const preview = item.preview;
  const visit = isVisitProposal(preview);
  const dayNote = isDayNoteProposal(preview);
  const editable = !!preview && (visit || dayNote);
  const note = preview && (visit || dayNote) ? proposalNote(preview, edits) : null;
  const rows = preview
    ? preview.rows.filter((row) => !(groupedDay && row.labelKey === 'day') && !(dayNote && row.labelKey === 'time'))
    : [];
  return (
    <View style={[styles.pendingRow, excluded && { opacity: 0.5 }]}>
      {withChoice ? (
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: !excluded, disabled }}
          accessibilityLabel={t('assistant.change.include')}
          onPress={onToggle}
          disabled={disabled}
          hitSlop={6}
          style={styles.choice}
        >
          <KindTile preview={preview} dimmed={excluded} />
          {!excluded && (
            <View
              style={[
                styles.choiceMark,
                { backgroundColor: theme.accent.DEFAULT, boxShadow: `0 0 0 2px ${theme.surface.card}` },
              ]}
            >
              <Check size={9} strokeWidth={3} color={theme.accent.text} />
            </View>
          )}
        </Pressable>
      ) : (
        <KindTile preview={preview} dimmed={excluded} />
      )}
      <View style={styles.flex1}>
        {preview ? (
          <>
            <T style={[styles.subject, { color: theme.content.DEFAULT }]}>
              {edits?.place?.name ?? edits?.noteTitle ?? preview.subject}
            </T>
            <View style={[styles.factsLine, styles.factsWrap]}>
              {!visit && (
                <T numberOfLines={1} style={[TYPE.faint(), { color: theme.content.faint, marginEnd: 2 }]}>
                  {verbLabel(preview)}
                </T>
              )}
              <ChangeFields rows={rows} visit={visit} edits={edits} />
            </View>
            {note ? (
              <T numberOfLines={1} style={[TYPE.caption(), { color: theme.content.muted, marginTop: 4 }]}>
                {note}
              </T>
            ) : null}
          </>
        ) : (
          <View style={[styles.skeleton, { backgroundColor: theme.surface.tertiary }]} />
        )}
      </View>
      {editable && preview && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.edit')}
            disabled={disabled || excluded}
            onPress={() => setEditing(true)}
            style={[styles.edit, (disabled || excluded) && { opacity: 0.5 }]}
          >
            <Pencil size={14} strokeWidth={2} color={theme.content.muted} />
          </Pressable>
          {editing && (
            <PlanEditSheet
              preview={preview}
              edits={edits}
              onClose={() => setEditing(false)}
              onSave={(patch) => {
                onEdit(patch);
                setEditing(false);
              }}
            />
          )}
        </>
      )}
    </View>
  );
}

export function ChangeRows({
  items,
  folded,
  groupedDay,
  excluded,
  disabled,
  undone,
  undoable,
  onToggle,
  onUndo,
  planEdits,
  onEdit,
}: {
  items: readonly ChangeItem[];
  folded: boolean;
  /** The card names the one day all its changes are on, so the rows leave it off. */
  groupedDay: boolean;
  excluded: ReadonlySet<string>;
  disabled: boolean;
  undone: Readonly<Record<string, true>>;
  undoable: readonly string[];
  onToggle: (toolCallId: string) => void;
  onUndo: (toolCallId: string) => void;
  planEdits: Readonly<Record<string, AssistantPlanEdits>>;
  onEdit: (toolCallId: string, patch: AssistantPlanEdits) => void;
}) {
  const pendingCount = items.filter((i) => i.state === 'pending').length;
  const rows = items.flatMap((item) => {
    const waiting = item.state === 'pending';
    if (waiting && folded) return [];
    return [
      waiting ? (
        <PendingRow
          key={item.toolCallId}
          item={item}
          excluded={excluded.has(item.toolCallId)}
          withChoice={pendingCount > 1}
          groupedDay={groupedDay}
          disabled={disabled}
          onToggle={() => onToggle(item.toolCallId)}
          edits={planEdits[item.toolCallId]}
          onEdit={(patch) => onEdit(item.toolCallId, patch)}
        />
      ) : (
        <Receipt
          key={item.toolCallId}
          item={item}
          undone={!!undone[item.toolCallId]}
          canUndo={undoable.includes(item.toolCallId)}
          onUndo={() => onUndo(item.toolCallId)}
        />
      ),
    ];
  });
  if (rows.length === 0) return null;
  return <View>{rows}</View>;
}

const styles = StyleSheet.create({
  tile: { width: 28, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  receipt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    marginHorizontal: -6,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  flex1: { flex: 1, minWidth: 0 },
  minW0: { minWidth: 0 },
  factsLine: { marginTop: 2, flexDirection: 'row', alignItems: 'center', columnGap: 10, rowGap: 4, minWidth: 0 },
  factsWrap: { marginTop: 4, flexWrap: 'wrap', columnGap: 6 },
  mark: { width: 20, height: 28, alignItems: 'center', justifyContent: 'center' },
  choice: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  choiceMark: {
    position: 'absolute',
    bottom: -2,
    end: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edit: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  skeleton: { height: 16, width: 160, borderRadius: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 20,
    borderRadius: 999,
    paddingHorizontal: 8,
    flexShrink: 0,
    maxWidth: '100%',
  },
  pillText: { ...badgeFont(10.5, 500, 'Geist'), fontVariant: ['tabular-nums'] },
  subject: { ...font(14, 24, 600), transform: [{ translateY: 1 / 3 }] },
});
