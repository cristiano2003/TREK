import type { AssistantMessage } from '@trek/shared';
import { followUpsFor } from '@trek/web/components/Assistant/assistantFollowUpRules';
import { liveStepText, toolStepKey } from '@trek/web/components/Assistant/assistantModel';
import { hasUndecided, type MessageBlock, messageBlocks, type ToolStep } from '@trek/web/components/Assistant/assistantParts';
import * as Clipboard from 'expo-clipboard';
import { Check, ChevronRight, Copy, CornerDownRight, Share2 } from 'lucide-react-native';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { canEditTrip, useTripStore } from '../trip/tripStore';
import { T } from '../ui/primitives';
import { ChangeCard } from './ChangeCard';
import { chatOf, useChatStore } from './chatStore';
import { Markdown } from './Markdown';
import { Remembered } from './Remembered';
import { Shimmer } from './Shimmer';
import { Sources } from './Sources';

const STORED_ID = /^msg-\d+$/;

function Question({ message }: { message: AssistantMessage }) {
  const theme = useTheme();
  const text = message.parts.map((p) => (p.type === 'text' ? p.text : '')).join('');
  if (!text) return null;
  return (
    <View style={styles.question}>
      <View style={[styles.bubble, { backgroundColor: theme.accent.subtle }]}>
        <T fit style={[TYPE.body(), { color: theme.content.DEFAULT }]}>
          {text}
        </T>
      </View>
    </View>
  );
}

function ToolSteps({ tripId, steps }: { tripId: number; steps: ToolStep[] }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const running = steps.filter((s) => s.running).pop();
  void tripId;
  if (running) {
    return <Shimmer style={TYPE.caption()} text={t(toolStepKey(running.toolName))} />;
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.stepsToggle}
      >
        <View style={open ? styles.rotated : null}>
          <ChevronRight size={13} strokeWidth={2} color={theme.content.muted} />
        </View>
        <T style={[TYPE.caption(), { color: theme.content.muted }]}>{t('assistant.step.collapsed', { count: steps.length })}</T>
      </Pressable>
      {open && (
        <View style={[styles.stepList, { borderStartColor: theme.edge.faint }]}>
          {steps.map((step) => {
            const { key, params } = liveStepText(step.toolName, step.query ?? null);
            return (
              <T key={step.toolCallId} style={[TYPE.caption(), { color: theme.content.muted }]}>
                {t(key, params)}
              </T>
            );
          })}
        </View>
      )}
    </View>
  );
}

function Block({ tripId, block }: { tripId: number; block: MessageBlock }) {
  if (block.kind === 'text') return <Markdown text={block.text} />;
  if (block.kind === 'steps') return <ToolSteps tripId={tripId} steps={block.steps} />;
  if (block.kind === 'change') return <ChangeCard tripId={tripId} items={block.items} />;
  if (block.kind === 'sources') return <Sources sources={block.sources} />;
  if (block.kind === 'remembered') return <Remembered note={block.note} />;
  return null;
}

function BarButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.barButton, pressed && { backgroundColor: theme.surface.hover }]}
    >
      {children}
    </Pressable>
  );
}

function ActionBar({ message, writing }: { message: AssistantMessage; writing: boolean }) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  const text = message.parts.map((p) => (p.type === 'text' ? p.text : '')).join('\n\n');
  const canShare = STORED_ID.test(message.id) && message.status === 'complete' && !writing && text.trim().length > 0;
  const color = theme.content.faint;
  return (
    <View style={styles.barRow}>
      <View style={styles.bar}>
        <BarButton
          label={t('common.copy')}
          onPress={() => {
            void Clipboard.setStringAsync(text).then(() => setCopied(true));
          }}
        >
          {copied ? <Check size={14} strokeWidth={2} color={color} /> : <Copy size={14} strokeWidth={2} color={color} />}
        </BarButton>
        {canShare && (
          // Sharing is not ported: the web's glyph, drawn but not offered.
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.barButton}>
            <Share2 size={14} strokeWidth={2} color={color} />
          </View>
        )}
      </View>
    </View>
  );
}

function FollowUps({ tripId, message }: { tripId: number; message: AssistantMessage }) {
  const theme = useTheme();
  const send = useChatStore((s) => s.send);
  const canEdit = useTripStore((s) => canEditTrip(s, tripId));
  const shown = useChatStore((s) => {
    const chat = chatOf(s, tripId);
    const last = chat.messages[chat.messages.length - 1];
    return !chat.isRunning && !chat.error && last?.id === message.id && !hasUndecided(chat.messages);
  });
  if (!shown) return null;
  const chips = followUpsFor(message, canEdit);
  if (chips.length === 0) return null;
  return (
    <View accessibilityLabel={t('assistant.followUp.title')} style={styles.followUps}>
      {chips.map((chip) => {
        const text = chip.text ?? t(chip.labelKey);
        return (
          <Pressable
            key={chip.id}
            accessibilityRole="button"
            onPress={() => void send(tripId, text)}
            style={[
              styles.chip,
              { backgroundColor: theme.surface.card, boxShadow: `0 0 0 1px ${theme.edge.faint}, ${theme.shadow.sm}` },
            ]}
          >
            <CornerDownRight size={12} strokeWidth={2} color={theme.content.faint} />
            <T fit numberOfLines={1} style={[TYPE.caption(500), styles.chipText, { color: theme.content.secondary }]}>
              {text}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function Answer({ tripId, message }: { tripId: number; message: AssistantMessage }) {
  const writing = useChatStore((s) => {
    const chat = chatOf(s, tripId);
    return chat.isRunning && chat.messages[chat.messages.length - 1]?.id === message.id;
  });
  const blocks = useMemo(() => messageBlocks(message, writing), [message, writing]);
  const end = blocks[blocks.length - 1];
  const last = end?.kind === 'sources' ? blocks[blocks.length - 2] : end;
  const hasText = blocks.some((b) => b.kind === 'text');
  return (
    <View style={styles.answer}>
      {blocks.map((block) => (
        <Block key={block.key} tripId={tripId} block={block} />
      ))}
      {writing && last?.kind !== 'text' && last?.kind !== 'steps' && (
        <Shimmer style={TYPE.caption()} text={t('assistant.step.working')} />
      )}
      {hasText && !writing && <ActionBar message={message} writing={writing} />}
      <FollowUps tripId={tripId} message={message} />
    </View>
  );
}

function MessageView({ tripId, message }: { tripId: number; message: AssistantMessage }) {
  return message.role === 'user' ? <Question message={message} /> : <Answer tripId={tripId} message={message} />;
}

export const Message = memo(MessageView);

const styles = StyleSheet.create({
  question: { alignItems: 'flex-end', paddingVertical: 6, gap: 6 },
  bubble: { maxWidth: '85%', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  answer: { paddingVertical: 8, gap: 10 },
  stepsToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginStart: -4, paddingHorizontal: 4, paddingVertical: 2, borderRadius: 6 },
  rotated: { transform: [{ rotate: '90deg' }] },
  stepList: { marginTop: 4, borderStartWidth: 1, paddingStart: 12, gap: 2 },
  barRow: { marginTop: -4, height: 24 },
  bar: { flexDirection: 'row', marginStart: -4 },
  barButton: { padding: 4, borderRadius: 6 },
  followUps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { flexShrink: 1 },
});
