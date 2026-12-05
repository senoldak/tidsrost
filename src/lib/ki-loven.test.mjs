import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TILLATTE_DOMENER, dagerSiden, datoTekstKi, sorteringsnokkel, validerKiLoven } from './ki-loven.mjs';

const eksempel = () => ({
  sistKontrollert: '2026-12-05',
  endret: '2026-12-05T20:00:00.000Z',
  hendelser: [
    { dato: '2025-06-30', tekst: 'Forslag til lov sendt på høring.', kilde: { navn: 'Datatilsynet', url: 'https://www.datatilsynet.no/x' } },
    { dato: '2025-09', tekst: 'Høringsfristen gikk ut.', kilde: { navn: 'Nkom', url: 'https://nkom.no/y' } },
    { dato: '2027', tekst: 'Lovforslag planlagt.', kilde: { navn: 'Nkom', url: 'https://nkom.no/z' }, plan: true },
  ],
});
const med = (kilde) => {
  const d = eksempel();
  d.hendelser[0].kilde = { ...d.hendelser[0].kilde, ...kilde };
  return d;
};

test('gyldig fil passerer', () => validerKiLoven(eksempel()));

test('url uten https feiler', () => assert.throws(() => validerKiLoven(med({ url: 'http://nkom.no/x' })), /https/));

test('domene utenfor listen feiler', () => assert.throws(() => validerKiLoven(med({ url: 'https://avis-a.example/x' })), /domene/));

test('domene som bare ender likt feiler', () => assert.throws(() => validerKiLoven(med({ url: 'https://falsknkom.no/x' })), /domene/));

test('underdomene av tillatt domene passerer', () => validerKiLoven(med({ url: 'https://www.regjeringen.no/no/x' })));

test('manglende tekst eller kilde feiler', () => {
  const d = eksempel();
  d.hendelser[1].tekst = '';
  assert.throws(() => validerKiLoven(d), /tekst/);
  const e = eksempel();
  delete e.hendelser[1].kilde;
  assert.throws(() => validerKiLoven(e), /kilde/);
});

test('usortert tidslinje feiler', () => {
  const d = eksempel();
  d.hendelser.reverse();
  assert.throws(() => validerKiLoven(d), /rekkefølge/);
});

test('ugyldig dato og sistKontrollert feiler', () => {
  const d = eksempel();
  d.hendelser[0].dato = '30.06.2025';
  assert.throws(() => validerKiLoven(d), /dato/);
  const e = eksempel();
  e.sistKontrollert = '2026-13-40';
  assert.throws(() => validerKiLoven(e), /sistKontrollert/);
  const f = eksempel();
  f.endret = 'i går';
  assert.throws(() => validerKiLoven(f), /endret/);
});

test('delvise datoer sorteres riktig', () => {
  assert.ok(sorteringsnokkel('2025-09') < sorteringsnokkel('2025-10-01'));
  assert.ok(sorteringsnokkel('2025-09') > sorteringsnokkel('2025-08-31'));
  assert.ok(sorteringsnokkel('2027') > sorteringsnokkel('2026-12-02'));
});

test('datoTekstKi skriver hele, måned og år', () => {
  assert.equal(datoTekstKi('2025-06-30'), '30. juni 2025');
  assert.equal(datoTekstKi('2025-09'), 'september 2025');
  assert.equal(datoTekstKi('2027'), '2027');
});

test('dagerSiden teller hele dager', () => {
  assert.equal(dagerSiden('2026-10-06', new Date('2026-12-05T12:00:00Z')), 60);
});

test('tillatte domener inneholder bare offentlige kilder', () => {
  for (const d of TILLATTE_DOMENER) assert.match(d, /\.(no|europa\.eu)$/);
});

test('den ekte filen er gyldig', () => {
  validerKiLoven(JSON.parse(readFileSync(new URL('../data/ki-loven.json', import.meta.url), 'utf8')));
});
