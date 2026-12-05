import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VALUTAER, ukeSlutt, valutaUrl, valutakurser } from './valuta.mjs';

// Gerçek Norges Bank EXR yanıtından kesit (her para biriminden Aralık 2025 başı ve Aralık 2026 başı).
const utdrag = readFileSync(new URL('./fixtures/exr-utdrag.csv', import.meta.url), 'utf8');
const HODE = utdrag.split(/\r?\n/)[0];

// Gerçek sütun düzeninde küçük bir CSV kurar: [valuta, dato, verdi, unitMult].
const lagCsv = (rader) =>
  [HODE, ...rader.map(([kode, dato, verdi, mult]) => `B;Business;${kode};x;NOK;Norwegian krone;SP;Spot;2;false;${mult};x;C;x;${dato};${verdi}`)].join('\n');

const kurs = (v, kode) => v.kurser.find((k) => k.kode === kode);

test('valutakurser leser alle fem valutaene med siste dato', () => {
  const v = valutakurser(utdrag);
  assert.deepEqual(v.kurser.map((k) => k.kode).sort(), ['DKK', 'EUR', 'GBP', 'SEK', 'USD']);
  assert.equal(v.sisteDato, '2026-12-04');
  assert.equal(kurs(v, 'EUR').kurs, 10.7485);
});

test('valutakurser beholder enhet 100 for SEK og DKK', () => {
  const v = valutakurser(utdrag);
  assert.equal(kurs(v, 'SEK').enhet, 100);
  assert.equal(kurs(v, 'DKK').enhet, 100);
  assert.equal(kurs(v, 'EUR').enhet, 1);
});

test('valutakurser: endring regnes mot forrige observasjon, ikke forrige kalenderdag', () => {
  const v = valutakurser(utdrag);
  assert.equal(kurs(v, 'EUR').forrigeDato, '2026-12-03');
  assert.equal(kurs(v, 'EUR').forrigeKurs, 10.677);
  const helg = valutakurser(lagCsv([['EUR', '2026-12-04', '11.70', '0'], ['EUR', '2026-12-07', '11.80', '0']]), ['EUR']);
  assert.equal(kurs(helg, 'EUR').forrigeDato, '2026-12-04');
  assert.equal(kurs(helg, 'EUR').forrigeKurs, 11.7);
});

test('valutakurser: årsendring mot nærmeste observasjon ett år tilbake eller tidligere', () => {
  const eur = kurs(valutakurser(utdrag), 'EUR');
  // 2026-12-04 − 365 dager = 2025-12-04; nærmeste før er 2025-12-02 (11,789).
  assert.equal(Math.round(eur.endringAarProsent * 100) / 100, -8.83);
});

test('valutakurser: endringAarProsent er null når serien er kortere enn ett år', () => {
  const v = valutakurser(lagCsv([['EUR', '2026-12-04', '11.70', '0'], ['EUR', '2026-12-07', '11.80', '0']]), ['EUR']);
  assert.equal(kurs(v, 'EUR').endringAarProsent, null);
});

test('valutakurser gir serie per valuta, eldst først', () => {
  const s = valutakurser(utdrag).serie.SEK;
  assert.equal(s[0].dato, '2025-12-01');
  assert.equal(s.at(-1).kurs, 95.66);
});

test('valutakurser kaster feil på tomt eller ukjent svar', () => {
  assert.throws(() => valutakurser(''));
  assert.throws(() => valutakurser('foo;bar\n1;2'));
});

test('valutakurser hopper over urimelige verdier og kaster feil hvis en valuta mangler helt', () => {
  const v = valutakurser(lagCsv([['EUR', '2026-12-03', '-1', '0'], ['EUR', '2026-12-04', '11.7', '0']]), ['EUR']);
  assert.equal(v.serie.EUR.length, 1);
  assert.throws(() => valutakurser(lagCsv([['EUR', '2026-12-04', '11.7', '0']]), ['EUR', 'USD']), /USD/);
});

test('valutaUrl ber om de fem valutaene ett år tilbake som CSV', () => {
  assert.deepEqual(VALUTAER, ['EUR', 'USD', 'SEK', 'DKK', 'GBP']);
  assert.equal(
    valutaUrl(new Date('2026-12-05T10:00:00Z')),
    'https://data.norges-bank.no/api/data/EXR/B.EUR+USD+SEK+DKK+GBP.NOK.SP?startPeriod=2025-11-01&format=csv&locale=en',
  );
});

test('ukeSlutt beholder siste observasjon i hver uke (mandag–søndag), eldst først', () => {
  const s = [
    { dato: '2026-11-23', kurs: 1 }, // mandag
    { dato: '2026-11-27', kurs: 2 }, // fredag
    { dato: '2026-11-30', kurs: 3 }, // mandag
    { dato: '2026-12-02', kurs: 4 }, // onsdag (siste i serien)
  ];
  assert.deepEqual(ukeSlutt(s).map((o) => o.kurs), [2, 4]);
  assert.deepEqual(ukeSlutt([]), []);
});
