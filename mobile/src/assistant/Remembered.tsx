import { BookmarkCheck, Pencil } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { T } from '../ui/primitives';

/** What the model noted for the trip (the web's AssistantRemembered). */
export function Remembered({ note }: { note: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: theme.surface.secondary }]}>
      <BookmarkCheck size={13} strokeWidth={2.2} color={theme.success.DEFAULT} />
      <T style={[TYPE.caption(), styles.text]}>
        <T style={[TYPE.caption(600), { color: theme.content.secondary }]}>{t('assistant.memory.kept')}</T>{' '}
        <T style={{ color: theme.content.muted }}>{note}</T>
      </T>
      {/* Editing the trip's notes is not ported: the web's glyph, drawn but not offered. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.edit}>
        <Pencil size={12} strokeWidth={2} color={theme.content.faint} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  text: { flex: 1, minWidth: 0 },
  edit: { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
