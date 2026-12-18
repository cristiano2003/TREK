import { memo, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { TYPE } from '../theme/type';
import { type Theme, useTheme } from '../theme/theme';
import { T } from '../ui/primitives';

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'pre'; text: string }
  | { kind: 'quote'; text: string };

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^```/.test(line)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i] ?? '')) body.push(lines[i++] ?? '');
      i++;
      blocks.push({ kind: 'pre', text: body.join('\n') });
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    if (heading) {
      blocks.push({ kind: 'h', text: heading[1] ?? '' });
      i++;
      continue;
    }
    const bullet = /^\s*[-*+]\s+/;
    const numbered = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || numbered.test(line)) {
      const marker = bullet.test(line) ? bullet : numbered;
      const items: string[] = [];
      while (i < lines.length && marker.test(lines[i] ?? '')) items.push((lines[i++] ?? '').replace(marker, ''));
      blocks.push({ kind: marker === bullet ? 'ul' : 'ol', items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? '')) body.push((lines[i++] ?? '').replace(/^>\s?/, ''));
      blocks.push({ kind: 'quote', text: body.join(' ') });
      continue;
    }
    const body: string[] = [];
    while (i < lines.length && (lines[i] ?? '').trim() && !/^(```|#{1,6}\s|\s*[-*+]\s|\s*\d+[.)]\s|>)/.test(lines[i] ?? ''))
      body.push(lines[i++] ?? '');
    blocks.push({ kind: 'p', text: body.join('\n') });
  }
  return blocks;
}

function hostOf(href: string): string | null {
  const m = href.match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i);
  return m?.[1] ?? null;
}

function inline(text: string, theme: Theme, key = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[2] ?? m[3]) {
      out.push(
        <T key={k} style={TYPE.body(600)}>
          {inline((m[2] ?? m[3]) as string, theme, k)}
        </T>
      );
    } else if (m[4] ?? m[5]) {
      out.push(
        <T key={k} style={{ fontStyle: 'italic' }}>
          {inline((m[4] ?? m[5]) as string, theme, k)}
        </T>
      );
    } else if (m[6]) {
      out.push(
        <T key={k} style={{ backgroundColor: theme.surface.tertiary, fontSize: 14 * 0.92 }}>
          {m[6]}
        </T>
      );
    } else if (m[7] && m[8]) {
      const href = m[8];
      const host = href.startsWith('/') ? null : hostOf(href);
      const label = m[7];
      out.push(
        <T
          key={k}
          onPress={() => void Linking.openURL(href)}
          style={{ color: theme.accent.DEFAULT, textDecorationLine: 'underline' }}
        >
          {label}
          {host && label !== host && label !== href ? <T style={{ color: theme.content.muted }}> ({host})</T> : null}
        </T>
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MarkdownView({ text }: { text: string }) {
  const theme = useTheme();
  const blocks = parseBlocks(text);
  const base = [TYPE.body(), { color: theme.content.DEFAULT }];
  return (
    <View>
      {blocks.map((block, i) => {
        const gap = i === 0 ? null : { marginTop: block.kind === 'h' ? 10.5 : 7 };
        if (block.kind === 'p' || block.kind === 'h')
          return (
            <T key={i} style={[base, block.kind === 'h' && TYPE.body(600), gap]}>
              {inline(block.text, theme, `b${i}`)}
            </T>
          );
        if (block.kind === 'pre')
          return (
            <View key={i} style={[styles.pre, { backgroundColor: theme.surface.tertiary }, gap]}>
              <T style={[base, { fontFamily: 'Menlo', fontSize: 12.9 }]}>{block.text}</T>
            </View>
          );
        if (block.kind === 'quote')
          return (
            <View key={i} style={[styles.quote, { borderStartColor: theme.edge.DEFAULT }, gap]}>
              <T style={[base, { color: theme.content.secondary }]}>{inline(block.text, theme, `q${i}`)}</T>
            </View>
          );
        return (
          <View key={i} style={[styles.list, gap]}>
            {block.items.map((item, j) => (
              <View key={j} style={[styles.item, j > 0 && { marginTop: 2.1 }]}>
                <T style={[base, styles.marker]}>{block.kind === 'ul' ? '•' : `${j + 1}.`}</T>
                <T style={[base, styles.itemText]}>{inline(item, theme, `l${i}-${j}`)}</T>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

export const Markdown = memo(MarkdownView);

const styles = StyleSheet.create({
  pre: { borderRadius: 8, paddingHorizontal: 10.5, paddingVertical: 8.4 },
  quote: { borderStartWidth: 2, paddingStart: 10.5 },
  list: { paddingStart: 17.5 },
  item: { flexDirection: 'row' },
  marker: { position: 'absolute', start: -17.5, width: 17.5 },
  itemText: { flex: 1 },
});
