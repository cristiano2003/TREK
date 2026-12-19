import {
  ASSISTANT_ERROR_CODES,
  type AiPrivacyAckRequest,
  type AiStatusResponse,
  type AssistantChatRequest,
  type AssistantDecisionsRequest,
  type AssistantErrorCode,
  type AssistantThreadListResponse,
  type AssistantThreadResponse,
  type AssistantUndoResponse,
  type SuccessResponse,
  type UiStreamChunk,
} from '@trek/shared';
import { parseUiMessageStream } from '@trek/web/api/uiMessageStream';
import { fetch as streamingFetch } from 'expo/fetch';

import { TREK_ORIGIN } from '../config';
import { api, authHeaders, idempotencyKey } from './http';

export class AssistantRequestError extends Error {
  constructor(
    readonly code: AssistantErrorCode,
    readonly status: number
  ) {
    super(`Assistant request refused: ${code}`);
    this.name = 'AssistantRequestError';
  }
}

const KNOWN: ReadonlySet<string> = new Set(ASSISTANT_ERROR_CODES);

function refusalCode(status: number, body: unknown): AssistantErrorCode {
  const code = (body as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && KNOWN.has(code)) return code as AssistantErrorCode;
  if (status === 429) return 'too_many_requests';
  if (status === 409) return 'busy';
  if (status === 502 || status === 503 || status === 504) return 'provider_unavailable';
  return 'generic';
}

async function openStream(path: string, body: unknown, signal: AbortSignal): Promise<AsyncGenerator<UiStreamChunk>> {
  const res = await streamingFetch(`${TREK_ORIGIN}/api${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'text/event-stream',
      'X-Idempotency-Key': idempotencyKey(),
      ...authHeaders(),
    },
    body: JSON.stringify(body),
    signal,
    credentials: 'omit',
  });
  if (!res.ok) {
    const json: unknown = await res.json().catch(() => null);
    throw new AssistantRequestError(refusalCode(res.status, json), res.status);
  }
  if (!res.body) throw new AssistantRequestError('generic', res.status);
  return parseUiMessageStream(res.body as ReadableStream<Uint8Array>);
}

const base = (tripId: number) => `/trips/${tripId}/assistant`;

export const assistantApi = {
  status: () => api<AiStatusResponse>('GET', '/ai/status'),
  ackPrivacy: (body: AiPrivacyAckRequest) => api<SuccessResponse>('POST', '/ai/privacy-ack', body),
  threads: (tripId: number) => api<AssistantThreadListResponse>('GET', `${base(tripId)}/threads`),
  thread: (tripId: number, threadId: number) => api<AssistantThreadResponse>('GET', `${base(tripId)}/threads/${threadId}`),
  deleteThread: (tripId: number, threadId: number) =>
    api<SuccessResponse>('DELETE', `${base(tripId)}/threads/${threadId}`),
  undo: (tripId: number, toolCallId: string) =>
    api<AssistantUndoResponse>('POST', `${base(tripId)}/tool-calls/${encodeURIComponent(toolCallId)}/undo`, {}),
  stop: (tripId: number) => api<SuccessResponse>('POST', `${base(tripId)}/stop`, {}),
  chat: (tripId: number, body: AssistantChatRequest, signal: AbortSignal) =>
    openStream(`${base(tripId)}/chat`, body, signal),
  decide: (tripId: number, threadId: number, body: AssistantDecisionsRequest, signal: AbortSignal) =>
    openStream(`${base(tripId)}/threads/${threadId}/decisions`, body, signal),
};
