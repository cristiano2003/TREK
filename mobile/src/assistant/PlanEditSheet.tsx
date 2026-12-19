import type { AssistantChangePreview, AssistantPlanEdits } from '@trek/shared';
import { isVisitProposal, planField, proposalNote } from '@trek/web/components/Assistant/assistantPlanFieldsModel';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { T } from '../ui/primitives';

export function PlanEditSheet({
  preview,
  edits,
  onSave,
  onClose,
}: {
  preview: AssistantChangePreview;
  edits: AssistantPlanEdits | undefined;
  onSave: (patch: AssistantPlanEdits) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const visit = isVisitProposal(preview);
  const [title, setTitle] = useState(
    visit ? (edits?.place?.name ?? preview.subject) : (edits?.noteTitle ?? planField(preview, 'title') ?? preview.subject)
  );
  // What the assistant proposed; an edit is kept only where the form differs from it, a cleared time as null.
  const proposedStart = planField(preview, 'time') ?? '';
  const proposedEnd = planField(preview, 'endTime') ?? '';
  const [start, setStart] = useState(edits?.startTime === undefined ? proposedStart : (edits.startTime ?? ''));
  const [end, setEnd] = useState(edits?.endTime === undefined ? proposedEnd : (edits.endTime ?? ''));
  const [note, setNote] = useState(proposalNote(preview, edits) ?? '');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const valid = title.trim() !== '' && (!visit || ((start === '' || time.test(start)) && (end === '' || time.test(end))));

  const save = () => {
    const patch: AssistantPlanEdits = visit
      ? {
          ...(title !== preview.subject ? { place: { name: title.trim() } } : {}),
          ...(start !== proposedStart ? { startTime: start || null } : {}),
          ...(end !== proposedEnd ? { endTime: end || null } : {}),
          notes: note || null,
        }
      : { noteTitle: title.trim(), noteBody: note || null };
    onSave(patch);
  };

  const field = (label: string, value: string, set: (v: string) => void, opts: { multiline?: boolean; placeholder?: string } = {}) => (
    <View style={styles.field}>
      <T style={[TYPE.caption(500), { color: theme.content.muted }]}>{label}</T>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={opts.placeholder}
        placeholderTextColor={theme.content.faint}
        multiline={opts.multiline}
        allowFontScaling={false}
        style={[
          TYPE.body(),
          styles.input,
          opts.multiline && styles.multiline,
          { color: theme.content.DEFAULT, backgroundColor: theme.surface.secondary, borderColor: theme.edge.faint },
        ]}
      />
    </View>
  );

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: theme.m.dim }]} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: theme.surface.card, borderColor: theme.edge.faint }]}>
        <T style={[TYPE.body(600), { color: theme.content.DEFAULT }]}>{t('common.edit')}</T>
        {field(t(visit ? 'assistant.change.label.name' : 'assistant.change.label.title'), title, setTitle)}
        {visit && (
          <View style={styles.row}>
            <View style={styles.flex1}>{field(t('assistant.change.label.time'), start, setStart, { placeholder: '09:00' })}</View>
            <View style={styles.flex1}>{field(t('assistant.change.label.endTime'), end, setEnd, { placeholder: '10:00' })}</View>
          </View>
        )}
        {field(t(visit ? 'assistant.change.label.notes' : 'assistant.change.label.content'), note, setNote, { multiline: true })}
        <View style={styles.foot}>
          <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, { backgroundColor: theme.surface.card, boxShadow: `0 0 0 1px ${theme.edge.faint}` }]}>
            <T style={[TYPE.body(500), { color: theme.content.DEFAULT }]}>{t('common.cancel')}</T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !valid }}
            disabled={!valid}
            onPress={save}
            style={[styles.button, { backgroundColor: theme.accent.DEFAULT }, !valid && { opacity: 0.5 }]}
          >
            <T style={[TYPE.body(500), { color: theme.accent.text }]}>{t('common.save')}</T>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: StyleSheet.absoluteFill,
  sheet: { position: 'absolute', left: 16, right: 16, top: 140, borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  field: { gap: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1 },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  button: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
});
