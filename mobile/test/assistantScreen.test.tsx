import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AssistantScreen } from '../src/screens/AssistantScreen';
import { openTrip } from './harness/app';
import { TRIP_ID } from './harness/fakeTrek';
import { setColorScheme } from './harness/reactNative';

afterEach(() => setColorScheme('light'));

describe('the assistant screen in the dark appearance', () => {
  it('paints nothing light over the status bar: the web page has no such edge', async () => {
    setColorScheme('dark');
    await openTrip();
    const { container } = render(<AssistantScreen tripId={TRIP_ID} onClose={() => {}} />);
    const light = [...container.querySelectorAll('stop')].filter((s) => /^#?f{3,6}$/i.test(s.getAttribute('stop-color') ?? ''));
    expect(light).toEqual([]);
  });
});
