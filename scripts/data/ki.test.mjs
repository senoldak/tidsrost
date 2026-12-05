import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EUROPA_LAND, eurostatUrl, hentEuropa, kiBefolkning, kiEuropa, kiForetak } from './ki.mjs';

// Küçük JSON-stat2 kurucusu (ssb-sider.test.mjs ile aynı): dims = [[ad, [[kod, etiket], ...]], ...]; deger(satır) → sayı ya da null.
function lag(dims, deger) {
  const id = dims.map(([ad]) => ad);
  const size = dims.map(([, k]) => k.length);
  const dimension = Object.fromEntries(
    dims.map(([ad, k]) => [ad, { category: { index: Object.fromEntries(k.map(([kod], i) => [kod, i])), label: Object.fromEntries(k) } }]),
  );
  const value = [];
  const rek = (d, rad) => {
    if (d === dims.length) return value.push(deger(rad));
    for (const [kod] of dims[d][1]) rek(d + 1, { ...rad, [dims[d][0]]: kod });
  };
  rek(0, {});
  return { class: 'dataset', updated: '2026-09-25T06:00:00Z', id, size, dimension, value };
}

const ALDER = ['16-24', '25-34', '35-44', '45-54', '55-64', '65-74', '75-79', '16-74', '16-79'].map((a) => [a, `${a} år`]);
const FORMAL = [
  ['BruktGenerativKI', 'Har brukt generativ KI verktøy'],
  ['BruktKIprivat', 'Privat formål'],
  ['BruktKIjobb', 'Jobb'],
  ['BruktKIutdanning', 'Utdanning'],
];
const TOTAL = { 2024: 36, 2025: 54, 2026: 69, 2027: 75 };

function befolkningJson({ aar = ['2024', '2025', '2026'], deger } = {}) {
  return lag(
    [
      ['Kjonn', [['0', 'Begge kjønn'], ['2', 'Kvinner'], ['1', 'Menn']]],
      ['Alder', ALDER],
      ['ContentsCode', FORMAL],
      ['Tid', aar.map((a) => [a, a])],
    ],
    deger ??
      ((r) => {
        const basis = TOTAL[r.Tid];
        if (r.Alder !== '16-79') return basis - ALDER.findIndex(([a]) => a === r.Alder);
        if (r.ContentsCode !== 'BruktGenerativKI') return basis - 10;
        return r.Kjonn === '0' ? basis : r.Kjonn === '2' ? basis - 2 : basis + 2;
      }),
  );
}

const NACE = [
  ['_T', 'I alt'],
  ['10-39', 'Industri'],
  ['41-43', 'Bygg og anlegg'],
  ['58-63', 'IT- og medieverksemd mv.'],
];
const SYSS = [['00', 'Alle sysselsette'], ['02', '10-19 sysselsette'], ['03', '20-49 sysselsette'], ['04', '50-99 sysselsette'], ['05', '100 sysselsette eller fleire']];
const TEKN = [['TekstAnalyse', 'Tekstanalyse'], ['MaskinLaering', 'Maskinlæring'], ['BrukarKunstigIntelli', 'Brukar ein eller fleire KI-teknologiar']];
const NACE_VERDI = { _T: 30, '10-39': 20, '41-43': 10, '58-63': 60 };

function foretakJson() {
  return lag(
    [['NACE2025', NACE], ['SyssGrpIKT', SYSS], ['ContentsCode', TEKN], ['Tid', [['2026', '2026']]]],
    (r) => {
      if (r.ContentsCode === 'BrukarKunstigIntelli') return NACE_VERDI[r.NACE2025] + Number(r.SyssGrpIKT);
      return r.ContentsCode === 'TekstAnalyse' ? 8 : 15;
    },
  );
}

// Eurostat JSON-stat 2.0: seyrek value nesnesi.
function eurostatJson({ utelat = [] } = {}) {
  const geo = ['EU27_2020', 'DK', 'SE', 'NO'];
  const tid = ['2021', '2023', '2024', '2025'];
  const verdier = {
    EU27_2020: [7.65, 8.06, 13.48, 19.95],
    DK: [23.89, 15.17, 27.58, 42.03],
    SE: [9.92, 10.37, 25.09, 35.04],
    NO: [10.82, 9.17, 20.77, 28.89],
  };
  const value = {};
  geo.forEach((g, gi) =>
    tid.forEach((t, ti) => {
      if (!utelat.includes(g)) value[String(gi * tid.length + ti)] = verdier[g][ti];
    }),
  );
  const kat = (liste) => ({ category: { index: Object.fromEntries(liste.map((k, i) => [k, i])), label: Object.fromEntries(liste.map((k) => [k, k])) } });
  return {
    class: 'dataset',
    updated: '2026-02-02T23:00:00+0100',
    id: ['freq', 'size_emp', 'indic_is', 'unit', 'geo', 'time'],
    size: [1, 1, 1, 1, geo.length, tid.length],
    dimension: { freq: kat(['A']), size_emp: kat(['GE10']), indic_is: kat(['E_AI_TANY']), unit: kat(['PC_ENT']), geo: kat(geo), time: kat(tid) },
    value,
  };
}

test('kiBefolkning: siste år, forrige år og aldersgrupper', () => {
  const b = kiBefolkning(befolkningJson());
  assert.equal(b.sisteAar, '2026');
  assert.equal(b.andel, 69);
  assert.deepEqual(b.forrige, { aar: '2025', andel: 54 });
  assert.deepEqual(b.serie.map((p) => p.andel), [36, 54, 69]);
  assert.deepEqual(b.alder.map((a) => a.gruppe), ['16-24', '25-34', '35-44', '45-54', '55-64', '65-74', '75-79']);
  assert.equal(b.alder[0].andel, 69);
  assert.equal(b.alder[0].navn, '16-24 år');
  assert.deepEqual(b.formal, { privat: 59, jobb: 59, utdanning: 59 });
  assert.equal(b.kvinner, 67);
  assert.equal(b.menn, 71);
  assert.equal(b.oppdatert, '2026-09-25T06:00:00Z');
});

test('kiBefolkning: null fra SSB blir null, ikke 0', () => {
  const b = kiBefolkning(befolkningJson({ deger: (r) => (r.Alder === '75-79' ? null : 50) }));
  assert.equal(b.alder[6].andel, null);
  assert.equal(b.andel, 50);
});

test('kiBefolkning: nytt år flytter sisteAar', () => {
  const b = kiBefolkning(befolkningJson({ aar: ['2024', '2025', '2026', '2027'] }));
  assert.equal(b.sisteAar, '2027');
  assert.deepEqual(b.forrige, { aar: '2026', andel: 69 });
});

test('kiBefolkning: uten forrige år er forrige null', () => {
  const b = kiBefolkning(befolkningJson({ aar: ['2024'] }));
  assert.equal(b.forrige, null);
});

test('kiForetak: I alt, næringer sortert, størrelse i tabellrekkefølge', () => {
  const f = kiForetak(foretakJson());
  assert.equal(f.aar, '2026');
  assert.equal(f.andel, 30);
  assert.deepEqual(f.naering.map((n) => n.kode), ['58-63', '10-39', '41-43']);
  assert.ok(!f.naering.some((n) => n.kode === '_T'));
  assert.equal(f.naering[0].navn, 'IT- og medievirksomhet mv.');
  assert.deepEqual(f.storrelse.map((s) => s.kode), ['02', '03', '04', '05']);
  assert.equal(f.storrelse[0].andel, 32);
  assert.deepEqual(f.teknologier.map((t) => t.kode), ['MaskinLaering', 'TekstAnalyse']);
  assert.ok(!f.teknologier.some((t) => t.kode === 'BrukarKunstigIntelli'));
});

test('kiEuropa: siste år med norsk verdi, land i fast rekkefølge', () => {
  const e = kiEuropa(eurostatJson());
  assert.equal(e.sisteAar, '2025');
  assert.deepEqual(e.land.map((l) => l.kode), ['NO', 'SE', 'DK', 'EU27_2020']);
  assert.deepEqual(e.land.map((l) => l.navn), ['Norge', 'Sverige', 'Danmark', 'EU']);
  assert.equal(e.land[0].andel, 28.89);
  assert.deepEqual(e.norgeSerie, [
    { aar: '2021', andel: 10.82 },
    { aar: '2023', andel: 9.17 },
    { aar: '2024', andel: 20.77 },
    { aar: '2025', andel: 28.89 },
  ]);
});

test('kiEuropa: uten norsk verdi gir null', () => {
  assert.equal(kiEuropa(eurostatJson({ utelat: ['NO'] })), null);
});

test('kiEuropa: mangler et land, hoppes det over', () => {
  const e = kiEuropa(eurostatJson({ utelat: ['DK'] }));
  assert.deepEqual(e.land.map((l) => l.kode), ['NO', 'SE', 'EU27_2020']);
});

test('eurostatUrl ber om GE10, PC_ENT og E_AI_TANY for fire land', () => {
  const url = eurostatUrl();
  assert.match(url, /^https:\/\/ec\.europa\.eu\/eurostat\/api\/dissemination\/statistics\/1\.0\/data\/isoc_eb_ai\?/);
  for (const del of ['size_emp=GE10', 'unit=PC_ENT', 'indic_is=E_AI_TANY']) assert.ok(url.includes(del), del);
  for (const g of EUROPA_LAND) assert.ok(url.includes(`geo=${g}`), g);
});

test('kiForetak: bokmålsnavn for næring, størrelse og teknologi, SSB-navn for ukjent kode', () => {
  const f = kiForetak(foretakJson());
  assert.equal(f.naering.find((n) => n.kode === '58-63').navn, 'IT- og medievirksomhet mv.');
  assert.equal(f.naering.find((n) => n.kode === '41-43').navn, 'Bygg og anlegg');
  assert.equal(f.storrelse[0].navn, '10–19 sysselsatte');
  assert.equal(f.storrelse[3].navn, '100 sysselsatte eller flere');
  assert.equal(f.teknologier.find((t) => t.kode === 'TekstAnalyse').navn, 'Tekstanalyse');
  const ukjent = foretakJson();
  ukjent.dimension.NACE2025.category.index = { _T: 0, X1: 1, '41-43': 2, '58-63': 3 };
  ukjent.dimension.NACE2025.category.label = { _T: 'I alt', X1: 'Ukjent næring', '41-43': 'B', '58-63': 'C' };
  assert.ok(kiForetak(ukjent).naering.some((n) => n.kode === 'X1' && n.navn === 'Ukjent næring'));
});

test('kiForetak: industri-navnet beholder hele SSB-dekningen', () => {
  const f = kiForetak(foretakJson());
  assert.equal(f.naering.find((n) => n.kode === '10-39').navn, 'Industri, kraft- og vannforsyning, avløp, renovasjon og opprydding');
});

test('kiBefolkning: kaster når hovedtallet mangler (f.eks. omdøpt kode)', () => {
  assert.throws(() => kiBefolkning(befolkningJson({ deger: () => null })), /14365/);
});

test('kiBefolkning: kaster ved verdi utenfor 0–100', () => {
  assert.throws(() => kiBefolkning(befolkningJson({ deger: () => 150 })), /14365/);
});

test('kiForetak: kaster når hovedtallet eller næringene mangler', () => {
  const uten = foretakJson();
  uten.value = uten.value.map(() => null);
  assert.throws(() => kiForetak(uten), /14942/);
});

test('hentEuropa: feil hos Eurostat beholder forrige europa', async () => {
  const gammel = { europa: { sisteAar: '2025', land: [{ kode: 'NO', navn: 'Norge', andel: 28.89 }], norgeSerie: [] } };
  const feil = async () => { throw new Error('timeout'); };
  assert.deepEqual(await hentEuropa(feil, gammel), gammel.europa);
  assert.equal(await hentEuropa(feil, undefined), null);
  assert.equal((await hentEuropa(async () => eurostatJson(), gammel)).sisteAar, '2025');
});
