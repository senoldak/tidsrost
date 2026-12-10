import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import eurlex, { sorgu, lesSonuclar, belgeTekst } from './kilder/eurlex.mjs';
import { KILDER } from './kilder/liste.mjs';

const ekteFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = ekteFetch;
});

const RT = 'http://publications.europa.eu/resource/authority/resource-type/';
const rad = (celex, tur, baslik, girdi = '2026-10-20T09:00:00Z') => ({
  celex: { value: celex }, tur: { value: RT + tur }, baslik: { value: baslik }, girdi: { value: girdi },
});
const svar = (...r) => ({ results: { bindings: r } });
const AVTALE = 'Agreement between the European Union and the Kingdom of Norway laying down the rules for participation of the Kingdom of Norway in the GOVSATCOM component of the Union Secure Connectivity Programme';
const XHTML = { 'content-type': 'application/xhtml+xml;charset=UTF-8' };

test('sorgu: innføringsvindu, Norway/Norwegian i tittelen, ingen dokumentdato', () => {
  const q = sorgu('2026-12-07');
  assert.match(q, /"2026-12-07T00:00:00"\^\^xsd:dateTime/);
  assert.match(q, /CONTAINS\(STR\(\?baslik\), "Norway"\)/);
  assert.match(q, /CONTAINS\(STR\(\?baslik\), "Norwegian"\)/);
  assert.doesNotMatch(q, /work_date_document/);
});

test('lesSonuclar: rettsakter med, rettssaker, forslag og rettelser ut', () => {
  const k = lesSonuclar(svar(
    rad('22026A02323', 'AGREE_INTERNATION', AVTALE),
    rad('32026D2322', 'DEC', 'Council Decision (EU) 2026/2322 on the conclusion of the Agreement between the European Union and the Kingdom of Norway'),
    rad('E2026C1748', 'DEC', 'EFTA Surveillance Authority Decision No 064/2026/COL concerning an exemption from the CO2 tax on LPG and natural gas for undertakings in Norway'),
    rad('32026A04089', 'OPIN', 'Commission Opinion of 2 June 2026 on the necessity and proportionality of the reintroduction of border control by Norway'),
    rad('E2026C03564', 'ANNOUNC', 'Announcement from Norway concerning Directive 94/22/EC'),
    rad('E2026C06132', 'NOTICE', 'Measures adopted by Norway in accordance with Article 14(1) of Directive 2010/13/EU'),
    rad('62024TO0357(01)', 'ORDER', 'Rectification order. Opera Norway AS v European Commission.'),
    rad('62024TJ0357_RES', 'ABSTRACT_JUR', 'Judgment of the General Court. Opera Norway AS v European Commission.'),
    rad('52026PC0439', 'PROP_DEC_IMPL', 'Proposal for a COUNCIL IMPLEMENTING DECISION … contribution from Norway'),
    rad('52026AP0144', 'RES_LEGIS', 'EU-USA-Iceland-Norway Air Transport Agreement'),
    rad('32026D2322R(01)', 'DEC', 'Corrigendum to Council Decision (EU) 2026/2322 … Norway'),
    rad('32026D9999', 'DEC', 'Corrigendum to Council Decision (EU) 2026/9999 … Norway'),
  ));
  assert.deepEqual(k.map((x) => x.celex).sort(), ['22026A02323', '32026A04089', 'E2026C03564', 'E2026C06132', 'E2026C1748']); // 32026D2322 = avtalens inngåelse
  assert.deepEqual(k.find((x) => x.celex === '22026A02323'), { celex: '22026A02323', tur: 'AGREE_INTERNATION', baslik: AVTALE, girdi: '2026-10-20T09:00:00Z' });
});

test('lesSonuclar: samme CELEX én gang; ødelagt svar kaster', () => {
  assert.equal(lesSonuclar(svar(rad('22026A02323', 'AGREE_INTERNATION', AVTALE), rad('22026A02323', 'AGREE_INTERNATION', AVTALE))).length, 1);
  assert.throws(() => lesSonuclar({}), /EUR-Lex/);
});

function falskNett(rader) {
  const kall = [];
  globalThis.fetch = async (url) => {
    kall.push(String(url));
    return Response.json(svar(...rader));
  };
  return kall;
}

test('hent: sak med id eurlex:<CELEX> og tid = innføringsdato; SPARQL-vindu 3 dager', async () => {
  const girdi = new Date(Date.now() - 864e5).toISOString();
  const kall = falskNett([rad('22026A02323', 'AGREE_INTERNATION', AVTALE, girdi)]);
  const saker = await eurlex.hent();
  assert.equal(saker.length, 1);
  assert.equal(saker[0].id, 'eurlex:22026A02323');
  assert.deepEqual(saker[0].tid, new Date(girdi));
  assert.equal(eurlex.navn, 'eurlex');
  const fra = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  assert.match(new URL(kall[0]).searchParams.get('query'), new RegExp(`"${fra}T00:00:00"`));
});

test('hent: eldre enn 3 dager faller ut', async () => {
  falskNett([rad('22026A02323', 'AGREE_INTERNATION', AVTALE, new Date(Date.now() - 4 * 864e5).toISOString())]);
  assert.deepEqual(await eurlex.hent(), []);
});

test('belgeTekst: Cellar-adresse, engelsk, ren tekst kuttet ved 20 000 tegn', async () => {
  const kall = [];
  const getir = async (url, opts) => {
    kall.push({ url: String(url), opts });
    return new Response(`<html><body><p>${'The Kingdom of Norway shall participate. '.repeat(2500)}</p></body></html>`, { headers: XHTML });
  };
  const t = await belgeTekst('22026A02323', { getir });
  assert.equal(kall[0].url, 'http://publications.europa.eu/resource/celex/22026A02323');
  assert.equal(new Headers(kall[0].opts.headers).get('accept-language'), 'eng');
  assert.ok(t.length <= 20000 && t.length > 15000, `lengde ${t.length}`);
  assert.doesNotMatch(t, /<p>/);
});

test('belgeTekst: ikke-HTML, tom kropp og 404 kaster med CELEX', async () => {
  const prov = (res) => belgeTekst('22026A02323', { getir: async () => res() });
  await assert.rejects(prov(() => new Response('%PDF', { headers: { 'content-type': 'application/pdf' } })), /22026A02323/);
  await assert.rejects(prov(() => new Response('', { headers: XHTML })), /22026A02323/);
  await assert.rejects(prov(() => new Response('nei', { status: 404 })), /22026A02323.*404|404.*22026A02323/);
});

test('liste.mjs: eurlex er med i KILDER', () => {
  assert.ok(KILDER.some((k) => k.navn === 'eurlex'));
});

// ── Sluttgjennomgang ───────────────────────────────────────────────────
import { eurlexEtat } from './kilder/eurlex.mjs';
import { prompt } from './kilder/pressemelding.mjs';

test('lesSonuclar: Rådets vedtak om inngåelse faller ut når avtalen selv er med', () => {
  const vedtak = rad('32026D2322', 'DEC', 'Council Decision (EU) 2026/2322 of 9 October 2026 on the conclusion of the Agreement between the European Union and the Kingdom of Norway laying down the rules for participation');
  assert.deepEqual(lesSonuclar(svar(rad('22026A02323', 'AGREE_INTERNATION', AVTALE), vedtak)).map((x) => x.celex), ['22026A02323']);
  const signering = rad('32026D0442', 'DEC', 'Council Decision 2026/442 of 17 February 2026 on the signing of the Agreement between the European Union and the Kingdom of Norway laying down the rules');
  assert.deepEqual(lesSonuclar(svar(signering)).map((x) => x.celex), ['32026D0442'], 'uten avtalen i samme svar beholdes vedtaket');
});

test('prompt: EUR-Lex tilskriver institusjonen, ikke databasen; andre kilder uendret', () => {
  const item = { title: 'EFTA Surveillance Authority Decision … Norway', description: '' };
  const p = prompt(eurlexEtat, item, { ingress: '', body: 'tekst' });
  assert.match(p, /Nevn EUR-Lex bare som stedet/);
  assert.doesNotMatch(p, /«ifølge EUR-Lex»/);
  const vanlig = prompt({ ...eurlexEtat, tilskriving: undefined, avsender: 'Statnett', kortnavn: 'Statnett' }, item, { ingress: '', body: 'tekst' });
  assert.match(vanlig, /«ifølge Statnett»/);
});

// ── Utsatte småfeil ────────────────────────────────────────────────────
test('belgeTekst: FORMEX-filnavnet i starten av Cellar-teksten fjernes', async () => {
  const getir = async () => new Response('<html><body><p>-</p><p>L_202602323EN.000101.fmx.xml</p><p>Official Journal of the European Union</p><p>The Kingdom of Norway shall participate.</p></body></html>', { headers: XHTML });
  const t = await belgeTekst('22026A02323', { getir });
  assert.doesNotMatch(t, /fmx\.xml/);
  assert.match(t, /^Official Journal/);
});

test('belgeTekst: 300 Multiple Choices følger første DOC-lenke', async () => {
  const kall = [];
  const DOC1 = 'http://publications.europa.eu/resource/cellar/abc.0006.03/DOC_1';
  const getir = async (url) => {
    kall.push(String(url));
    if (String(url).endsWith('/DOC_1')) return new Response('<html><body><p>Annex text for Norway.</p></body></html>', { headers: XHTML });
    return new Response(`<html><body><a href="${DOC1}">DOC_1</a> <a href="http://publications.europa.eu/resource/cellar/abc.0006.03/DOC_2">DOC_2</a></body></html>`, { status: 300, headers: { 'content-type': 'text/html' } });
  };
  const t = await belgeTekst('22026A02323', { getir });
  assert.deepEqual(kall, ['http://publications.europa.eu/resource/celex/22026A02323', DOC1]);
  assert.match(t, /Annex text for Norway/);
});

test('belgeTekst: 300 uten DOC-lenke kaster med CELEX', async () => {
  const getir = async () => new Response('<html>ingen</html>', { status: 300, headers: { 'content-type': 'text/html' } });
  await assert.rejects(belgeTekst('22026A02323', { getir }), /22026A02323.*300/);
});
