import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ayAnahtari, dalga, duraklar, gorunenAylar, normalle, suz, yukseklik } from './yazar-yolu.mjs';

test('ay anahtarı yerel saate göre: yılın son akşamı UTC yazı yeni yıla geçer', () => {
  assert.equal(ayAnahtari('2026-12-31T22:30:00Z', 'Europe/Istanbul'), '2027-01');
  assert.equal(ayAnahtari('2026-12-31T22:30:00Z', 'Europe/Oslo'), '2026-12');
});

test('duraklar: eskiden yeniye, toplam yazı sayısı korunur', () => {
  const girdi = ['2027-01', '2026-10', '2026-12', '2026-10'];
  const d = duraklar(girdi);
  assert.deepEqual(d, [{ ay: '2026-10', adet: 2 }, { ay: '2026-12', adet: 1 }, { ay: '2027-01', adet: 1 }]);
  assert.equal(d.reduce((t, x) => t + x.adet, 0), girdi.length);
  assert.deepEqual(duraklar([]), []);
});

test('eğri yıl dönümünde kırılmaz ve durak satırın dışına taşmaz', () => {
  assert.equal(dalga('2027-01'), (dalga('2026-12') + 1) % 6);
  for (let m = 1; m <= 12; m++) {
    const y = yukseklik(`2026-${String(m).padStart(2, '0')}`);
    assert.ok(y >= 35 && y <= 65);
  }
});

test('yol: varsayılan son 12 ay, yıl seçilince yalnız o yıl', () => {
  const aylar = Array.from({ length: 15 }, (_, i) => `${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
  assert.equal(gorunenAylar(aylar, '').length, 12);
  assert.equal(gorunenAylar(aylar, '').at(-1), '2027-03');
  assert.deepEqual(gorunenAylar(aylar, '2027'), ['2027-01', '2027-02', '2027-03']);
});

test('süzme: dönem ve arama birlikte; aksan ve büyük harf fark etmez', () => {
  const y = [
    { ay: '2026-11', metin: normalle('Enflasyon beklentisi düştü') },
    { ay: '2026-12', metin: normalle('İşsizlik oranı ve ENFLASYON') },
    { ay: '2027-01', metin: normalle('Norgespris på strøm') },
  ];
  assert.deepEqual(suz(y, '', ''), [true, true, true]);
  assert.deepEqual(suz(y, '2026', ''), [true, true, false]);
  assert.deepEqual(suz(y, '2026-12', 'enflasyon'), [false, true, false]);
  assert.deepEqual(suz(y, '', 'issizlik enflas'), [false, true, false]);
  assert.deepEqual(suz(y, '', 'STROM'), [false, false, true]);
  assert.deepEqual(suz(y, '', '(.*'), [true, true, true]);
  assert.deepEqual(suz(y, '', 'yokboyle'), [false, false, false]);
});
