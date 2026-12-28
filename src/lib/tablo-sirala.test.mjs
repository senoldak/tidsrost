import test from 'node:test';
import assert from 'node:assert/strict';
import { anahtarlar, sayi, sira, tarih } from './tablo-sirala.mjs';

test('sayı: yerel biçim, işaret, para birimi ve ölçek', () => {
  for (const [s, d, b] of [['%4,85', 'tr', 4.85], ['−%26,3', 'tr', -26.3], ['%−26,3', 'tr', -26.3], ['1.849,7', 'tr', 1849.7], ['₺12.500', 'tr', 12500], ['1,5 milyon', 'tr', 1.5e6], ['900 bin', 'tr', 9e5], ['+3', 'tr', 3],
    ['28 487', 'nb', 28487], ['38,7 %', 'nb', 38.7], ['kr 1 200,50', 'nb', 1200.5], ['1,849.7', 'en', 1849.7], ['4.85%', 'en', 4.85], ['2 million', 'en', 2e6], ['0,5', 'tr', 0.5], ['1.234', 'tr', 1234]]) assert.equal(sayi(s, d), b, s);
  for (const s of ['Ankara', '', '–', 'A 12']) assert.equal(sayi(s, 'tr'), null, s);
});
test('tarih: dört yazım aynı güne, ay tek başına ayın başına', () => {
  for (const s of ['2026-10-12', '12.10.2026', '12 Ekim 2026', '12. oktober 2026', 'Oct 12, 2026']) assert.equal(tarih(s), 20261012, s);
  assert.equal(tarih('Ağu 2025'), 20250800);
  assert.equal(tarih('Mayıs 2026'), 20260500);
  assert.ok(tarih('1. mai') < tarih('26. desember') && tarih('9 Ekim') < tarih('12 Ekim'));
  assert.equal(tarih('30.09.2026 Son Ay'), 20260930);
  assert.equal(tarih('2026'), null);
  assert.equal(tarih('Toplam 2026'), null);
});
test('tür: çoğu sayıysa sayı, karışıksa metin; tire boş sayılır', () => {
  assert.equal(anahtarlar(['%1', '–', '%3'], 'tr').tur, 'sayi');
  assert.deepEqual(anahtarlar(['%1', '–', '%3'], 'tr').degerler, [1, null, 3]);
  assert.equal(anahtarlar(['1', 'yok', 'var'], 'tr').tur, 'metin');
  assert.equal(anahtarlar(['Eki 2026', 'Oca 2025'], 'tr').tur, 'tarih');
});
test('sıra: boş her yönde sonda, eşitler özgün sırada, Türkçe harfler yerinde', () => {
  assert.deepEqual(sira([2, null, 5, 2], -1, 'tr'), [2, 0, 3, 1]);
  assert.deepEqual(sira([2, null, 5, 2], 1, 'tr'), [0, 3, 2, 1]);
  assert.deepEqual(sira(['İzmir', 'Çorum', 'Zonguldak', 'Isparta', 'Cizre'], 1, 'tr'), [4, 1, 3, 0, 2]);
});
test('sıra: rastgele girdide permütasyon ve sıralı', () => {
  for (let k = 0; k < 200; k++) {
    const d = Array.from({ length: k % 30 }, () => (Math.random() < 0.2 ? null : Math.round(Math.random() * 20 - 10)));
    const s = sira(d, 1, 'tr');
    assert.deepEqual([...s].sort((a, b) => a - b), d.map((_, i) => i));
    const v = s.map((i) => d[i]).filter((x) => x !== null);
    assert.ok(v.every((x, i) => i === 0 || v[i - 1] <= x));
  }
});
