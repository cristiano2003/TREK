import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useChatStore } from '../src/assistant/chatStore';
import { Thread } from '../src/assistant/Thread';
import { openTrip } from './harness/app';
import { STATUS, TRIP_ID } from './harness/fakeTrek';

const NOTICE = /your messages and the trip data the assistant reads go to/i;

async function showThread(status: Record<string, unknown>) {
  const server = await openTrip({ 'GET /ai/status': status });
  await act(() => useChatStore.getState().loadStatus());
  render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);
  return server;
}

describe('the privacy note on the instance provider', () => {
  it('tells a user who has not read it where their messages go, until they say "Got it"', async () => {
    const server = await showThread({ ...STATUS, privacyAcked: false });
    expect(screen.getByText(NOTICE).textContent).toContain('llm.example:3199');

    fireEvent.click(screen.getByRole('button', { name: /what gets shared/i }));
    expect(screen.getByText(/not your password/i)).toBeTruthy();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Got it' })));
    expect(server.to('POST /ai/privacy-ack')[0]?.body).toEqual({ kind: 'custom', host: 'llm.example:3199' });
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('keeps the note when the server does not take the answer', async () => {
    const server = await showThread({ ...STATUS, privacyAcked: false });
    server.routes['POST /ai/privacy-ack'] = () => new Response('{}', { status: 500 });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Got it' })));
    expect(screen.getByText(NOTICE)).toBeTruthy();
  });

  it.each([
    ['who already read it', { ...STATUS, privacyAcked: true }],
    ['on their own provider', { ...STATUS, privacyAcked: false, effective: { ...STATUS.effective, source: 'user' } }],
  ])('says nothing to a user %s', async (_, status) => {
    await showThread(status);
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});
