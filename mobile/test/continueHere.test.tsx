import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { chatOf, useChatStore } from '../src/assistant/chatStore';
import { Thread } from '../src/assistant/Thread';
import { openTrip } from './harness/app';
import { fixture, json, sse, TRIP_ID } from './harness/fakeTrek';

const CHAT = `POST /trips/${TRIP_ID}/assistant/chat`;
const STOP = `POST /trips/${TRIP_ID}/assistant/stop`;

describe('a turn refused because another window is answering', () => {
  it('"Continue here" stops the other turn, then sends the question here', async () => {
    let otherWindowRunning = true;
    const server = await openTrip({
      [STOP]: () => {
        otherWindowRunning = false;
        return { success: true };
      },
      [CHAT]: () =>
        otherWindowRunning
          ? json(409, { error: 'The assistant is already answering in another window', code: 'busy' })
          : sse(fixture('plan-turn.sse.txt')),
    });
    await act(() => useChatStore.getState().send(TRIP_ID, 'Plan the first days for me'));
    render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: /continue here/i })));

    expect(server.calls.filter((c) => c.method === 'POST').map((c) => `${c.method} ${c.path}`)).toEqual([CHAT, STOP, CHAT]);
    expect(server.to(CHAT)[1]?.body).toMatchObject({ text: 'Plan the first days for me' });
    expect(chatOf(useChatStore.getState(), TRIP_ID).error).toBeNull();
    expect(screen.queryByRole('button', { name: /continue here/i })).toBeNull();
  });

  it('says why when the other turn cannot be stopped, and sends nothing', async () => {
    const server = await openTrip({
      [STOP]: () => json(500, { error: 'boom' }),
      [CHAT]: () => json(409, { code: 'busy' }),
    });
    await act(() => useChatStore.getState().send(TRIP_ID, 'Plan the first days for me'));
    render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: /continue here/i })));

    expect(server.to(CHAT)).toHaveLength(1);
    expect(chatOf(useChatStore.getState(), TRIP_ID).error).toBe('generic');
  });
});
