import { type AssistantErrorActionKind, connectionErrorOf, errorView } from '@trek/web/components/Assistant/assistantModel';
import { providerLabel } from '@trek/web/components/Assistant/providerCatalog';
import { ArrowDown, CircleAlert } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { Mascot } from '../ui/Mascot';
import { T } from '../ui/primitives';
import { chatOf, useChatStore } from './chatStore';
import { Composer } from './Composer';
import { Message } from './Message';
import { PrivacyBanner } from './PrivacyBanner';
import { useAssistantContext } from './useSuggestions';
import { useThreadScroll } from './useThreadScroll';

const LOG_PADDING_TOP = 8;

function Welcome() {
  const theme = useTheme();
  const size = 72;
  return (
    <View style={styles.welcome}>
      <View style={styles.empty}>
        <View
          style={[
            styles.mascotTile,
            { width: size * 1.45, height: size * 1.3, backgroundColor: theme.mascotBg, borderColor: theme.edge.faint },
          ]}
        >
          <Mascot size={size} ink={theme.content.DEFAULT} cutout={theme.mascotBg} />
        </View>
        <T style={[TYPE.caption(), { color: theme.content.muted, textAlign: 'center' }]}>{t('assistant.empty.title')}</T>
      </View>
    </View>
  );
}

function Suggestions({ tripId, suggestions }: { tripId: number; suggestions: { id: string; prompt: string }[] }) {
  const theme = useTheme();
  const send = useChatStore((s) => s.send);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.suggestions}
      contentContainerStyle={styles.suggestionsRow}
    >
      {suggestions.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          onPress={() => void send(tripId, s.prompt)}
          style={[styles.suggestion, { backgroundColor: theme.surface.card, borderColor: theme.edge.faint }]}
        >
          <T fit numberOfLines={1} style={[TYPE.body(), { color: theme.content.DEFAULT }]}>
            {s.prompt}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** The actions this app can take; the web's others open its settings or a page this app has not. */
const RUNNABLE: ReadonlySet<AssistantErrorActionKind> = new Set(['retry', 'continueHere']);

function ErrorLine({ tripId }: { tripId: number }) {
  const theme = useTheme();
  const error = useChatStore((s) => chatOf(s, tripId).error);
  const status = useChatStore((s) => s.status);
  const retry = useChatStore((s) => s.retry);
  const continueHere = useChatStore((s) => s.continueHere);
  const code = error ?? connectionErrorOf(status);
  if (!code) return null;
  const effective = status?.effective;
  const provider = effective ? providerLabel(effective.kind, effective.host) : '';
  const view = errorView(code, { canConnectOwn: false, provider });
  const action = view.action && RUNNABLE.has(view.action.kind) ? view.action : null;
  const run = () => void (action?.kind === 'continueHere' ? continueHere(tripId) : retry(tripId));
  return (
    <View accessibilityRole="alert" style={[styles.error, { backgroundColor: theme.surface.secondary }]}>
      <CircleAlert size={14} strokeWidth={2} color={theme.warning.DEFAULT} />
      <T style={[TYPE.caption(), styles.flex1, { color: theme.content.secondary }]}>{t(view.messageKey, { provider })}</T>
      {action && (
        <Pressable accessibilityRole="button" onPress={run} style={styles.errorAction}>
          <T style={[TYPE.caption(500), { color: theme.accent.DEFAULT }]}>{t(action.labelKey)}</T>
        </Pressable>
      )}
    </View>
  );
}

export function Thread({ tripId, tripTitle }: { tripId: number; tripTitle: string }) {
  const theme = useTheme();
  const messages = useChatStore((s) => chatOf(s, tripId).messages);
  const isRunning = useChatStore((s) => chatOf(s, tripId).isRunning);
  const threadId = useChatStore((s) => chatOf(s, tripId).threadId);
  const { focusLabel, suggestions, clearFocus } = useAssistantContext(tripId);
  const empty = messages.length === 0;

  const { scroller, awayFromEnd, scrollToEnd, onMessageLayout, scrollViewProps } = useThreadScroll({
    threadId,
    lastMessage: messages[messages.length - 1],
    isRunning,
  });

  return (
    <View style={styles.flex1}>
      <ScrollView
        ref={scroller}
        style={styles.flex1}
        contentContainerStyle={[styles.viewport, empty && styles.grow]}
        keyboardShouldPersistTaps="handled"
        {...scrollViewProps}
        scrollEventThrottle={64}
      >
        {empty && (
          <>
            <Welcome />
            <T style={[TYPE.faint(), styles.hint, { color: theme.content.faint }]}>{t('assistant.mention.hint')}</T>
          </>
        )}
        <View accessibilityLabel={t('assistant.window.log')} style={styles.log}>
          {messages.map((m) => (
            <View key={m.id} onLayout={(e) => onMessageLayout(m.id, e.nativeEvent.layout.y + LOG_PADDING_TOP)}>
              <Message tripId={tripId} message={m} />
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.bottom}>
        {awayFromEnd && !empty && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assistant.thread.scrollDown')}
            onPress={scrollToEnd}
            style={[
              styles.down,
              { backgroundColor: theme.surface.card, borderColor: theme.edge.faint, boxShadow: theme.shadow.dropdown },
            ]}
          >
            <ArrowDown size={15} strokeWidth={2} color={theme.content.secondary} />
          </Pressable>
        )}
        {empty && <Suggestions tripId={tripId} suggestions={suggestions} />}
        <ErrorLine tripId={tripId} />
        <PrivacyBanner />
        <Composer
          tripId={tripId}
          tripTitle={tripTitle}
          focusLabel={focusLabel}
          onClearFocus={clearFocus}
          phrases={suggestions.map((s) => s.prompt)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1, minWidth: 0 },
  viewport: { paddingHorizontal: 16 },
  grow: { flexGrow: 1 },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 24 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 36 },
  mascotTile: { borderRadius: 28, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hint: { textAlign: 'center', paddingBottom: 4 },
  log: { paddingTop: LOG_PADDING_TOP },
  bottom: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 8, gap: 8 },
  suggestions: { marginHorizontal: -4, flexGrow: 0 },
  suggestionsRow: { gap: 8, paddingHorizontal: 4, paddingBottom: 2 },
  suggestion: { minHeight: 44, borderRadius: 999, borderWidth: 1, paddingHorizontal: 16, justifyContent: 'center' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  errorAction: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  down: {
    position: 'absolute',
    top: -40,
    alignSelf: 'center',
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
});
