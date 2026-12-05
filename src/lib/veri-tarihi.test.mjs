import { test } from 'node:test';
import assert from 'node:assert/strict';
import { veriTarihi } from './veri-tarihi.mjs';

test('veriTarihi foretrekker endret framfor hentet', () => {
  assert.equal(veriTarihi({ hentet: '2026-12-05T10:00:00Z', endret: '2026-11-01T00:00:00Z' }).toISOString(), '2026-11-01T00:00:00.000Z');
});

test('veriTarihi bruker hentet når endret mangler', () => {
  assert.equal(veriTarihi({ hentet: '2026-12-05T10:00:00Z' }).toISOString(), '2026-12-05T10:00:00.000Z');
});

test('veriTarihi leser underfelt (lopende) når alan er gitt', () => {
  assert.equal(
    veriTarihi({ lopende: { hentet: '2026-12-03T00:00:00Z' }, hentet: '2026-12-05T00:00:00Z' }, 'lopende').toISOString(),
    '2026-12-03T00:00:00.000Z',
  );
});

test('veriTarihi gir null for ugyldig dato', () => {
  assert.equal(veriTarihi({ hentet: 'tull' }), null);
});
