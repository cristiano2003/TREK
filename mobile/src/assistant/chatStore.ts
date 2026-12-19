import {
  ASSISTANT_ERROR_CODES,
  type AiStatusResponse,
  type AssistantDecision,
  type AssistantErrorCode,
  type AssistantFocus,
  type AssistantMessage,
  type AssistantMessagePart,
  type AssistantPlanEdits,
  type AssistantThreadSummary,
  type UiStreamChunk,
} from '@trek/shared';
import { applyChunk, closeUndo, markDecisions } from '@trek/web/store/assistantMessages';
import { create, type StoreApi } from 'zustand';

import { AssistantRequestError, assistantApi } from '../api/assistant';
import { HttpError } from '../api/http';
import { requestLocale } from '../i18n';
import { useTripStore } from '../trip/tripStore';

export interface Chat {
  threadId: number | null;
  threads: AssistantThreadSummary[] | null;
  messages: AssistantMessage[];
  isRunning: boolean;
  loading: boolean;
  error: AssistantErrorCode | null;
  focus: AssistantFocus | null;
  draft: string;
  unsent: string | null;
  abort: AbortController | null;
  undone: Readonly<Record<string, true>>;
  planEdits: Readonly<Record<string, AssistantPlanEdits>>;
  changeChoices: Readonly<Record<string, boolean>>;
}

export type UndoOutcome = 'undone' | 'stale' | 'failed';
export interface UndoBlockResult {
  done: number;
  stale: number;
  failed: number;
}

interface ChatState {
  byTrip: Record<number, Chat>;
  /** The account's AI status (GET /ai/status): who answers, and whether the user read the privacy note. */
  status: AiStatusResponse | null;
  loadStatus: () => Promise<void>;
  /** The user read the privacy note for the provider that answers now. */
  ackPrivacy: () => Promise<void>;
  setFocus: (tripId: number, focus: AssistantFocus | null) => void;
  setDraft: (tripId: number, draft: string) => void;
  resume: (tripId: number) => Promise<void>;
  loadThreads: (tripId: number) => Promise<void>;
  openThread: (tripId: number, threadId: number) => Promise<void>;
  newThread: (tripId: number) => void;
  deleteThread: (tripId: number, threadId: number) => Promise<void>;
  send: (tripId: number, text: string) => Promise<void>;
  decide: (tripId: number, decisions: AssistantDecision[]) => Promise<void>;
  savePlanEdit: (tripId: number, toolCallId: string, edits: AssistantPlanEdits) => void;
  choosePlanChanges: (tripId: number, toolCallIds: readonly string[], include: boolean) => void;
  undo: (tripId: number, toolCallId: string) => Promise<UndoOutcome>;
  undoBlock: (tripId: number, toolCallIds: readonly string[]) => Promise<UndoBlockResult>;
  cancel: (tripId: number) => void;
  retry: (tripId: number) => Promise<void>;
  /** Stops the turn running in another window, then sends here. */
  continueHere: (tripId: number) => Promise<void>;
  dismissError: (tripId: number) => void;
}

const EMPTY_CHAT: Chat = {
  threadId: null,
  threads: null,
  messages: [],
  isRunning: false,
  loading: false,
  error: null,
  focus: null,
  draft: '',
  unsent: null,
  abort: null,
  undone: {},
  planEdits: {},
  changeChoices: {},
};

export function chatOf(state: Pick<ChatState, 'byTrip'>, tripId: number): Chat {
  return state.byTrip[tripId] ?? EMPTY_CHAT;
}

type Ctx = { set: StoreApi<ChatState>['setState']; get: StoreApi<ChatState>['getState'] };

const chat = (ctx: Ctx, tripId: number) => chatOf(ctx.get(), tripId);

function patch(ctx: Ctx, tripId: number, next: Partial<Chat>) {
  ctx.set((s) => ({ byTrip: { ...s.byTrip, [tripId]: { ...chatOf(s, tripId), ...next } } }));
}

const KNOWN: ReadonlySet<string> = new Set(ASSISTANT_ERROR_CODES);

export function errorCodeOf(err: unknown): AssistantErrorCode {
  if (err instanceof AssistantRequestError) return err.code;
  if (err instanceof HttpError) {
    if (err.code && KNOWN.has(err.code)) return err.code as AssistantErrorCode;
    if (err.status === 429) return 'too_many_requests';
    if (err.status === 409) return 'busy';
  }
  return 'generic';
}

function clientContext() {
  return { locale: requestLocale(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' };
}

const randomId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function frameBatcher(fn: () => void) {
  let handle: number | null = null;
  return {
    schedule() {
      if (handle === null)
        handle = requestAnimationFrame(() => {
          handle = null;
          fn();
        });
    },
    cancel() {
      if (handle !== null) cancelAnimationFrame(handle);
      handle = null;
    },
  };
}

function onChunk(ctx: Ctx, tripId: number, chunk: UiStreamChunk) {
  if (chunk.type === 'data-trek-thread') {
    const { threadId, title } = chunk.data;
    const threads = chat(ctx, tripId).threads;
    const summary: AssistantThreadSummary = { id: threadId, title, lastMessageAt: new Date().toISOString() };
    patch(ctx, tripId, { threadId, threads: threads ? [summary, ...threads.filter((t) => t.id !== threadId)] : null });
  }
}

interface Turn {
  messages: AssistantMessage[];
  before: AssistantMessage[];
  unsent: string | null;
  open: (signal: AbortSignal) => Promise<AsyncGenerator<UiStreamChunk>>;
}

async function runTurn(ctx: Ctx, tripId: number, turn: Turn): Promise<void> {
  const abort = new AbortController();
  patch(ctx, tripId, { messages: turn.messages, isRunning: true, error: null, unsent: null, abort });
  const live = () => chat(ctx, tripId).abort === abort;
  let current = turn.messages;
  let error: AssistantErrorCode | null = null;
  let applied = false;
  const commit = frameBatcher(() => {
    if (live()) patch(ctx, tripId, { messages: current });
  });
  try {
    let stream: AsyncGenerator<UiStreamChunk>;
    try {
      stream = await turn.open(abort.signal);
    } catch (err) {
      current = turn.unsent === null ? turn.before : turn.messages;
      if (!abort.signal.aborted) {
        error = errorCodeOf(err);
        if (live()) patch(ctx, tripId, { unsent: turn.unsent });
      }
      return;
    }
    for await (const chunk of stream) {
      current = applyChunk(current, chunk);
      if (chunk.type === 'error') error = chunk.errorText;
      if (chunk.type === 'data-trek-applied') applied = true;
      if (live()) onChunk(ctx, tripId, chunk);
      commit.schedule();
    }
  } catch (err) {
    current = applyChunk(current, { type: 'abort' });
    if (!abort.signal.aborted) error = errorCodeOf(err);
  } finally {
    commit.cancel();
    if (live()) patch(ctx, tripId, { messages: current, isRunning: false, error, abort: null });
    if (applied && useTripStore.getState().trip?.id === tripId) void useTripStore.getState().refresh();
  }
}

async function sendMessage(ctx: Ctx, tripId: number, text: string): Promise<void> {
  const c = chat(ctx, tripId);
  const trimmed = text.trim();
  if (c.isRunning || !trimmed) return;
  const parts: AssistantMessagePart[] = [{ type: 'text', text: trimmed }];
  const question: AssistantMessage = {
    id: `local-${randomId()}`,
    role: 'user',
    parts,
    status: 'complete',
    createdAt: new Date().toISOString(),
  };
  const body = {
    ...clientContext(),
    threadId: c.threadId,
    text: trimmed,
    ...(c.focus ? { focus: c.focus } : {}),
  };
  patch(ctx, tripId, { draft: '' });
  await runTurn(ctx, tripId, {
    messages: [...c.messages, question],
    before: c.messages,
    unsent: trimmed,
    open: (signal) => assistantApi.chat(tripId, body, signal),
  });
}

async function undoOne(ctx: Ctx, tripId: number, toolCallId: string): Promise<UndoOutcome> {
  let outcome: UndoOutcome;
  try {
    await assistantApi.undo(tripId, toolCallId);
    outcome = 'undone';
  } catch (err) {
    const status = err instanceof HttpError ? err.status : undefined;
    outcome = status === 409 || status === 410 ? 'stale' : 'failed';
  }
  if (outcome === 'failed') return outcome;
  const c = chat(ctx, tripId);
  patch(ctx, tripId, {
    messages: closeUndo(c.messages, toolCallId),
    ...(outcome === 'undone' ? { undone: { ...c.undone, [toolCallId]: true as const } } : {}),
  });
  return outcome;
}

function lastQuestion(messages: readonly AssistantMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.role !== 'user') continue;
    const part = m.parts.find((p) => p.type === 'text');
    return part?.type === 'text' ? part.text : null;
  }
  return null;
}

export const useChatStore = create<ChatState>((set, get) => {
  const ctx: Ctx = { set, get };

  const loadThreads = async (tripId: number) => {
    try {
      patch(ctx, tripId, { threads: (await assistantApi.threads(tripId)).threads });
    } catch (err) {
      patch(ctx, tripId, { error: errorCodeOf(err) });
    }
  };

  const openThread = async (tripId: number, threadId: number) => {
    const current = chat(ctx, tripId);
    if (current.isRunning) return;
    patch(ctx, tripId, {
      threadId,
      loading: true,
      error: null,
      unsent: null,
      planEdits: current.threadId === threadId ? current.planEdits : {},
      changeChoices: current.threadId === threadId ? current.changeChoices : {},
    });
    try {
      const { messages } = await assistantApi.thread(tripId, threadId);
      if (chat(ctx, tripId).threadId === threadId) patch(ctx, tripId, { messages, loading: false });
    } catch (err) {
      if (!(err instanceof HttpError && err.status === 404)) {
        patch(ctx, tripId, { loading: false, error: errorCodeOf(err) });
        return;
      }
      const threads = chat(ctx, tripId).threads;
      patch(ctx, tripId, {
        threadId: null,
        messages: [],
        loading: false,
        threads: threads ? threads.filter((t) => t.id !== threadId) : null,
      });
    }
  };

  const newThread = (tripId: number) => {
    chat(ctx, tripId).abort?.abort();
    patch(ctx, tripId, {
      threadId: null,
      messages: [],
      isRunning: false,
      error: null,
      unsent: null,
      abort: null,
      planEdits: {},
      changeChoices: {},
    });
  };

  const retry = async (tripId: number) => {
    const c = chat(ctx, tripId);
    if (c.isRunning) return;
    if (c.unsent === null) {
      const text = lastQuestion(c.messages);
      if (text) await sendMessage(ctx, tripId, text);
      return;
    }
    const last = c.messages[c.messages.length - 1];
    const refused = last?.role === 'user' && last.id.startsWith('local-');
    patch(ctx, tripId, { messages: refused ? c.messages.slice(0, -1) : c.messages, unsent: null, error: null });
    await sendMessage(ctx, tripId, c.unsent);
  };

  return {
    byTrip: {},
    status: null,
    loadStatus: async () => {
      try {
        set({ status: await assistantApi.status() });
      } catch {
        set({ status: null });
      }
    },
    ackPrivacy: async () => {
      const effective = get().status?.effective;
      if (!effective) return;
      await assistantApi.ackPrivacy({ kind: effective.kind, host: effective.host });
      const status = get().status;
      if (status) set({ status: { ...status, privacyAcked: true } });
    },
    setFocus: (tripId, focus) => patch(ctx, tripId, { focus }),
    setDraft: (tripId, draft) => patch(ctx, tripId, { draft }),
    loadThreads,
    openThread,
    newThread,
    resume: async (tripId) => {
      await loadThreads(tripId);
      const c = chat(ctx, tripId);
      const latest = c.threads?.[0];
      if (latest && c.threadId === null && c.messages.length === 0 && !c.isRunning) await openThread(tripId, latest.id);
    },
    deleteThread: async (tripId, threadId) => {
      await assistantApi.deleteThread(tripId, threadId);
      const c = chat(ctx, tripId);
      patch(ctx, tripId, { threads: c.threads ? c.threads.filter((t) => t.id !== threadId) : null });
      if (c.threadId === threadId) newThread(tripId);
    },
    send: (tripId, text) => sendMessage(ctx, tripId, text),
    decide: async (tripId, decisions) => {
      const c = chat(ctx, tripId);
      const threadId = c.threadId;
      if (c.isRunning || threadId === null || decisions.length === 0) return;
      const body = { ...clientContext(), decisions };
      await runTurn(ctx, tripId, {
        messages: markDecisions(c.messages, decisions),
        before: c.messages,
        unsent: null,
        open: (signal) => assistantApi.decide(tripId, threadId, body, signal),
      });
      const current = chat(ctx, tripId);
      if (current.threadId !== threadId || current.error || current.messages === c.messages) return;
      const planEdits = { ...current.planEdits };
      const changeChoices = { ...current.changeChoices };
      for (const { toolCallId } of decisions) {
        delete planEdits[toolCallId];
        delete changeChoices[toolCallId];
      }
      patch(ctx, tripId, { planEdits, changeChoices });
    },
    savePlanEdit: (tripId, toolCallId, edits) =>
      patch(ctx, tripId, { planEdits: { ...chat(ctx, tripId).planEdits, [toolCallId]: edits } }),
    choosePlanChanges: (tripId, toolCallIds, include) => {
      const changeChoices = { ...chat(ctx, tripId).changeChoices };
      for (const id of toolCallIds) changeChoices[id] = include;
      patch(ctx, tripId, { changeChoices });
    },
    undo: async (tripId, toolCallId) => {
      const outcome = await undoOne(ctx, tripId, toolCallId);
      if (outcome === 'undone') void useTripStore.getState().refresh();
      return outcome;
    },
    undoBlock: async (tripId, toolCallIds) => {
      const result: UndoBlockResult = { done: 0, stale: 0, failed: 0 };
      for (const toolCallId of [...toolCallIds].reverse()) {
        const outcome = await undoOne(ctx, tripId, toolCallId);
        if (outcome === 'undone') result.done += 1;
        else if (outcome === 'stale') result.stale += 1;
        else {
          result.failed += 1;
          break;
        }
      }
      if (result.done > 0) void useTripStore.getState().refresh();
      return result;
    },
    cancel: (tripId) => chat(ctx, tripId).abort?.abort(),
    retry,
    continueHere: async (tripId) => {
      try {
        await assistantApi.stop(tripId);
      } catch (err) {
        patch(ctx, tripId, { error: errorCodeOf(err) });
        return;
      }
      await retry(tripId);
    },
    dismissError: (tripId) => patch(ctx, tripId, { error: null }),
  };
});
