import test from 'node:test';
import assert from 'node:assert/strict';
import { tegnGraf } from '../index.mjs';
import { validerGraf } from '../sema.mjs';
import { KRAV } from '../nye-krav.mjs';
import { fordel, penEnhet, spredt } from './kort.mjs';
import { NYE } from './nye.mjs';

const rekke = (n, f = (i) => 10 + 8 * Math.sin(i)) => Array.from({ length: n }, (_, i) => ({ x: `x${i}`, y: Math.round(f(i) * 10) / 10 }));
/** Koşulu tutan en küçük, en büyük ve orta örnek. */
function ornek(form, n, s, f) {
  const d = { form, tittel: 'Başlık', kilde: { navn: 'Kurum' }, enhet: 'prosent', desimaler: 1, valg: { maks: 100, gruppenavn: ['A', 'B'], kolonnenavn: ['a', 'b', 'c', 'd'] }, serier: Array.from({ length: s }, (_, k) => ({ navn: `S${k}`, punkter: rekke(n, (i) => (f ? f(i) : 10 + 8 * Math.sin(i) + k)) })) };
  if (form !== 'segmentmaler' && form !== 'segmentlinje') delete d.valg.maks;
  if (form === 'lys') d.serier[0].punkter = d.serier[0].punkter.map((q, i) => ({ ...q, start: q.y + (i % 2 ? 1 : -1), hoy: q.y + 2, lav: q.y - 2 }));
  if (form === 'vindu') d.merknader = [{ type: 'periode', fra: 'x1', til: 'x5' }];
  return d;
}
test('nye: koşul listesi ile çizim listesi aynı', () => assert.deepEqual(Object.keys(NYE).sort(), Object.keys(KRAV).sort()));
for (const [form, k] of Object.entries(KRAV)) {
  test(`${form}: sınırlarda ve uç değerlerde geçerli, sayı hatasız çizilir`, () => {
    for (const n of k.punkter) for (const s of k.serier) for (const f of [undefined, (i) => (i ? 0 : 1), (i) => (form.startsWith('segment') ? 100 : 1e9 + i), () => 5]) {
      const d = ornek(form, n, s, f);
      assert.deepEqual(validerGraf(d), [], `${n}×${s}`);
      for (const bred of [false, true]) {
        const t = tegnGraf(d, { bred });
        assert.ok(!/NaN|undefined|Infinity|style=/.test(t.svg + JSON.stringify(t.punkter)), `${n}×${s}`);
        assert.ok(t.punkter.length && t.punkter.every((q) => q.tekst.includes('\n')));
        if (t.modus === 'element') assert.deepEqual([...t.svg.matchAll(/data-i="(\d+)"/g)].map((m) => +m[1]).sort((a, b) => a - b), t.punkter.map((_, i) => i));
        assert.ok(t.tabell.rader.every((r) => r.length === t.tabell.kolonner.length));
      }
    }
  });
  test(`${form}: yanlış veri reddedilir, ad kaçışlanır`, () => {
    assert.ok(validerGraf(ornek(form, k.punkter[1] + 1, k.serier[0])).length);
    assert.ok(validerGraf(ornek(form, k.punkter[0], k.serier[1] + 1)).length);
    if (k.pos) assert.ok(validerGraf(ornek(form, k.punkter[0], k.serier[0], () => -1)).length);
    const d = ornek(form, Math.max(k.punkter[0], 2) > k.punkter[1] ? 1 : Math.max(k.punkter[0], 2), k.serier[0]);
    for (const s of d.serier) { s.navn = '<b>'; if (form !== 'vindu') s.punkter[0].x = '<i>'; }
    assert.ok(!/<[bi]>/.test(tegnGraf(d).svg));
  });
  if (!k.tett) test(`${form}: boş değer çizimi bozmaz`, () => {
    const d = ornek(form, Math.min(12, k.punkter[1]), k.serier[0]);
    for (const s of d.serier) s.punkter[2].y = null;
    assert.deepEqual(validerGraf(d), []);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(tegnGraf(d))));
  });
}
test('fordel: birimler toplamı tutar; yüzde 100 altındaysa kalan boş kalır', () => {
  assert.deepEqual(fordel([1, 1, 1], 100, false).reduce((a, b) => a + b), 100);
  assert.deepEqual(fordel([33.3, 33.3, 33.4], 100, true).reduce((a, b) => a + b), 100);
  assert.deepEqual(fordel([20, 30], 100, true), [20, 30]);
  assert.deepEqual(fordel([20, 30], 100, false), [40, 60]);
});
test('penEnhet: en çok istenen kadar parça; spredt: etiketler aralıklı ve sınırda', () => {
  for (const m of [0.3, 7, 16, 99, 1234, 5e6]) assert.ok(m / penEnhet(m, 16) <= 16 + 1e-9);
  const y = spredt([100, 101, 102], 10, 120, 30);
  assert.ok(y[1] - y[0] >= 30 && y[2] - y[1] >= 30 && y[2] <= 120);
});
