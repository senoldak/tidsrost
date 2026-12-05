import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OKONOMI_TEMAER, okonomiRader, radBolig, radBoliglan, radRente, radStrom, radValuta, radKi } from './okonomi-tall.ts';

test('okonomiRader gir de fem nå-radene i fast rekkefølge', () => {
  assert.deepEqual(
    okonomiRader().map((r) => r.url),
    ['/styringsrenten/', '/prisstigning/', '/boligpriser/', '/arbeidsledighet/', '/valutakurser/'],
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

test('radValuta viser euro i kroner med Norges Banks dato', () => {
  const rad = radValuta({ sisteDato: '2026-12-04', kurser: [{ kode: 'EUR', kurs: 10.7485 }] });
  assert.equal(rad.verdi, '10,75 kr');
  assert.equal(rad.tekst, 'Én euro i norske kroner, Norges Banks kurs 4. desember 2026.');
  assert.equal(rad.kilde, 'Norges Bank');
});

test('radValuta viser – når euro mangler', () => {
  assert.equal(radValuta({ sisteDato: '2026-12-04', kurser: [] }).verdi, '–');
});

test('radBoliglan viser snittrenten på nye boliglån med måned', () => {
  const rad = radBoliglan({ rente: 5.39, sisteMaaned: '2026-10' });
  assert.equal(rad.url, '/boliglansrente/');
  assert.equal(rad.verdi, '5,39 %');
  assert.equal(rad.tekst, 'Gjennomsnittsrenten på nye boliglån til husholdninger, oktober 2026.');
});

test('radBoliglan er ikke med i økonomiblokken (maks fem rader)', () => {
  assert.ok(!okonomiRader().some((r) => r.url === '/boliglansrente/'));
});

test('radStrom viser snittprisen i øre med kvartal', () => {
  const rad = radStrom({ iAlt: 201.6, sisteKvartal: '2026K3' });
  assert.equal(rad.url, '/strompris/');
  assert.equal(rad.verdi, '201,6 øre');
  assert.equal(rad.tekst, 'Strøm og nettleie med avgifter per kWh for husholdninger, snitt for 3. kvartal 2026.');
});

test('hver rad har en kort kilde- og periodelinje for telefon', () => {
  assert.deepEqual(
    okonomiRader().map((r) => typeof r.kort === 'string' && r.kort.length > 0),
    [true, true, true, true, true],
  );
  assert.equal(radBolig({ sisteKvartal: '2026K3', regioner: [] }).kort, 'SSB · siste år, 3. kvartal 2026');
  assert.equal(radRente({ rente: 4.5, gjeldendeFra: '2026-09-25' }).kort, 'Norges Bank · fra 25. september 2026');
});

test('radValuta bruker eurokursens egen dato og sier at det er euro', () => {
  const rad = radValuta({ sisteDato: '2026-12-07', kurser: [{ kode: 'EUR', kurs: 10.7485, dato: '2026-12-04' }] });
  assert.equal(rad.tekst, 'Én euro i norske kroner, Norges Banks kurs 4. desember 2026.');
  assert.equal(rad.kort, 'Norges Bank · 1 euro, 4. desember 2026');
});

test('radKi: andel, år og kort kildelinje', () => {
  const r = radKi({ andel: 69, sisteAar: '2026' });
  assert.equal(r.url, '/kunstig-intelligens-i-norge/');
  assert.equal(r.verdi, '69 %');
  assert.equal(r.tekst, 'Andel 16–79 år som har brukt generative KI-verktøy siste tre måneder, 2026.');
  assert.equal(r.kort, 'SSB · 16–79 år, 2026');
  assert.equal(r.gruppe, 'teknologi');
});

test('radKi: uten andel vises tankestrek', () => {
  assert.equal(radKi({ andel: null, sisteAar: '2026' }).verdi, '–');
});
