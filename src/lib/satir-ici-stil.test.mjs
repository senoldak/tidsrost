// The CSP (style-src 'self') silently drops style attributes, so geometry or colour set that way never reaches readers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const kok = new URL('../../', import.meta.url);
const dosyalar = (dizin, uzanti) =>
  readdirSync(new URL(dizin, kok), { recursive: true })
    .map((f) => String(f).replaceAll('\\', '/'))
    .filter((f) => f.endsWith(uzanti) && !f.split('/').some((p) => p.startsWith('_')))
    .map((f) => `${dizin}${f}`);

test('sider og komponenter har ingen innebygde stiler (CSP blokkerer dem)', () => {
  const ihlal = [...dosyalar('src/pages/', '.astro'), ...dosyalar('src/components/', '.astro'), ...dosyalar('src/layouts/', '.astro'), ...dosyalar('public/', '.js')]
    .filter((f) => /\sstyle=["'{`]/.test(readFileSync(new URL(f, kok), 'utf8')));
  assert.deepEqual(ihlal, []);
});
