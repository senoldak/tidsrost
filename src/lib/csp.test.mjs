// The site may load outside data, images, styles and frames; only scripts stay on a short list (public/_headers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const csp = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8').match(/^\s*Content-Security-Policy:\s*(.+?)\s*$/m)[1];
const kural = Object.fromEntries(csp.split(';').map((p) => p.trim().split(/\s+/)).map(([ad, ...kaynak]) => [ad, kaynak]));

test('CSP: eksterne data og innebygd innhold er tillatt, innsmuglede skript er blokkert', () => {
  for (const ad of ['img-src', 'style-src', 'connect-src', 'frame-src']) assert.ok(kural[ad].includes('https:'), ad);
  // A wildcard, a bare scheme or an unsafe keyword here would let injected code run.
  for (const k of kural['script-src']) assert.match(k, /^('self'|https:\/\/[a-z0-9.-]+\.[a-z]+)$/);
});
