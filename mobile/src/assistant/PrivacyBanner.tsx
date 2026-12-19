import { providerLabel } from '@trek/web/components/Assistant/providerCatalog';
import { ChevronDown, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { T } from '../ui/primitives';
import { useChatStore } from './chatStore';

/**
 * Who reads along, said once (AssistantPrivacyBanner on the web): on the
 * admin's connection the chat says it above the composer until the user has
 * read it. A user on their own provider agreed while connecting.
 */
export function PrivacyBanner() {
  const theme = useTheme();
  const effective = useChatStore((s) => s.status?.effective ?? null);
  const acked = useChatStore((s) => s.status?.privacyAcked ?? true);
  const ackPrivacy = useChatStore((s) => s.ackPrivacy);
  const [details, setDetails] = useState(false);

  if (!effective || effective.source !== 'instance' || acked) return null;
  const provider = providerLabel(effective.kind, effective.host);
  const confirm = async () => {
    try {
      await ackPrivacy();
    } catch {
      Alert.alert(t('assistant.error.generic'));
    }
  };
  const text = [TYPE.caption(), { color: theme.content.secondary }];

  return (
    <View style={[styles.banner, { backgroundColor: theme.surface.secondary, borderColor: theme.edge.faint }]}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <ShieldCheck size={14} strokeWidth={2} color={theme.content.muted} />
        </View>
        <T style={[text, styles.flex1]}>{t('assistant.privacy.banner', { provider })}</T>
      </View>
      {details && (
        <View style={styles.list}>
          {[t('assistant.privacy.shared'), t('assistant.privacy.notShared'), t('assistant.privacy.provider', { provider })].map((line) => (
            <View key={line} style={styles.item}>
              <T style={[text, styles.bullet]}>•</T>
              <T style={[text, styles.flex1]}>{line}</T>
            </View>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        {!details && (
          <Pressable accessibilityRole="button" onPress={() => setDetails(true)} style={[styles.action, styles.what]}>
            <T style={[TYPE.caption(), { color: theme.content.muted }]}>{t('assistant.privacy.what')}</T>
            <ChevronDown size={12} strokeWidth={2} color={theme.content.muted} />
          </Pressable>
        )}
        <Pressable accessibilityRole="button" onPress={() => void confirm()} style={styles.action}>
          <T style={[TYPE.caption(500), { color: theme.accent.DEFAULT }]}>{t('assistant.privacy.ok')}</T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  icon: { marginTop: 2, flexShrink: 0 },
  flex1: { flex: 1, minWidth: 0 },
  list: { marginTop: 8, paddingStart: 36, gap: 4 },
  item: { flexDirection: 'row' },
  bullet: { position: 'absolute', start: -12 },
  actions: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  action: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  what: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
