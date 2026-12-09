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
