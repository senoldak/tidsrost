import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENTER, erEgenTekst, stegFor, faktalinje, ikkeLestAvMenneske } from './redaksjon.mjs';

const seks = ['a', 'b', 'c', 'd', 'e', 'f'].map((x) => ({ navn: `Avis ${x}`, url: `https://${x}.example/` }));

test('AGENTER: alle 21 id-er med navn, rolle, utseende og ki-flagg', () => {
  const ider = ['sigrid', 'vidar', 'ingrid', 'leif', 'kari', 'tor', 'dina', 'astrid', 'bjorn', 'elin', 'fredrik', 'grete', 'henrik', 'silje', 'jonas', 'marte', 'oskar', 'liv', 'ola', 'nils', 'senol'];
  assert.deepEqual(Object.keys(AGENTER).sort(), [...ider].sort());
  for (const a of Object.values(AGENTER)) {
    assert.ok(a.navn && a.rolle && a.u?.sacRenk && a.u?.ten && typeof a.ki === 'boolean');
  }
  assert.equal(AGENTER.leif.rolle, 'Vaktsjef');
  assert.equal(AGENTER.senol.ki, false);
  assert.equal(AGENTER.sigrid.ki, true);
});

test('stegFor: antall trinn per type', () => {
  assert.equal(stegFor({ produksjon: 'ki-medier', kilder: seks, nyhetsverdi: 75 }).length, 7);
  assert.equal(stegFor({ produksjon: 'ki-kontrollert', kilder: seks.slice(0, 1) }).length, 7);
  assert.equal(stegFor({ produksjon: 'automatisk', kilder: seks.slice(0, 1) }).length, 4);
  assert.equal(stegFor({ produksjon: 'ki-automatisk', kilder: seks.slice(0, 1) }).length, 4);
  assert.equal(stegFor({ produksjon: 'ki-redigert', author: 'tidsrøst' }).length, 10);
  assert.equal(stegFor({ produksjon: 'ki-redigert', author: 'Şenol Dak', sjanger: 'forklart' }).length, 3);
  assert.equal(stegFor({ produksjon: 'manuell' }), null);
  assert.equal(stegFor({}), null);
  assert.equal(stegFor(undefined), null);
});

test('stegFor: ki-medier tekster som i eksempelet', () => {
  const s = stegFor({ produksjon: 'ki-medier', kilder: seks, nyhetsverdi: 75 });
  assert.deepEqual(s.map((x) => x.id), ['sigrid', 'vidar', 'ingrid', 'leif', 'kari', 'tor', 'dina']);
  assert.equal(s[0].tekst, 'Fant saken hos seks medier.');
  assert.equal(s[1].tekst, 'Ga den nyhetsverdi 75 av 100. Saker under 70 blir ikke skrevet.');
});

test('stegFor: ett medium og mange medier', () => {
  assert.equal(stegFor({ produksjon: 'ki-medier', kilder: seks.slice(0, 1) })[0].tekst, 'Fant saken hos ett medium.');
  const tolv = Array.from({ length: 12 }, (_, i) => ({ navn: `K${i}`, url: `https://k${i}.example/` }));
  assert.equal(stegFor({ produksjon: 'ki-medier', kilder: tolv })[0].tekst, 'Fant saken hos 12 medier.');
});

test('stegFor: Vidar uten tall når nyhetsverdi mangler', () => {
  const s = stegFor({ produksjon: 'ki-medier', kilder: seks });
  assert.equal(s[1].id, 'vidar');
  assert.equal(s[1].tekst, 'Vurderte om saken var viktig nok.');
  assert.doesNotMatch(s[1].tekst, /\d/);
});

test('stegFor: ki-kontrollert og automatisk nevner kilden', () => {
  const k = [{ navn: 'Politiet', url: 'https://politiet.example/' }];
  assert.equal(stegFor({ produksjon: 'ki-kontrollert', kilder: k })[0].tekst, 'Fant meldingen hos Politiet.');
  assert.equal(stegFor({ produksjon: 'automatisk', kilder: [{ navn: 'SSB', url: 'https://ssb.example/' }] })[0].tekst, 'Hentet tallene fra SSB.');
  assert.deepEqual(stegFor({ produksjon: 'automatisk', kilder: [] }).map((x) => x.id), ['sigrid', 'ingrid', 'kari', 'dina']);
});

test('stegFor: sjefens egen tekst går foran produksjon', () => {
  const s = stegFor({ produksjon: 'ki-redigert', author: 'Şenol Dak', sjanger: 'analyse' });
  assert.deepEqual(s.map((x) => x.id), ['senol', 'oskar', 'liv']);
  assert.equal(s[0].tekst, 'Skrev teksten og valgte tema, data og vinkling.');
});

test('stegFor: alle trinn-id-er finnes i registeret', () => {
  for (const sak of [
    { produksjon: 'ki-medier' }, { produksjon: 'ki-kontrollert' }, { produksjon: 'automatisk' },
    { produksjon: 'ki-redigert' }, { author: 'Şenol Dak', sjanger: 'forklart' },
  ]) for (const t of stegFor(sak)) assert.ok(AGENTER[t.id], t.id);
});

test('faktalinje: ki-medier, entall og manglende deler', () => {
  assert.deepEqual(faktalinje({ produksjon: 'ki-medier', kilder: seks, nyhetsverdi: 75 }), ['6 kilder', 'Nyhetsverdi 75/100']);
  assert.deepEqual(faktalinje({ produksjon: 'ki-medier', kilder: seks.slice(0, 1), nyhetsverdi: 80 })[0], '1 kilde');
  assert.deepEqual(faktalinje({ produksjon: 'ki-medier', kilder: seks }), ['6 kilder']);
  assert.deepEqual(faktalinje({ produksjon: 'ki-medier', nyhetsverdi: 72 }), ['Nyhetsverdi 72/100']);
  assert.deepEqual(faktalinje({ produksjon: 'ki-medier' }), []);
  for (const d of faktalinje({ produksjon: 'ki-medier', kilder: [] })) assert.doesNotMatch(d, /undefined|NaN|\b0 kilder/);
});

test('faktalinje: ki-kontrollert, automatisk, egen tekst, manuell', () => {
  assert.deepEqual(faktalinje({ produksjon: 'ki-kontrollert', kilder: seks.slice(0, 1) }), ['1 kilde']);
  assert.deepEqual(faktalinje({ produksjon: 'automatisk', kilder: [{ navn: 'SSB', url: 'https://ssb.example/' }] }), ['Automatisk fra SSB']);
  assert.deepEqual(faktalinje({ author: 'Şenol Dak', sjanger: 'forklart', produksjon: 'ki-redigert' }), ['Skrevet av Şenol Dak', 'Oversatt og språkvasket med KI']);
  assert.deepEqual(faktalinje({ produksjon: 'manuell' }), []);
  assert.deepEqual(faktalinje({}), []);
});

test('ikkeLestAvMenneske: bare automatiske saker', () => {
  assert.equal(ikkeLestAvMenneske({ produksjon: 'ki-medier' }), true);
  assert.equal(ikkeLestAvMenneske({ produksjon: 'automatisk' }), true);
  assert.equal(ikkeLestAvMenneske({ produksjon: 'manuell' }), false);
  assert.equal(ikkeLestAvMenneske({}), false);
  assert.equal(ikkeLestAvMenneske({ author: 'Şenol Dak', sjanger: 'forklart', produksjon: 'ki-redigert' }), false);
});

const SERIE = { produksjon: 'ki-redigert', sjanger: 'analyse', dizi: { kimlik: 'x-1', ad: 'Serie X', sira: 1 } };

test('stegFor: rapportserie har dizi-linjens elleve trinn i kjedens rekkefølge, uten temavalg', () => {
  const s = stegFor(SERIE);
  assert.deepEqual(s.map((x) => x.id), ['bjorn', 'elin', 'fredrik', 'grete', 'henrik', 'silje', 'leif', 'vidar', 'fredrik', 'jonas', 'marte']);
  assert.ok(!s.some((x) => x.id === 'astrid'));
  assert.match(s[0].tekst, /sidene i rapporten.*den aktuelle setningen eller tabellraden/);
  assert.match(s[1].tekst, /serieplanen.*Şenol Dak hadde godkjent planen\.$/);
  assert.match(s[3].tekst, /ut fra tallene i underlaget/);
  assert.match(s[10].tekst, /Şenol Dak leste saken og godkjente den for publisering\.$/);
  for (const t of s) {
    assert.ok(AGENTER[t.id], t.id);
    assert.doesNotMatch(t.tekst, /offentlige kilder|offisielle|offisiell|valgte tema|vinkel|vinkling|temaet/i);
  }
});

test('stegFor: rapportserie går foran Şenols egen tekst og sjefen skrives ikke som forfatter', () => {
  const s = stegFor({ ...SERIE, author: 'Şenol Dak' });
  assert.equal(s.length, 11);
  assert.equal(erEgenTekst({ ...SERIE, author: 'Şenol Dak' }), false);
  assert.ok(!s.some((x) => x.id === 'senol' || x.id === 'oskar' || x.id === 'liv'));
});

test('stegFor: kjede uten dizi og håndskrevet dizi-sak beholder dagens trinn', () => {
  assert.equal(stegFor({ produksjon: 'ki-redigert', author: 'tidsrøst', sjanger: 'analyse' }).length, 10);
  assert.equal(stegFor({ ...SERIE, produksjon: 'manuell' }), null);
  assert.deepEqual(stegFor({ ...SERIE, produksjon: 'ki-redigert', dizi: undefined }).map((x) => x.id)[0], 'astrid');
});

test('faktalinje og ikkeLestAvMenneske: rapportserie', () => {
  assert.deepEqual(faktalinje(SERIE), ['Tallene er kontrollert mot rapporten', 'Godkjent av Şenol Dak']);
  for (const d of faktalinje(SERIE)) assert.doesNotMatch(d, /offentlig|offisiell/i);
  assert.equal(ikkeLestAvMenneske(SERIE), false);
});
