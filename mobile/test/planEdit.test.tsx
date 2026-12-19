import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Thread } from '../src/assistant/Thread';
import { askForPlan, openTrip, THREAD_ID } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';

function clear(input: HTMLElement) {
  fireEvent.change(input, { target: { value: '' } });
}

describe('editing a proposed visit', () => {
  it('applies a cleared start and end time as an untimed visit', async () => {
    const server = await openTrip();
    await askForPlan();
    render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);
    fireEvent.click(screen.getByRole('button', { name: /show all 6 changes/i }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!);

    const sheet = screen.getByRole('dialog');
    clear(within(sheet).getByDisplayValue('08:00'));
    clear(within(sheet).getByDisplayValue('10:30'));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    // The row reads untimed now, and reopening the sheet keeps the times cleared.
    expect(screen.queryByText('08:00 – 10:30')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!);
    expect(within(screen.getByRole('dialog')).queryByDisplayValue('08:00')).toBeNull();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply 6' })));
    const [decided] = server.to(`POST /trips/${TRIP_ID}/assistant/threads/${THREAD_ID}/decisions`);
    const first = (decided?.body as { decisions: { planEdits?: Record<string, unknown> }[] }).decisions[0];
    expect(first?.planEdits).toMatchObject({ startTime: null, endTime: null });
  });

  it('sends no time when the times were left as proposed', async () => {
    const server = await openTrip();
    await askForPlan();
    render(<Thread tripId={TRIP_ID} tripTitle="Kyoto" />);
    fireEvent.click(screen.getByRole('button', { name: /show all 6 changes/i }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply 6' })));
    const [decided] = server.to(`POST /trips/${TRIP_ID}/assistant/threads/${THREAD_ID}/decisions`);
    const edits = (decided?.body as { decisions: { planEdits?: Record<string, unknown> }[] }).decisions[0]?.planEdits ?? {};
    expect(edits).not.toHaveProperty('startTime');
    expect(edits).not.toHaveProperty('endTime');
  });
});
