/** A page's host without "www.", as a source chip names it; the whole address where it does not read as one. */
export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
