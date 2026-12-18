import { hasUndecided } from '@trek/web/components/Assistant/assistantParts';
import { ArrowUp, CalendarDays, Paperclip, Square, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { T } from '../ui/primitives';
import { useReducedMotion } from '../ui/reducedMotion';
import { chatOf, useChatStore } from './chatStore';

const TYPE_MS = 45;
const ERASE_MS = 22;
const HOLD_MS = 2200;
const GAP_MS = 400;

function useTypewriterPlaceholder(phrases: readonly string[], fallback: string, active: boolean): string {
  const reduced = useReducedMotion();
  const [text, setText] = useState('');
  const key = phrases.join('\n');
  const still = !active || phrases.length === 0 || reduced;
  useEffect(() => {
    if (still) return;
    const list = key.split('\n');
    let phrase = 0;
    let length = 0;
    let erasing = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const current = list[phrase] ?? '';
      if (!erasing) {
        length += 1;
        setText(current.slice(0, length));
        if (length >= current.length) {
          erasing = true;
          timer = setTimeout(step, HOLD_MS);
          return;
        }
        timer = setTimeout(step, TYPE_MS);
        return;
      }
      length -= 1;
      setText(current.slice(0, Math.max(0, length)));
      if (length <= 0) {
        erasing = false;
        phrase = (phrase + 1) % list.length;
        timer = setTimeout(step, GAP_MS);
        return;
      }
      timer = setTimeout(step, ERASE_MS);
    };
    timer = setTimeout(step, GAP_MS);
    return () => clearTimeout(timer);
  }, [key, still]);
  return still ? fallback : text || '\u200b';
}

export function Composer({
  tripId,
  tripTitle,
  focusLabel,
  onClearFocus,
  phrases,
}: {
  tripId: number;
  tripTitle: string;
  focusLabel: string | null;
  onClearFocus: () => void;
  phrases: readonly string[];
}) {
  const theme = useTheme();
  const draft = useChatStore((s) => chatOf(s, tripId).draft);
  const isRunning = useChatStore((s) => chatOf(s, tripId).isRunning);
  const blocked = useChatStore((s) => hasUndecided(chatOf(s, tripId).messages));
  const setDraft = useChatStore((s) => s.setDraft);
  const send = useChatStore((s) => s.send);
  const cancel = useChatStore((s) => s.cancel);
  const fallback = t('assistant.composer.placeholder', { trip: tripTitle });
  const placeholder = useTypewriterPlaceholder(phrases, fallback, draft.length === 0);
  const canSend = draft.trim().length > 0 && !blocked;
  const submit = () => {
    if (canSend) void send(tripId, draft);
  };

  return (
    <View style={[styles.shell, { backgroundColor: theme.surface.card, borderColor: theme.edge.faint, boxShadow: theme.shadow.card }]}>
      {focusLabel && (
        <View style={styles.chips}>
          <View style={[styles.chip, { backgroundColor: theme.surface.secondary }]}>
            <CalendarDays size={12} strokeWidth={2} color={theme.content.secondary} />
            <T fit numberOfLines={1} style={[TYPE.caption(), styles.chipText, { color: theme.content.secondary }]}>
              {focusLabel}
            </T>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('assistant.context.remove')}
              onPress={onClearFocus}
              hitSlop={8}
              style={styles.chipX}
            >
              <X size={12} strokeWidth={2} color={theme.content.faint} />
            </Pressable>
          </View>
        </View>
      )}
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('assistant.attach.button')} style={styles.action}>
          <Paperclip size={17} strokeWidth={2} color={theme.content.muted} />
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={(text) => setDraft(tripId, text)}
          placeholder={placeholder}
          placeholderTextColor={theme.content.faint}
          accessibilityLabel={fallback}
          multiline
          submitBehavior="submit"
          returnKeyType="send"
          onSubmitEditing={submit}
          allowFontScaling={false}
          scrollEnabled
          style={[TYPE.bodyInput(), styles.input, { color: theme.content.DEFAULT }]}
        />
        {isRunning ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assistant.composer.stop')}
            onPress={() => cancel(tripId)}
            style={[styles.action, { backgroundColor: theme.accent.DEFAULT }]}
          >
            <Square size={12} fill={theme.accent.text} color={theme.accent.text} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assistant.composer.send')}
            accessibilityHint={blocked ? t('assistant.composer.decideFirst') : undefined}
            accessibilityState={{ disabled: !canSend }}
            disabled={!canSend}
            onPress={submit}
            style={[
              styles.action,
              { backgroundColor: theme.accent.DEFAULT },
              canSend ? { boxShadow: theme.shadow.card } : { opacity: 0.3 },
            ]}
          >
            <ArrowUp size={17} strokeWidth={2.4} color={theme.accent.text} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { borderRadius: 16, borderWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: 8, paddingTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    borderRadius: 999,
    paddingVertical: 2,
    paddingStart: 8,
    paddingEnd: 4,
  },
  chipText: { flexShrink: 1 },
  chipX: { padding: 2, borderRadius: 999 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 },
  action: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  input: {
    flex: 1,
    minHeight: 36,
    maxHeight: 192,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
});
