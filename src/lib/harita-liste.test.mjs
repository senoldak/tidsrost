import test from 'node:test';
import assert from 'node:assert/strict';
import { haritadanCikanListe } from './harita-liste.mjs';

test('Harita: sayfalama ve arşiv günleri çıkar', () => {
  for (const yol of ['/kategori/okonomi/2/', '/tema/strom/3/', '/arkiv/2026-10-10/']) {
    assert.equal(haritadanCikanListe(yol), true, yol);
  }
});

test('Harita: ana liste sayfaları, veri sayfaları ve haberler kalır', () => {
  for (const yol of ['/kategori/okonomi/', '/tema/', '/tema/strom/', '/arkiv/', '/arkiv/uke/2026-w50/', '/artikkel/x-2/', '/navn/ola/', '/']) {
    assert.equal(haritadanCikanListe(yol), false, yol);
  }
});
