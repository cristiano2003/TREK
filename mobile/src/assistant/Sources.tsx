import type { AssistantSources } from '@trek/shared';
import { ChevronDown, Globe } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { TYPE } from '../theme/type';
import { useTheme } from '../theme/theme';
import { T } from '../ui/primitives';

const INITIAL_COUNT = 3;

/** A page's host without "www.", as the chip names it; the whole address where it does not read as one. */
function hostOf(url: string): string {
  const m = url.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^/?#@]*@)?([^/?#:]+)/i);
  return m?.[1] ? m[1].replace(/^www\./, '') : url;
}

/** The pages an answer drew on from the provider's web search (the web's AssistantSources). */
export function Sources({ sources }: { sources: AssistantSources['sources'] }) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? sources : sources.slice(0, INITIAL_COUNT);
  return (
    <View accessibilityLabel={t('assistant.sources.title')} style={styles.nav}>
      <T style={[TYPE.faint(700), styles.title, { color: theme.content.faint }]}>{t('assistant.sources.title')}</T>
      <View style={styles.list}>
        {visible.map(({ url, title }) => {
          const host = hostOf(url);
          const label = title && title !== url ? title : host;
          return (
            <Pressable
              key={url}
              accessibilityRole="link"
              accessibilityLabel={label}
              onPress={() => void Linking.openURL(url)}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: theme.edge.faint, backgroundColor: pressed ? theme.surface.hover : theme.surface.secondary },
              ]}
            >
              <Globe size={11} strokeWidth={2.2} color={theme.content.faint} />
              <T numberOfLines={1} style={[TYPE.caption(600), styles.label, { color: theme.content.DEFAULT }]}>
                {label}
              </T>
              {label !== host && (
                <T numberOfLines={1} style={[TYPE.caption(), styles.host, { color: theme.content.muted }]}>
                  {host}
                </T>
              )}
            </Pressable>
          );
        })}
      </View>
      {sources.length > INITIAL_COUNT && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.more, pressed && { backgroundColor: theme.surface.hover }]}
        >
          <T style={[TYPE.caption(500), { color: theme.content.muted }]}>
            {t(expanded ? 'common.showLess' : 'assistant.sources.more')}
          </T>
          <View style={expanded ? styles.flipped : null}>
            <ChevronDown size={13} strokeWidth={2} color={theme.content.muted} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { gap: 6 },
  title: { textTransform: 'uppercase', letterSpacing: 12 * 0.08 },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 288,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  label: { flexShrink: 1, minWidth: 0 },
  host: { flexShrink: 0, maxWidth: '35%' },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    minHeight: 28,
    borderRadius: 6,
    paddingHorizontal: 6,
  },
  flipped: { transform: [{ rotate: '180deg' }] },
});
