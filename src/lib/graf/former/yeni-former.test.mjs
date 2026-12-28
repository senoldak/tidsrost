import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMER, tegnGraf } from '../index.mjs';
import { validerGraf } from '../sema.mjs';
import { kuleVerdi } from './kuler.mjs';
import { plasser } from './plassering.mjs';
import { spre } from './stigning.mjs';

const K = { tittel: 'Başlık', kilde: { navn: 'Kurum' }, enhet: 'prosent', desimaler: 1 };
const p = (o) => Object.entries(o).map(([x, y]) => ({ x, y }));
const en = p({ a: 12.5, b: 40, c: null, d: 0 });
const uc = [{ navn: 'A', punkter: p({ I: 1, II: 5, III: 9 }) }, { navn: 'B', punkter: p({ I: 3, II: 4, III: 2 }) }, { navn: 'C', punkter: p({ I: 2, III: 4 }) }];
const ORNEK = {
  kuler: { ...K, form: 'kuler', serier: [{ navn: 'Oran', punkter: en }] },
  malsoyle: { ...K, form: 'malsoyle', serier: [{ navn: 'Oran', punkter: p({ a: 128, b: 97.5, c: null }) }], merknader: [{ type: 'mal', y: 100, tekst: 'Hedef' }] },
  andelsstripe: { ...K, form: 'andelsstripe', serier: [{ navn: 'Pay', punkter: p({ a: 60, b: 30, c: 10 }) }] },
  stigning: { ...K, form: 'stigning', serier: [{ navn: 'A', punkter: p({ o: 10, s: 20 }) }, { navn: 'B', punkter: p({ o: 11, s: 9 }) }] },
  plassering: { ...K, form: 'plassering', serier: uc },
  sesong: { ...K, form: 'sesong', serier: uc },
};

for (const [form, d] of Object.entries(ORNEK)) {
  test(`${form}: geçerli, çizilir, ipucu ve tablo dolu, NaN ve satır içi stil yok`, () => {
    assert.deepEqual(validerGraf(d), []);
    const t = tegnGraf(d);
    assert.ok(!/NaN|undefined|Infinity|style=/.test(t.svg + JSON.stringify(t.punkter)));
    assert.ok(t.punkter.length > 0 && t.punkter.every((q) => q.tekst.includes('\n')));
    if (t.modus === 'element') assert.equal((t.svg.match(/data-i=/g) ?? []).length, t.punkter.length);
    assert.ok(t.tabell.rader.every((r) => r.length === t.tabell.kolonner.length));
  });
  test(`${form}: ad kaçışlanır`, () => {
    const k = structuredClone(d);
    k.serier[0].navn = '<x>';
    k.serier[0].punkter[0].x = '<y>';
    if (form === 'stigning') k.serier[1].punkter[0].x = '<y>';
    assert.ok(!/<[xy]>/.test(FORMER[form].tegn(k).svg));
  });
}
test('kuler: boncuk değeri en çok 16 boncuk verir', () => { for (const m of [0.3, 1, 7, 16, 65.2, 99, 1234, 5e6]) assert.ok(m / kuleVerdi(m) <= 16 + 1e-9, String(m)); });
test('kuler: 40 değeri 5 birimlik 8 tam boncuktur, 12,5 iki tam bir yarım', () => {
  const s = tegnGraf(ORNEK.kuler).svg.split('data-i=');
  assert.equal((s[2].match(/<circle/g) ?? []).length, 8);
  assert.equal((s[1].match(/<circle/g) ?? []).length, 2);
  assert.equal((s[1].match(/<path/g) ?? []).length, 1);
});
test('plassering: en yüksek 1., boş değer sırasız, eşitler aynı sıra', () => assert.deepEqual(plasser([[5, 1], [5, null], [2, 3]]), [[1, 2], [1, null], [3, 1]]));
test('spre: aralık en az 15, sıra korunur, alan taşmaz', () => {
  const u = spre([100, 101, 102, 40], 20, 110);
  const s = [...u].sort((a, b) => a - b);
  for (let i = 1; i < s.length; i++) assert.ok(s[i] - s[i - 1] >= 15 - 1e-9);
  assert.ok(s.at(-1) <= 110 && s[0] >= 20 && u[3] < u[0] && u[0] < u[1] && u[1] < u[2]);
});
test('şema: yanlış veri reddedilir', () => {
  assert.ok(validerGraf({ ...ORNEK.stigning, serier: uc }).length);
  assert.ok(validerGraf({ ...ORNEK.sesong, serier: [uc[0]] }).length);
  assert.ok(validerGraf({ ...ORNEK.kuler, serier: [{ navn: 'a', punkter: p({ a: -1 }) }] }).length);
  assert.ok(validerGraf({ ...ORNEK.andelsstripe, serier: [{ navn: 'a', punkter: p({ a: 0 }) }] }).length);
});
test('linje: olay notu ve kareli nokta', () => {
  const d = { ...K, form: 'linje', serier: [{ navn: 'A', punkter: p({ 2020: 1, 2021: 3, 2022: 2 }) }] };
  const s = tegnGraf({ ...d, valg: { merke: 'kare' }, merknader: [{ type: 'hendelse', x: '2021', tekst: 'Tepe <1>' }] }).svg;
  assert.equal((s.match(/class="g-merke"/g) ?? []).length, 3);
  assert.match(s, /Tepe &lt;1&gt;/);
  assert.ok(!/g-merke|g-hendelse/.test(tegnGraf(d).svg));
});
test('minitabell: tek seri çubuksuz iki sütun, üç seri reddedilir', () => {
  const d = { ...K, form: 'minitabell', serier: [{ navn: 'Süre', punkter: p({ a: 60, b: 48 }) }] };
  assert.deepEqual(validerGraf(d), []);
  const t = tegnGraf(d);
  assert.equal(t.tabell.kolonner.length, 2);
  assert.ok(!/g-f-(su|bar)|undefined|NaN/.test(t.svg + JSON.stringify(t.punkter)));
  assert.ok(validerGraf({ ...d, serier: [d.serier[0], d.serier[0], d.serier[0]] }).length);
});
