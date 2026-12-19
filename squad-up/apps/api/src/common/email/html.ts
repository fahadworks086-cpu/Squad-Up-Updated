/** Turns text into something safe to put inside HTML (element text and quoted attributes). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Collapses line breaks and control characters so a value cannot add mail headers or fake lines. */
export function oneLine(value: unknown, max = 120): string {
  return String(value ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** The web app's public address, used in email links. Set WEB_URL in production. */
export function webBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env.WEB_URL || '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(raw) ? raw : 'http://localhost:5173';
}
