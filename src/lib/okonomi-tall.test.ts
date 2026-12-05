import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OKONOMI_TEMAER, okonomiRader, radBolig, radRente } from './okonomi-tall.ts';

test('okonomiRader gir de fire nå-radene i fast rekkefølge', () => {
  assert.deepEqual(
    okonomiRader().map((r) => r.url),
    ['/styringsrenten/', '/prisstigning/', '/boligpriser/', '/arbeidsledighet/'],
  );
});

test('okonomiRader har aldri mer enn fem rader', () => {
  assert.ok(okonomiRader().length <= 5);
});

test('okonomiRader viser – når boligprisendringen mangler', () => {
  const rad = radBolig({ sisteKvartal: '2026K3', regioner: [{ kode: 'TOTAL', endringAar: null }] });
  assert.equal(rad.verdi, '–');
  assert.equal(rad.tekst, 'Endring i prisene på brukte boliger siste år, 3. kvartal 2026.');
});

test('radRente uten startdato faller tilbake til fast tekst', () => {
  assert.equal(radRente({ rente: 4, gjeldendeFra: null }).tekst, 'Norges Banks styringsrente.');
  assert.equal(radRente({ rente: 4, gjeldendeFra: null }).verdi, '4,00 %');
});

test('OKONOMI_TEMAER er de sju økonomitemaene', () => {
  assert.deepEqual(OKONOMI_TEMAER, ['norges-bank', 'oljefondet', 'ssb', 'finanstilsynet', 'skatteetaten', 'forbrukerradet', 'konkurransetilsynet']);
});
