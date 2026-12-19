import type { AssistantMessage } from '@trek/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { Message } from '../src/assistant/Message';
import { openedUrls } from './harness/reactNative';

const SOURCES = [
  { url: 'https://www.daumoc.com/ha-giang-loop', title: 'Hà Giang loop guide' },
  { url: 'https://thehagiangloop.com/', title: 'https://thehagiangloop.com/' },
  { url: 'https://vietnamairlines.com/deals', title: 'Free stopover flights' },
  { url: 'https://vi.wiktionary.org/wiki/chuyến', title: 'chuyến – Wiktionary' },
];

function answer(parts: AssistantMessage['parts']): AssistantMessage {
  return { id: 'msg-9', role: 'assistant', status: 'complete', parts } as AssistantMessage;
}

beforeEach(() => {
  openedUrls.length = 0;
});

describe("an answer's web sources", () => {
  const message = answer([
    { type: 'text', text: 'The loop takes three days.' },
    { type: 'data-trek-sources', data: { sources: SOURCES } },
  ] as AssistantMessage['parts']);

  it('lists the first three under the answer, each named by its title and site', () => {
    render(<Message tripId={1} message={message} />);
    const nav = screen.getByLabelText('Sources');
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'Hà Giang loop guidedaumoc.com',
      'thehagiangloop.com',
      'Free stopover flightsvietnamairlines.com',
    ]);
    fireEvent.click(links[0] as HTMLElement);
    expect(openedUrls).toEqual(['https://www.daumoc.com/ha-giang-loop']);
  });

  it('shows the rest behind "More sources"', () => {
    render(<Message tripId={1} message={message} />);
    const more = screen.getByRole('button', { name: /More sources/ });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more);
    expect(within(screen.getByLabelText('Sources')).getAllByRole('link')).toHaveLength(4);
    expect(screen.getByRole('button', { name: /Show less/ }).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('a note the model kept for the trip', () => {
  it('reads "Noted for this trip:" and the note', () => {
    const message = answer([
      {
        type: 'tool-call',
        toolCallId: 'call-1',
        toolName: 'remember_for_trip',
        args: { note: 'Wants the full loop, 3 days and 2 nights.' },
        result: { ok: true },
      },
      { type: 'text', text: 'Noted.' },
    ] as AssistantMessage['parts']);
    const { container } = render(<Message tripId={1} message={message} />);
    expect(container.textContent).toContain('Noted for this trip: Wants the full loop, 3 days and 2 nights.');
  });
});
