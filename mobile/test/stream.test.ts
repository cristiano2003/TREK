/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { AssistantMessage, UiStreamChunk } from '@trek/shared';
import { parseUiMessageStream } from '@trek/web/api/uiMessageStream';
import { followUpsFor } from '@trek/web/components/Assistant/assistantFollowUpRules';
import { hasUndecided, messageBlocks } from '@trek/web/components/Assistant/assistantParts';
import { applyChunk, markDecisions, pendingToolCallIds } from '@trek/web/store/assistantMessages';
import { describe, expect, it } from 'vitest';

const fixture = (...p: string[]) => fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ...p), 'utf8');
const SHARED = fixture('../../shared/src/assistant/__fixtures__/ui-stream.v1.txt');
const PLAN = fixture('fixtures/plan-turn.sse.txt');
const DECISIONS = fixture('fixtures/plan-decisions.sse.txt');

function bodyOf(text: string, sizes: number[]): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let at = 0;
  let n = 0;
  return new ReadableStream({
    pull(controller) {
      if (at >= bytes.length) return controller.close();
      const size = sizes[n++ % sizes.length] as number;
      controller.enqueue(bytes.slice(at, at + size));
      at += size;
    },
  });
}

async function chunksOf(text: string, sizes = [1 << 20]): Promise<UiStreamChunk[]> {
  const out: UiStreamChunk[] = [];
  for await (const chunk of parseUiMessageStream(bodyOf(text, sizes))) out.push(chunk);
  return out;
}

const fold = (messages: AssistantMessage[], chunks: UiStreamChunk[]) => chunks.reduce((acc, chunk) => applyChunk(acc, chunk), messages);

describe('reading a turn', () => {
  it('reads the same chunks however the bytes are split, CRLF line ends included', async () => {
    const whole = await chunksOf(SHARED);
    expect(whole.length).toBeGreaterThan(10);
    expect(await chunksOf(SHARED, [1, 7, 3, 64])).toEqual(whole);
    expect(await chunksOf(SHARED.replace(/\n/g, '\r\n'), [5, 2])).toEqual(whole);
  });

  it('fails a stream that ends without [DONE] instead of waiting for an answer', async () => {
    const cut = SHARED.slice(0, SHARED.indexOf('data: [DONE]'));
    await expect(chunksOf(cut)).rejects.toThrow('broke off');
  });

  it('folds the contract fixture into an answer with its text and its held change', async () => {
    const messages = fold([], await chunksOf(SHARED, [13]));
    const answer = messages[messages.length - 1] as AssistantMessage;
    const blocks = messageBlocks(answer, false);
    const text = blocks.find((b) => b.kind === 'text');
    expect(text?.kind === 'text' && text.text).toContain('Friday has room in the afternoon.');
    const change = blocks.find((b) => b.kind === 'change');
    expect(change?.kind === 'change' && change.items.map((i) => [i.state, i.preview?.subject])).toContainEqual([
      'pending',
      'Kinkaku-ji',
    ]);
  });
});

describe("the fake model's plan scenario", () => {
  it('holds six timed stops over three days for a decision, under the opening line', async () => {
    const question: AssistantMessage = {
      id: 'local-1',
      role: 'user',
      parts: [{ type: 'text', text: 'Plan the first days for me' }],
      status: 'complete',
      createdAt: '2026-12-18T00:00:00.000Z',
    };
    const chunks = await chunksOf(PLAN, [17, 256]);
    expect(chunks.find((c) => c.type === 'data-trek-thread')).toMatchObject({ data: { title: 'Plan the first days for me' } });
    const messages = fold([question], chunks);
    expect(messages).toHaveLength(2);
    const blocks = messageBlocks(messages[1] as AssistantMessage, false);
    expect(blocks.map((b) => b.kind)).toEqual(['text', 'change']);
    const change = blocks[1];
    if (change?.kind !== 'change') throw new Error('no change block');
    expect(change.items.map((i) => i.preview?.subject)).toEqual([
      'Fushimi Inari Taisha',
      'Nishiki Market',
      'Gion evening walk',
      'Arashiyama Bamboo Grove',
      'Kinkaku-ji',
      'Kiyomizu-dera',
    ]);
    expect(change.items.every((i) => i.state === 'pending')).toBe(true);
    expect(new Set(change.items.map((i) => i.preview?.effect?.dayId)).size).toBe(3);
    expect(hasUndecided(messages)).toBe(true);
    expect(pendingToolCallIds(messages)).toHaveLength(6);
  });

  it('applies all six on Apply, closes with the summary, and offers the next questions', async () => {
    const held = fold([], await chunksOf(PLAN));
    const decisions = pendingToolCallIds(held).map((toolCallId) => ({ toolCallId, approved: true }));
    const marked = markDecisions(held, decisions);
    const after = fold(marked, await chunksOf(DECISIONS, [9, 31]));
    const answer = after[after.length - 1] as AssistantMessage;
    const blocks = messageBlocks(answer, false);
    expect(blocks.map((b) => b.kind)).toEqual(['text', 'change', 'text']);
    const change = blocks[1];
    if (change?.kind !== 'change') throw new Error('no change block');
    expect(change.items.map((i) => i.state)).toEqual(Array(6).fill('applied'));
    expect(change.items.every((i) => i.applied?.undoUntil)).toBe(true);
    const summary = blocks[2];
    expect(summary?.kind === 'text' && summary.text).toMatch(/^Your first three days are set\. \*\*Day 1\*\*/);
    expect(hasUndecided(after)).toBe(false);
    expect(followUpsFor(answer, true).length).toBeGreaterThan(0);
  });

  it('turns the held changes back to discarded when the user discards them', async () => {
    const held = fold([], await chunksOf(PLAN));
    const decisions = pendingToolCallIds(held).map((toolCallId) => ({ toolCallId, approved: false }));
    const blocks = messageBlocks(markDecisions(held, decisions)[0] as AssistantMessage, false);
    const change = blocks.find((b) => b.kind === 'change');
    expect(change?.kind === 'change' && change.items.every((i) => i.state !== 'pending')).toBe(true);
  });
});
