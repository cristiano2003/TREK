import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { URL as ExpoURL } from 'whatwg-url-minimum';

import { Sources } from '../src/assistant/Sources';

const chips = (urls: string[]) => {
  render(createElement(Sources, { sources: urls.map((url) => ({ url, title: '' })) }));
  return screen.getAllByRole('link').map((link) => link.getAttribute('aria-label'));
};

/** A source chip names its page's host as Safari's URL parser reads it, without "www.". */
describe("a source chip's host", () => {
  afterEach(() => vi.unstubAllGlobals());

  // The URL Expo installs on Hermes (expo/src/winter), which the phone runs with.
  it.each([
    ['the URL the phone runs with', ExpoURL],
    ["Node's URL", globalThis.URL],
  ])('is the host the web names, with %s', (_, Url) => {
    vi.stubGlobal('URL', Url);
    expect(chips(['HTTPS://WWW.Example.COM/Guide', 'https://münchen.de/x', 'https://[2001:db8::1]:8080/a'])).toEqual([
      'example.com',
      'xn--mnchen-3ya.de',
      '[2001:db8::1]',
    ]);
  });
});
