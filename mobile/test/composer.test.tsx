import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Composer } from '../src/assistant/Composer';
import { openTrip } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';

describe('the composer', () => {
  it('draws the attachment clip as the web does, but offers no attach button it cannot honour', async () => {
    await openTrip();
    const { container } = render(<Composer tripId={TRIP_ID} tripTitle="Kyoto" focusLabel={null} onClearFocus={() => {}} phrases={[]} />);
    expect(container.querySelector('.lucide-paperclip')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Attach a booking' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
  });
});

describe("an answer's action bar", () => {
  it('offers copy, and draws the share glyph without offering a share it cannot do', async () => {
    const { act } = await import('@testing-library/react');
    const { Thread } = await import('../src/assistant/Thread');
    const { useChatStore } = await import('../src/assistant/chatStore');
    await openTrip({
      [`GET /trips/${TRIP_ID}/assistant/threads`]: { threads: [{ id: 7, title: 'Kyoto', lastMessageAt: '2026-12-18T16:00:00Z' }] },
      [`GET /trips/${TRIP_ID}/assistant/threads/7`]: {
        messages: [
          { id: 'msg-41', role: 'user', parts: [{ type: 'text', text: 'Hi' }], status: 'complete', createdAt: '2026-12-18T16:00:00Z' },
          { id: 'msg-42', role: 'assistant', parts: [{ type: 'text', text: 'Hello there.' }], status: 'complete', createdAt: '2026-12-18T16:00:01Z' },
        ],
      },
    });
    await act(() => useChatStore.getState().resume(TRIP_ID));
    const { container } = render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
    expect(container.querySelector('.lucide-share-2, .lucide-share2')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /share/i })).toBeNull();
  });
});
