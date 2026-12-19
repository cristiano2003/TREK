import { memo, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { TYPE } from '../theme/type';
import { type Theme, useTheme } from '../theme/theme';
import { T } from '../ui/primitives';

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: Block[][] }
  | { kind: 'pre'; text: string }
  | { kind: 'quote'; text: string };

const LIST_ITEM = /^( *)([-*+]|\d{1,9}[.)])( +|$)(.*)$/;
const BLOCK_START = /^ {0,3}(```|#{1,6}\s|[-*+]\s|\d{1,9}[.)]\s|>)/;
const indentOf = (line: string) => line.length - line.trimStart().length;

/** The marker's kind: a list goes on while its items keep it, as in CommonMark. */
const markerKind = (marker: string) => (/\d/.test(marker) ? `ol${marker.slice(-1)}` : `ul${marker}`);

/**
 * One list from `lines[at]` on: its items, each parsed as blocks of its own
 * from the lines indented under its marker, so a nested list sits in the item
 * it belongs to. Returns the list and the first line after it.
 */
function parseList(lines: readonly string[], at: number): { block: Block; next: number } {
  const first = LIST_ITEM.exec(lines[at] ?? '');
  const kind = markerKind(first?.[2] ?? '-');
  const ordered = kind.startsWith('ol');
  const items: Block[][] = [];
  let i = at;
  for (;;) {
    const m = LIST_ITEM.exec(lines[i] ?? '');
    if (!m || markerKind(m[2] ?? '') !== kind || (items.length > 0 && indentOf(lines[i] ?? '') > indentOf(lines[at] ?? ''))) break;
    const content = (m[1] ?? '').length + (m[2] ?? '').length + Math.max(1, (m[3] ?? '').length);
    const body = [m[4] ?? ''];
    i++;
    while (i < lines.length) {
      const line = lines[i] ?? '';
      if (!line.trim()) {
        let ahead = i + 1;
        while (ahead < lines.length && !(lines[ahead] ?? '').trim()) ahead++;
        if (ahead < lines.length && indentOf(lines[ahead] ?? '') >= content) {
          body.push('');
          i++;
          continue;
        }
        break;
      }
      if (indentOf(line) >= content) body.push(line.slice(content));
      else if (!BLOCK_START.test(line) && (body[body.length - 1] ?? '').trim()) body.push(line.trim());
      else break;
      i++;
    }
    items.push(parseBlocks(body.join('\n')));
    let sibling = i;
    while (sibling < lines.length && !(lines[sibling] ?? '').trim()) sibling++;
    const s = LIST_ITEM.exec(lines[sibling] ?? '');
    if (!s || markerKind(s[2] ?? '') !== kind || indentOf(lines[sibling] ?? '') >= content) break;
    i = sibling;
  }
  return { block: { kind: 'list', ordered, start: ordered ? Number.parseInt(first?.[2] ?? '1', 10) : 1, items }, next: i };
}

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
    if (LIST_ITEM.test(line) && (LIST_ITEM.exec(line)?.[4] ?? '').trim()) {
      const { block, next } = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? '')) body.push((lines[i++] ?? '').replace(/^>\s?/, ''));
      blocks.push({ kind: 'quote', text: body.join(' ') });
      continue;
    }
    const body: string[] = [];
    while (i < lines.length && (lines[i] ?? '').trim() && (body.length === 0 || !BLOCK_START.test(lines[i] ?? '')))
      body.push((lines[i++] ?? '').trim());
    blocks.push({ kind: 'p', text: body.join('\n') });
  }
  return blocks;
}

/**
 * Where a link may go, as the web's sanitizer decides it (react-markdown's
 * urlTransform and rehype-sanitize's default schema): only these protocols
 * stay a link. A link into TREK (`/trips/...`) stays in the web app, and this
 * app has no screen for it, so it reads as text here, as does anything else
 * without one of these protocols.
 */
const LINK_PROTOCOLS = /^(https?|ircs?|mailto|xmpp)$/i;

function linkHref(href: string): string | null {
  const colon = href.indexOf(':');
  if (colon <= 0) return null;
  return LINK_PROTOCOLS.test(href.slice(0, colon)) ? href : null;
}

function hostOf(href: string): string | null {
  const m = href.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^/?#@]*@)?([^/?#]+)/i);
  return m?.[1] ?? null;
}

function inline(text: string, theme: Theme, key = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|`([^`]+)`|\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\))/g;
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
      const label = m[7];
      const href = linkHref(m[8]);
      if (href === null) {
        out.push(...inline(label, theme, k));
      } else {
        const host = hostOf(href);
        out.push(
          <T
            key={k}
            accessibilityRole="link"
            onPress={() => void Linking.openURL(href)}
            style={{ color: theme.accent.DEFAULT, textDecorationLine: 'underline' }}
          >
            {label}
            {host && label !== host && label !== href ? <T style={{ color: theme.content.muted }}> ({host})</T> : null}
          </T>
        );
      }
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const GAP = 7;
const ITEM_GAP = 2.1;

function BlocksView({
  blocks,
  theme,
  path,
  spaced = false,
}: {
  blocks: readonly Block[];
  theme: Theme;
  path: string;
  /** A gap above the first block too: it follows an item's own line. */
  spaced?: boolean;
}) {
  const base = [TYPE.body(), { color: theme.content.DEFAULT }];
  return (
    <>
      {blocks.map((block, i) => {
        const key = `${path}${i}`;
        const gap = i === 0 && !spaced ? null : { marginTop: block.kind === 'h' ? 10.5 : GAP };
        if (block.kind === 'p' || block.kind === 'h')
          return (
            <T key={key} style={[base, block.kind === 'h' && TYPE.body(600), gap]}>
              {inline(block.text, theme, key)}
            </T>
          );
        if (block.kind === 'pre')
          return (
            <View key={key} style={[styles.pre, { backgroundColor: theme.surface.tertiary }, gap]}>
              <T style={[base, { fontFamily: 'Menlo', fontSize: 12.9 }]}>{block.text}</T>
            </View>
          );
        if (block.kind === 'quote')
          return (
            <View key={key} style={[styles.quote, { borderStartColor: theme.edge.DEFAULT }, gap]}>
              <T style={[base, { color: theme.content.secondary }]}>{inline(block.text, theme, key)}</T>
            </View>
          );
        return (
          <View key={key} style={[styles.list, gap]}>
            {block.items.map((item, j) => {
              const [lead, ...rest] = item;
              const text = lead?.kind === 'p' ? lead : null;
              // A nested list's bottom margin collapses into the next item's top, as in CSS.
              const after = block.items[j - 1]?.some((b) => b.kind !== 'p' && b.kind !== 'h') ? GAP : ITEM_GAP;
              return (
                <View key={j} style={j > 0 && { marginTop: after }}>
                  <View style={styles.item}>
                    <T style={[base, styles.marker]}>{block.ordered ? `${block.start + j}.` : '•'}</T>
                    {text && <T style={[base, styles.itemText]}>{inline(text.text, theme, `${key}-${j}`)}</T>}
                  </View>
                  <BlocksView blocks={text ? rest : item} theme={theme} path={`${key}-${j}-`} spaced={!!text} />
                </View>
              );
            })}
          </View>
        );
      })}
    </>
  );
}

function MarkdownView({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View>
      <BlocksView blocks={parseBlocks(text)} theme={theme} path="b" />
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
