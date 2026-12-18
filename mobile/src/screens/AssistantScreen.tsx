import { ChevronLeft, Ellipsis, History, type LucideIcon, Plus, Trash2 } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { chatOf, useChatStore } from '../assistant/chatStore';
import { Thread } from '../assistant/Thread';
import { LOCALE, t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { useTripStore } from '../trip/tripStore';
import { T } from '../ui/primitives';
import { StatusBarEdge } from '../ui/StatusBarEdge';

function RoundButton({
  label,
  onPress,
  disabled,
  expanded,
  children,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  expanded?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.round, { borderColor: theme.m.gbr, backgroundColor: theme.m.glass }, disabled && { opacity: 0.35 }]}
    >
      {children}
    </Pressable>
  );
}

function PanelRow({
  icon: Icon,
  label,
  onPress,
  current,
  danger,
  trailing,
}: {
  icon?: LucideIcon;
  label: string;
  onPress: () => void;
  current?: boolean;
  danger?: boolean;
  trailing?: ReactNode;
}) {
  const theme = useTheme();
  const color = danger ? theme.danger.DEFAULT : theme.m.ink;
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected: current }}
      onPress={onPress}
      style={({ pressed }) => [styles.panelRow, (pressed || current) && { backgroundColor: theme.m.ic }]}
    >
      {Icon && <Icon size={16} strokeWidth={2} color={danger ? color : theme.m.muted} />}
      <T numberOfLines={1} style={[TYPE.body(600), styles.flex1, { fontSize: 13.5, color }]}>
        {label}
      </T>
      {trailing}
    </Pressable>
  );
}

function Panel({ top, onClose, children }: { top: number; onClose: () => void; children: ReactNode }) {
  const theme = useTheme();
  return (
    <>
      <Pressable accessibilityRole="none" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        style={[
          styles.panel,
          {
            top,
            borderColor: theme.m.gbr,
            backgroundColor: theme.m.sheet,
            boxShadow: '0 24px 60px -20px rgba(0,0,0,.5)',
          },
        ]}
      >
        <ScrollView style={styles.panelScroll}>{children}</ScrollView>
      </View>
    </>
  );
}

function useKeyboardInset(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

export function AssistantScreen({ tripId, onClose }: { tripId: number; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  const trip = useTripStore((s) => (s.trip?.id === tripId ? s.trip : null));
  const threadId = useChatStore((s) => chatOf(s, tripId).threadId);
  const threads = useChatStore((s) => chatOf(s, tripId).threads) ?? [];
  const isRunning = useChatStore((s) => chatOf(s, tripId).isRunning);
  const title = threads.find((th) => th.id === threadId)?.title ?? null;
  const store = useChatStore.getState();
  const [panel, setPanel] = useState<'history' | 'menu' | null>(null);
  const tripTitle = trip?.title ?? '';
  const safeTop = Math.round(insets.top) + 12;

  const pick = (run: () => void) => {
    setPanel(null);
    run();
  };
  const confirmDelete = () =>
    Alert.alert(t('assistant.window.deleteThread'), t('assistant.window.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => threadId !== null && void store.deleteThread(tripId, threadId),
      },
    ]);

  return (
    <View style={[styles.flex1, { backgroundColor: theme.m.bg }]}>
      <View
        style={[
          styles.flex1,
          theme.m.screenBackgroundImage !== 'none' && { backgroundImage: theme.m.screenBackgroundImage },
          { paddingBottom: Math.max(Math.round(insets.bottom), keyboard) },
        ]}
      >
        <View style={[styles.header, { paddingTop: safeTop }]}>
          <RoundButton label={t('common.back')} onPress={onClose}>
            <ChevronLeft size={19} strokeWidth={2.2} color={theme.m.ink} />
          </RoundButton>
          <View style={styles.titles}>
            <T numberOfLines={1} style={[TYPE.body(600), { color: theme.m.ink }]}>
              {title ?? tripTitle}
            </T>
            {title && (
              <T numberOfLines={1} style={[TYPE.caption(), { color: theme.m.muted }]}>
                {tripTitle}
              </T>
            )}
          </View>
          <RoundButton
            label={t('assistant.history.open')}
            expanded={panel === 'history'}
            onPress={() => {
              void store.loadThreads(tripId);
              setPanel('history');
            }}
          >
            <History size={16} strokeWidth={2} color={theme.m.ink} />
          </RoundButton>
          <RoundButton
            label={t('assistant.history.new')}
            disabled={threadId === null && !isRunning}
            onPress={() => store.newThread(tripId)}
          >
            <Plus size={17} strokeWidth={2.2} color={theme.m.ink} />
          </RoundButton>
          <RoundButton label={t('assistant.window.menu')} expanded={panel === 'menu'} onPress={() => setPanel('menu')}>
            <Ellipsis size={17} strokeWidth={2.2} color={theme.m.ink} />
          </RoundButton>
        </View>

        <Thread tripId={tripId} tripTitle={tripTitle} />
        <StatusBarEdge dark={theme.dark} />

        {panel === 'history' && (
          <Panel top={safeTop + 48} onClose={() => setPanel(null)}>
            <PanelRow icon={Plus} label={t('assistant.history.new')} onPress={() => pick(() => store.newThread(tripId))} />
            {threads.length === 0 ? (
              <T style={[TYPE.caption(), styles.panelNote, { color: theme.m.muted }]}>{t('assistant.history.empty')}</T>
            ) : (
              threads.map((th) => (
                <PanelRow
                  key={th.id}
                  label={th.title}
                  current={th.id === threadId}
                  onPress={() => pick(() => void store.openThread(tripId, th.id))}
                  trailing={
                    <T style={[TYPE.caption(), { color: theme.m.muted }]}>
                      {new Date(th.lastMessageAt).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}
                    </T>
                  }
                />
              ))
            )}
          </Panel>
        )}
        {panel === 'menu' && (
          <Panel top={safeTop + 48} onClose={() => setPanel(null)}>
            {threadId !== null && !isRunning ? (
              <PanelRow icon={Trash2} danger label={t('assistant.window.deleteThread')} onPress={() => pick(confirmDelete)} />
            ) : (
              <T style={[TYPE.caption(), styles.panelNote, { color: theme.m.muted }]}>{t('assistant.history.empty')}</T>
            )}
          </Panel>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  round: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, minWidth: 0 },
  panel: { position: 'absolute', end: 16, width: 228, maxHeight: 520, borderRadius: 20, borderWidth: 1, padding: 6 },
  panelScroll: { flexGrow: 0 },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 11 },
  panelNote: { paddingHorizontal: 10, paddingVertical: 8 },
});
