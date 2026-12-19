import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { launchApp, settle } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';

afterEach(() => vi.useRealTimers());

async function launchIn(language: string) {
  return launchApp({ 'GET /settings': { settings: { dark_mode: 'auto', language } } });
}

describe('the language of the TREK account', () => {
  it('speaks German to a German account, and asks the assistant in German', async () => {
    const { server } = await launchIn('de');
    expect(screen.getByText('Was planen wir?')).toBeTruthy();

    const composer = screen.getByRole('textbox');
    fireEvent.change(composer, { target: { value: 'Plane die ersten Tage' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Senden' })));
    await settle();
    expect(server.to(`POST /trips/${TRIP_ID}/assistant/chat`)[0]?.body).toMatchObject({ locale: 'de' });
    // Weekday names and plural forms follow the language too.
    expect(screen.getByRole('button', { name: 'Fr 1, 3 Änderungen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'So 3, 1 Änderung' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Alle 6 Änderungen zeigen' })).toBeTruthy();
  });

  it("picks Russian's plural form for the count", async () => {
    await launchIn('ru');
    const composer = screen.getByRole('textbox');
    fireEvent.change(composer, { target: { value: 'План' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Отправить' })));
    await settle();
    expect(screen.getByRole('button', { name: 'Показать все 6 изменений' })).toBeTruthy();
  });

  it('falls back to English for a language TREK does not have', async () => {
    await launchIn('xx');
    expect(screen.getByText('What are we planning?')).toBeTruthy();
  });
});
