// Kaynak: mecmua/site-ortak/lib/src/lib/lisans-notu.test.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Açık lisanslı veri notu (9 Aralık 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lisansNotu } from './lisans-notu.mjs';

const metin = (s) => `${s.onEk}${s.lisans.ad}${s.sonEk}`;

test('lisansNotu: SSB bağlantısı nb notu verir, lisans bağlantılı', () => {
  const r = lisansNotu({ govde: '## Kilder\n\n- [SSB: Sykefravær](https://www.ssb.no/statbank/table/09387)', dil: 'nb', site: 'tidsrøst' });
  assert.equal(r.length, 1);
  assert.equal(metin(r[0]), 'Tall fra SSB er brukt under lisensen CC BY 4.0 og bearbeidet av tidsrøst.');
  assert.equal(r[0].lisans.url, 'https://creativecommons.org/licenses/by/4.0/');
});

test('lisansNotu: birden çok kurum tabloya göre sıralanır, tekrar etmez; ön bilgi adresleri de sayılır', () => {
  const govde = '[a](https://ec.europa.eu/eurostat/x) [b](https://data.worldbank.org/y) [c](https://ec.europa.eu/z)';
  const r = lisansNotu({ govde, adresler: ['https://www.wipo.int/gii'], dil: 'tr', site: 'jendume' });
  assert.equal(metin(r[0]), 'Dünya Bankası, Avrupa Birliği ve WIPO verileri CC BY 4.0 lisansıyla kullanıldı ve jendume tarafından işlendi.');
  const en = lisansNotu({ govde, dil: 'en', site: 'JEN DUME' });
  assert.equal(metin(en[0]), 'Data from the World Bank and the European Union are used under CC BY 4.0 and were adapted by JEN DUME.');
});

test('lisansNotu: CC BY-SA ayrı satır; lisanssız ya da benzer adlı alan not vermez', () => {
  const r = lisansNotu({ govde: '[u](https://uis.unesco.org/a) [s](https://ssb.no/b)', dil: 'en', site: 'X' });
  assert.deepEqual(r.map((s) => s.lisans.ad), ['CC BY 4.0', 'CC BY-SA 4.0']);
  assert.deepEqual(lisansNotu({ govde: '[t](https://www.tcmb.gov.tr/a) [f](https://notssb.no/b) bozuk](http://', dil: 'tr', site: 'X' }), []);
  assert.deepEqual(lisansNotu({ govde: undefined, dil: 'nb', site: 'X' }), []);
  assert.deepEqual(lisansNotu({ govde: '[u](https://www.unesco.org/a)', dil: 'en', site: 'X' }), []);
  // ECB europa.eu altında ama CC BY değil; aynı yazıdaki Eurostat bağlantısı notu yine verir.
  assert.deepEqual(lisansNotu({ govde: '[e](https://www.ecb.europa.eu/stats/x)', dil: 'tr', site: 'X' }), []);
  assert.equal(lisansNotu({ govde: '[e](https://www.ecb.europa.eu/a) [s](https://ec.europa.eu/eurostat/b)', dil: 'tr', site: 'X' }).length, 1);
  // TED (ihale ilanları) europa.eu altında ama lisansı 2011/833/AB yeniden kullanım kararı, CC BY değil.
  assert.deepEqual(lisansNotu({ govde: '', adresler: ['https://ted.europa.eu/en/notice/-/detail/849022-2026'], dil: 'nb', site: 'X' }), []);
  // EUR-Lex de aynı karar (COM_REUSE) altında; AB'nin başka bir bağlantısı notu yine verir.
  assert.deepEqual(lisansNotu({ govde: '[r](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32026R2487)', dil: 'tr', site: 'X' }), []);
});

test('lisansNotu: geçersiz dil ya da site adı fırlatır', () => {
  assert.throws(() => lisansNotu({ govde: '', dil: 'de', site: 'X' }), /dil/);
  assert.throws(() => lisansNotu({ govde: '', dil: 'nb', site: '' }), /site/);
});
