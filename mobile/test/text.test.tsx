import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fallbackRuns } from '../src/ui/fallback';
import { T } from '../src/ui/primitives';
import type { LaidOutSpan } from './harness/reactNative';

const LINE = 21;

function span(container: HTMLElement): LaidOutSpan {
  const el = container.querySelector('span');
  if (!el) throw new Error('no text');
  return el as LaidOutSpan;
}

describe('a text box held to its measured lines', () => {
  it('measures again when its words change, so a streamed answer grows past its first line', () => {
    const { container, rerender } = render(<T style={{ lineHeight: LINE }}>Done</T>);
    act(() => span(container).layOut([40]));
    expect(span(container).style.height).toBe(`${LINE}px`);

    rerender(<T style={{ lineHeight: LINE }}>Done — the full loop is planned on the trip&apos;s three days</T>);
    expect(span(container).style.height).toBe('');

    act(() => span(container).layOut([380, 120]));
    expect(span(container).style.height).toBe(`${2 * LINE}px`);
  });

  it('keeps its size while the words stay the same', () => {
    const { container, rerender } = render(<T style={{ lineHeight: LINE }}>Same words</T>);
    act(() => span(container).layOut([300, 100]));
    rerender(<T style={{ lineHeight: LINE }}>Same words</T>);
    expect(span(container).style.height).toBe(`${2 * LINE}px`);
  });

  it('lets a fitted label widen when it gets longer', () => {
    const { container, rerender } = render(
      <T fit numberOfLines={1}>
        Fri, Jun 11
      </T>
    );
    act(() => span(container).layOut([84]));
    expect(span(container).style.width).toBe('84px');

    rerender(
      <T fit numberOfLines={1}>
        Ngày 1 – Hà Giang → Quản Bạ → Yên Minh → Đồng Văn
      </T>
    );
    expect(span(container).style.width).toBe('');
  });
});

describe("a character the web's face lacks", () => {
  it('is cut out for the face WebKit falls back to: Poppins, then the system', () => {
    expect(fallbackRuns('Hà Giang → Đồng Văn', 'Poppins-400')).toEqual([
      { text: 'Hà Giang ', family: 'Poppins-400' },
      { text: '→', family: null },
      { text: ' Đ', family: 'Poppins-400' },
      { text: 'ồ', family: null },
      { text: 'ng Văn', family: 'Poppins-400' },
    ]);
  });

  it('leaves text the face holds whole', () => {
    expect(fallbackRuns('Kyoto in June', 'Poppins-600')).toBeNull();
  });

  it('tries Poppins after Geist, as the subtext stack does', () => {
    expect(fallbackRuns('Ŏi ư', 'Geist-500')).toEqual([
      { text: 'Ŏ', family: 'Poppins-500' },
      { text: 'i ', family: 'Geist-500' },
      { text: 'ư', family: null },
    ]);
  });

  it("draws the arrow in the system face at the text's weight, nested in the same line", () => {
    const { container } = render(<T style={{ fontFamily: 'Poppins-600', lineHeight: LINE }}>A → B</T>);
    const arrow = [...container.querySelectorAll('span span')].find((el) => el.textContent === '→') as HTMLElement;
    expect(arrow.style.fontFamily).toBe('System');
    expect(arrow.style.fontWeight).toBe('600');
    expect(container.textContent).toBe('A → B');
  });

  it('carries the family to a nested text that names none', () => {
    const { container } = render(
      <T style={{ fontFamily: 'Poppins-400' }}>
        See <T style={{ textDecorationLine: 'underline' }}>Nhà Vương</T>
      </T>
    );
    const swapped = [...container.querySelectorAll('span span span')].find((el) => el.textContent === 'ươ') as HTMLElement;
    expect(swapped.style.fontFamily).toBe('System');
  });
});
