import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { Markdown } from '../src/assistant/Markdown';
import { openedUrls } from './harness/reactNative';

const PLAN = `Here is your plan:

1. **Day 1 – Southern Higashiyama**
   - 08:00 Fushimi Inari
   - 12:00 Nishiki Market
2. **Day 2 – Arashiyama**
   - 08:30 Bamboo Grove
3. **Day 3 – Kiyomizu-dera**`;

/** The element of the marker that reads exactly `text`. */
function marker(root: HTMLElement, text: string): Element {
  const found = [...root.querySelectorAll('span')].find((el) => el.textContent === text);
  if (!found) throw new Error(`no marker ${text}`);
  return found;
}

/** The smallest element holding both `a` and `b`. */
function commonAncestor(a: Element, b: Element): Element {
  for (let at: Element | null = a; at; at = at.parentElement) if (at.contains(b)) return at;
  throw new Error('no common ancestor');
}

beforeEach(() => {
  openedUrls.length = 0;
});

describe('Markdown lists', () => {
  it('numbers an ordered list 1, 2, 3 and keeps nested bullets under their item', () => {
    const { container } = render(<Markdown text={PLAN} />);
    expect(container.textContent).toBe(
      'Here is your plan:' +
        '1.Day 1 – Southern Higashiyama•08:00 Fushimi Inari•12:00 Nishiki Market' +
        '2.Day 2 – Arashiyama•08:30 Bamboo Grove' +
        '3.Day 3 – Kiyomizu-dera'
    );
    // The bullets belong to their item: what holds "1." and its first bullet holds no other item.
    const first = commonAncestor(marker(container, '1.'), screen.getByText('08:00 Fushimi Inari'));
    expect(first.textContent).toContain('12:00 Nishiki Market');
    expect(first.textContent).not.toContain('2.');
  });

  it('starts an ordered list at its first number', () => {
    const { container } = render(<Markdown text={'3. third\n4. fourth'} />);
    expect(container.textContent).toBe('3.third4.fourth');
  });
});

describe('Markdown links', () => {
  it('opens a web link and names its host, as the web does', () => {
    render(<Markdown text="See [the shrine](https://inari.jp/visit)." />);
    const link = screen.getByRole('link', { name: /the shrine/ });
    expect(link.textContent).toBe('the shrine (inari.jp)');
    fireEvent.click(link);
    expect(openedUrls).toEqual(['https://inari.jp/visit']);
  });

  it.each(['mailto:desk@inari.jp', 'http://inari.jp'])('keeps %s, a protocol the web allows, as a link', (href) => {
    render(<Markdown text={`[go](${href})`} />);
    fireEvent.click(screen.getByRole('link', { name: /go/ }));
    expect(openedUrls).toEqual([href]);
  });

  it.each(['shortcuts://run-shortcut?name=Wipe', 'tel:+19005550100', 'javascript:alert(1)', 'sms:+1900', 'file:///etc/passwd'])(
    'renders a %s link as plain text',
    (href) => {
      render(<Markdown text={`Tap [here](${href}) now`} />);
      expect(screen.queryByRole('link')).toBeNull();
      fireEvent.click(screen.getByText(/here/));
      expect(openedUrls).toEqual([]);
      expect(document.body.textContent).toContain('Tap here now');
    }
  );

  it('never hands a link into TREK to the OS', () => {
    render(<Markdown text="Open [your day](/trips/5/planner) or [this](//evil.example/x)" />);
    for (const label of [/your day/, /this/]) fireEvent.click(screen.getByText(label));
    expect(openedUrls).toEqual([]);
  });
});
