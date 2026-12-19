/** Puts the app's stores where a screen finds them: a trip loaded, a plan answered. */
import { act, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { expect } from 'vitest';

import { useChatStore } from '../../src/assistant/chatStore';
import { useTripStore } from '../../src/trip/tripStore';
import { fakeTrek, fixture, sse, TRIP_ID } from './fakeTrek';
import { secure } from './native';

export const THREAD_ID = 7;

/** A trip open in the app, and the server the rest of the test talks to. */
export async function openTrip(overrides: Parameters<typeof fakeTrek>[0] = {}) {
  const server = serve(overrides);
  await act(() => useTripStore.getState().load(TRIP_ID));
  return server;
}

/** The fake server with a scripted plan behind the chat, and the stores emptied. */
function serve(overrides: Parameters<typeof fakeTrek>[0]) {
  const server = fakeTrek({
    [`POST /trips/${TRIP_ID}/assistant/chat`]: () => sse(fixture('plan-turn.sse.txt')),
    [`POST /trips/${TRIP_ID}/assistant/threads/${THREAD_ID}/decisions`]: () => sse(fixture('plan-decisions.sse.txt')),
    ...overrides,
  });
  useTripStore.getState().clear();
  useChatStore.setState({ byTrip: {}, status: null });
  return server;
}

/** The scripted plan: six changes over three days, waiting for a decision. */
export async function askForPlan(): Promise<void> {
  await act(() => useChatStore.getState().send(TRIP_ID, 'Plan the first days for me'));
}

/**
 * The app as it starts from `trekmobile://...?trip=<id>` for an account whose
 * token is kept on the device: it resumes the session and opens the trip.
 */
export async function launchApp(
  overrides: Parameters<typeof fakeTrek>[0] = {},
  tripId: number | null = TRIP_ID,
  screen: 'plan' | 'assistant' = 'assistant'
) {
  const server = serve(overrides);
  secure.set('trek.token.ana_trek.local', 'token-ana');
  const { NativeApp } = await import('../../src/NativeApp');
  const view = render(createElement(NativeApp, { launch: { email: 'ana@trek.local', password: '', tripId, screen } }));
  // Booting and loading the trip draw an empty screen; the first words are the screen it lands on.
  await waitFor(() => expect(document.body.textContent).not.toBe(''), { timeout: 5000 });
  await settle();
  return { server, ...view };
}

/** Lets pending requests answer and the screens they unlock render: until the page holds still for a few turns. */
export async function settle(): Promise<void> {
  const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 10)));
  let last = '';
  let still = 0;
  for (let i = 0; i < 300 && still < 5; i++) {
    await tick();
    const now = document.body.innerHTML;
    still = now === last && now !== '' ? still + 1 : 0;
    last = now;
  }
}
