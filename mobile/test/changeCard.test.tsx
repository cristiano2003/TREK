import type { AssistantChangePreview } from '@trek/shared';
import type { ChangeItem } from '@trek/web/components/Assistant/assistantParts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChangeCard } from '../src/assistant/ChangeCard';
import { Thread } from '../src/assistant/Thread';
import { askForPlan, openTrip } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';
import { alerts } from './harness/reactNative';

const visit = (toolCallId: string, subject: string, dayId: number, day: string, time: string): ChangeItem => {
  const preview: AssistantChangePreview = {
    toolCallId,
    verbKey: 'addPlaceToDay',
    subject,
    rows: [
      { op: 'add', labelKey: 'day', before: null, after: day },
      { op: 'add', labelKey: 'time', before: null, after: time },
    ],
    dayId,
    placeIds: [],
    undoable: true,
  } as AssistantChangePreview;
  return { toolCallId, preview, applied: null, state: 'pending', card: null };
};

const ONE_DAY = [
  visit('c1', 'Bamboo Grove', 30, 'Sat, Jun 12', '08:30'),
  visit('c2', 'Tenryu-ji', 30, 'Sat, Jun 12', '10:00'),
  visit('c3', 'Togetsukyo Bridge', 30, 'Sat, Jun 12', '12:00'),
];

afterEach(() => {
  vi.useRealTimers();
  alerts.length = 0;
});

describe('a plan for a single day', () => {
  it('groups its changes under a "Day N" header and leaves the day off each row', async () => {
    await openTrip();
    render(<ChangeCard tripId={TRIP_ID} items={ONE_DAY} />);
    const header = screen.getByRole('button', { name: /Day 2/ });
    expect(header.textContent).toContain('Arashiyama');
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(screen.queryByText('Sat, Jun 12')).toBeNull();
    expect(screen.getByText('Bamboo Grove')).toBeTruthy();

    fireEvent.click(header);
    expect(screen.queryByText('Bamboo Grove')).toBeNull();
    fireEvent.click(header);
    expect(screen.getByText('Bamboo Grove')).toBeTruthy();
  });

  it('keeps the day on each row when the changes span two days', async () => {
    await openTrip();
    render(<ChangeCard tripId={TRIP_ID} items={[...ONE_DAY.slice(0, 2), visit('c4', 'Gion', 29, 'Fri, Jun 11', '18:00')]} />);
    expect(screen.queryByRole('button', { name: /Day 2/ })).toBeNull();
    expect(screen.getAllByText('Sat, Jun 12')).toHaveLength(2);
    expect(screen.getByText('Fri, Jun 11')).toBeTruthy();
  });
});

describe('controls the app cannot act on', () => {
  it('draws the map pin of a waiting plan and of its receipts, but offers no map button', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-18T16:20:00Z'));
    await openTrip();
    await askForPlan();
    const { container } = render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);
    expect(container.querySelector('.lucide-map-pin')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'View on map' })).toBeNull();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply 6' })));
    expect(screen.getAllByRole('button', { name: 'Undo' }).length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.lucide-map-pin').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Show on map' })).toBeNull();
  });
});

describe('undo all', () => {
  it('says how many changes it took back', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-18T16:20:00Z'));
    const server = await openTrip({ [`POST /trips/${TRIP_ID}/assistant/tool-calls/*/undo`]: { success: true } });
    await askForPlan();
    render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply 6' })));

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Undo all' })));
    expect(server.to(`POST /trips/${TRIP_ID}/assistant/tool-calls/*/undo`)).toHaveLength(6);
    expect(alerts).toEqual([['6 changes undone']]);
  });
});
