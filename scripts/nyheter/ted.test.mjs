import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CPV_GRUPPER, cpvOmrade } from './kilder/cpv-nb.mjs';

test('CPV: alle 45 hovedgrupper har navn', () => {
  assert.equal(Object.keys(CPV_GRUPPER).length, 45);
  for (const v of Object.values(CPV_GRUPPER)) assert.ok(v.trim().length > 2);
});

test('CPV: kode slås opp på de to første sifrene', () => {
  assert.equal(cpvOmrade('45233120'), CPV_GRUPPER['45']);
  assert.equal(cpvOmrade('99999999'), 'Annet');
  assert.equal(cpvOmrade(undefined), 'Annet');
});

// ── Görev 2: çekme ve normalleştirme ────────────────────────────────────
import { lesKunngjoring, hentPeriode } from './kilder/ted.mjs';

// TED Search API v3 kaydının biçimi (buyer-country=NOR yoklaması, 9 Aralık 2026; bağlantılar kısaltıldı).
const RAW = (ekstra = {}) => ({
  'publication-number': '831923-2026',
  'publication-date': '2026-12-01+01:00',
  'notice-type': 'can-standard',
  'buyer-name': { eng: ['Integrerings- og mangfoldsdirektoratet (IMDi)'] },
  'buyer-city': { mul: ['OSLO'] },
  'winner-name': { eng: ['Lime Technologies Norway AS'] },
  'classification-cpv': ['48000000', '48000000'],
  'estimated-value-lot': ['10000000'],
  'total-value': 10000000,
  'total-value-cur': ['NOK'],
  links: { html: { ENG: 'https://ted.europa.eu/en/notice/-/detail/831923-2026' } },
  ...ekstra,
});

test('tildeling leses med kjøper, vinner, område og NOK-verdi', () => {
  const k = lesKunngjoring(RAW());
  assert.equal(k.nr, '831923-2026');
  assert.equal(k.type, 'tildeling');
  assert.equal(k.kjoper, 'Integrerings- og mangfoldsdirektoratet (IMDi)');
  assert.equal(k.vinner, 'Lime Technologies Norway AS');
  assert.equal(k.by, 'OSLO');
  assert.equal(k.omrade, cpvOmrade('48000000'));
  assert.equal(k.verdiNok, 10_000_000);
  assert.equal(k.url, 'https://ted.europa.eu/en/notice/-/detail/831923-2026');
});

test('utlysning uten vinner og verdi', () => {
  const k = lesKunngjoring(RAW({ 'notice-type': 'cn-standard', 'winner-name': undefined, 'total-value': undefined, 'total-value-cur': undefined }));
  assert.equal(k.type, 'utlysning');
  assert.equal(k.vinner, null);
  assert.equal(k.verdiNok, null);
});

test('NOK dışı değer toplanmaz', () => assert.equal(lesKunngjoring(RAW({ 'total-value-cur': ['EUR'] })).verdiNok, null));

test('can-modif sayılmaz', () => {
  assert.equal(lesKunngjoring(RAW({ 'notice-type': 'can-modif' })).type, null);
  assert.equal(lesKunngjoring(RAW({ 'notice-type': 'pin-only' })).type, null);
});

test('dato er Oslo-dato', () => {
  const k = lesKunngjoring(RAW({ 'publication-date': '2026-12-06+01:00' }));
  assert.equal(k.dato, '2026-12-06');
  assert.ok(k.tid instanceof Date);
});

const svar = (notices, ok = true, status = 200) => ({ ok, status, json: async () => ({ notices, totalNoticeCount: 253 }) });

test('hentPeriode blar til siste side', async () => {
  const kropper = [];
  const sider = [Array.from({ length: 250 }, (_, i) => RAW({ 'publication-number': `${i}-2026` })), [RAW(), RAW(), RAW()]];
  const hent = async (url, init) => {
    kropper.push(JSON.parse(init.body));
    assert.equal(init.method, 'POST');
    return svar(sider[kropper.length - 1]);
  };
  const liste = await hentPeriode('2026-11-30', '2026-12-06', { hent });
  assert.equal(liste.length, 253);
  assert.equal(kropper.length, 2);
  assert.equal(kropper[0].limit, 250);
  assert.equal(kropper[1].page, 2);
  assert.match(kropper[0].query, /buyer-country=NOR AND publication-date>=20261130 AND publication-date<=20261206/);
});

test('sayfa hatası tüm sonucu düşürür', async () => {
  let n = 0;
  const hent = async () => (++n === 1 ? svar(Array.from({ length: 250 }, () => RAW())) : svar([], false, 500));
  await assert.rejects(hentPeriode('2026-11-30', '2026-12-06', { hent }));
});

// ── Görev 3: haftalık özet ──────────────────────────────────────────────
import { forrigeUke, ukeSak, kroner, MIN_KUNNGJORINGER } from './kilder/ted.mjs';

const K = (o) => ({ nr: 'x', dato: '2026-12-02', type: 'utlysning', kjoper: 'Oslo kommune', by: 'Oslo', vinner: null,
  omrade: 'Bygge- og anleggsarbeid', verdiNok: null, url: 'https://ted.europa.eu/en/notice/-/detail/x', ...o });
const UKE49 = { fra: '2026-11-30', til: '2026-12-06', uke: '2026-W49' };

test('forrigeUke: onsdag 9. desember 2026 gir uke 49 (30. nov–6. des)', () => {
  assert.deepEqual(forrigeUke(new Date('2026-12-09T10:00:00Z')), UKE49);
});

test('hafta Oslo saatine göre', () => {
  // Søndag 23.30 UTC er mandag 00.30 i Oslo: forrige uke er da uke 49.
  assert.deepEqual(forrigeUke(new Date('2026-12-06T23:30:00Z')), UKE49);
  const liste = [...Array.from({ length: MIN_KUNNGJORINGER }, () => K()), K({ dato: '2026-12-06', nr: 'inne' }), K({ dato: '2026-12-07', nr: 'ute' })];
  const sak = ukeSak(liste, UKE49);
  assert.equal(sak.antall.utlysninger, MIN_KUNNGJORINGER + 1);
});

test('az ilanlı hafta haber üretmez', () => {
  assert.equal(MIN_KUNNGJORINGER, 20);
  assert.equal(ukeSak(Array.from({ length: 19 }, () => K()), UKE49), null);
});

const UKELISTE = [
  ...Array.from({ length: 25 }, (_, i) => K({ nr: `u${i}`, omrade: i < 12 ? 'Bygge- og anleggsarbeid' : i < 20 ? 'IT-tjenester' : 'Transporttjenester' })),
  K({ type: 'tildeling', nr: 't1', verdiNok: 45_000_000, kjoper: 'Rogaland fylkeskommune', vinner: 'Konsulent AS' }),
  K({ type: 'tildeling', nr: 't2', verdiNok: 2_000_000_000, kjoper: 'Statens vegvesen', vinner: 'Bygg | Anlegg AS' }),
  K({ type: 'tildeling', nr: 't3', verdiNok: 10_000_000, vinner: 'Lime AS' }),
  K({ type: 'tildeling', nr: 't4', verdiNok: 3_000_000, vinner: 'Skadedyr AS' }),
  K({ type: 'tildeling', nr: 't5', verdiNok: null, vinner: 'Euro AS' }),
  K({ type: 'tildeling', nr: 't6', verdiNok: null, vinner: 'Uten verdi AS' }),
  K({ type: null, nr: 'endring' }),
];

test('özet: sayı, toplam ve ilk 5 tablo', async () => {
  const sak = ukeSak(UKELISTE, UKE49);
  assert.equal(sak.id, 'ted:uke:2026-W49');
  const a = await sak.lag();
  assert.equal(a.title, '25 offentlige anbud lyst ut i uke 49');
  assert.equal(a.category, 'okonomi');
  assert.equal(a.produksjon, 'automatisk');
  assert.match(a.body, /\b25\b/);
  assert.match(a.body, /4 av 6/);
  assert.match(a.body, /2,06 milliarder kroner/);
  const rader = a.body.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Oppdragsgiver'));
  assert.equal(rader.length, 4, 'bare tildelinger med oppgitt NOK-verdi');
  assert.match(rader[0], /Statens vegvesen/);
  assert.ok(!rader[0].includes('Bygg | Anlegg'), 'loddrett strek i navn ødelegger ikke tabellen');
  assert.match(a.body, /bygge- og anleggsarbeid, IT-tjenester og transporttjenester/);
  assert.equal(a.kilde.navn, 'TED (EUs kunngjøringsdatabase)');
});

test('beløp formateres på bokmål', () => {
  assert.equal(kroner(1_250_000_000), '1,25 milliarder kroner');
  assert.equal(kroner(1_000_000_000), '1 milliard kroner');
  assert.equal(kroner(45_000_000), '45 millioner kroner');
  assert.equal(kroner(2_500_000), '2,5 millioner kroner');
  assert.equal(kroner(850_000), '850 000 kroner');
});

test('kapsam notu her zaman var', async () => {
  const a = await ukeSak(UKELISTE, UKE49).lag();
  assert.match(a.body, /Doffin/);
  assert.match(a.body, /rammeavtaler/);
});

test('forrigeUke over årsskiftet: 2026 har 53 uker', () => {
  assert.deepEqual(forrigeUke(new Date('2027-01-05T10:00:00Z')), { fra: '2026-12-28', til: '2027-01-03', uke: '2026-W53' });
  assert.equal(forrigeUke(new Date('2027-01-12T10:00:00Z')).uke, '2027-W01');
});

// ── Görev 4: büyük sözleşme ─────────────────────────────────────────────
import { storeKontrakter, STOR_KONTRAKT_NOK } from './kilder/ted.mjs';

const NA = new Date('2026-12-09T10:00:00Z');
const STOR = (o) => K({ type: 'tildeling', nr: '840001-2026', dato: '2026-12-08', verdiNok: 2_500_000_000, kjoper: 'Statens vegvesen',
  vinner: 'Anlegg AS', by: 'Bergen', url: 'https://ted.europa.eu/en/notice/-/detail/840001-2026', ...o });

test('eşik altı haber üretmez', () => {
  assert.equal(STOR_KONTRAKT_NOK, 1_000_000_000);
  assert.deepEqual(storeKontrakter([STOR({ verdiNok: 999_999_999 })], NA), []);
});

test('eşik üstü tek haber, id ilan numarasından', async () => {
  const [sak, ...rest] = storeKontrakter([STOR(), STOR({ verdiNok: 5_000_000 })], NA);
  assert.equal(rest.length, 0);
  assert.equal(sak.id, 'ted:kontrakt:840001-2026');
  const a = await sak.lag();
  assert.equal(a.title, 'Statens vegvesen tildeler kontrakt på 2,5 milliarder kroner');
  assert.match(a.body, /Anlegg AS/);
  assert.match(a.body, /Bergen/);
  assert.match(a.body, /840001-2026/);
  assert.match(a.body, /Doffin/);
  assert.equal(a.kilde.url, 'https://ted.europa.eu/en/notice/-/detail/840001-2026');
  assert.equal(a.category, 'okonomi');
});

test('3 günden eski ilan haber üretmez', () => assert.deepEqual(storeKontrakter([STOR({ dato: '2026-12-05' })], NA), []));

test('utlysning büyük olsa da haber üretmez', () => assert.deepEqual(storeKontrakter([STOR({ type: 'utlysning' })], NA), []));

// ── Görev 5: kaynak ─────────────────────────────────────────────────────
import ted, { hentSaker } from './kilder/ted.mjs';

const fanger = () => {
  const sporringer = [];
  const hent = async (url, init) => { sporringer.push(JSON.parse(init.body).query); return svar([]); };
  return { sporringer, hent };
};

test('mandag: én henting dekker forrige uke og de siste tre dagene', async () => {
  const { sporringer, hent } = fanger();
  await hentSaker(new Date('2026-12-07T08:00:00Z'), { hent });
  assert.equal(sporringer.length, 1);
  assert.match(sporringer[0], /publication-date>=20261130 AND publication-date<=20261207/);
});

test('fredag: bare de siste tre dagene', async () => {
  const { sporringer, hent } = fanger();
  await hentSaker(new Date('2026-12-11T08:00:00Z'), { hent });
  assert.equal(sporringer.length, 1);
  assert.match(sporringer[0], /publication-date>=20261208 AND publication-date<=20261211/);
});

test('kilden heter ted', () => assert.equal(ted.navn, 'ted'));
