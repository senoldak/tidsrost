import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erKiSak, lesDigdirArkiv, lesDigdirSak } from './kilder/digdir.mjs';

// Digdir haber arşivindeki kartın biçimi (www.digdir.no/digdir/nyheitsarkiv/691, Aralık 2026).
const KORT = (href, tittel, dato, ingress) => `<article lang=nb class="teaser-card teaser-card--detail teaser-card--digdir">
  <a class="teaser-card__link" href="${href}"><div class="teaser-card__container">
  <h2 class="teaser-card__title"><span class="dds-icon-link dds-icon-link--inline"> ${tittel} </span></h2>
  <div class="teaser-card__meta"><div class="teaser-card__meta-item">${dato}</div></div>
  <p class="teaser-card__paragraph">${ingress}</p></div></a></article>`;

test('arkivkort leses med full lenke og dato', () => {
  const [k] = lesDigdirArkiv(KORT('/digitalisering/ki-sandkasse/8700', 'Ny runde i KI-sandkassen', '3. desember 2026', 'Søknadsfrist i januar.'));
  assert.equal(k.link, 'https://www.digdir.no/digitalisering/ki-sandkasse/8700');
  assert.equal(k.guid, k.link);
  assert.equal(k.title, 'Ny runde i KI-sandkassen');
  assert.equal(k.description, 'Søknadsfrist i januar.');
  assert.equal(k.pubDate, '2026-12-03T00:00:00+02:00');
});

test('flere kort leses i rekkefølge', () => {
  const liste = lesDigdirArkiv(KORT('/a/1', 'Første', '26. november 2026', 'x') + KORT('/b/2', 'Andre', '25. november 2026', 'y'));
  assert.deepEqual(liste.map((k) => k.title), ['Første', 'Andre']);
});

test('kort uten gyldig dato hoppes over', () => assert.equal(lesDigdirArkiv(KORT('/a/1', 'T', 'snart', 'x')).length, 0));

test('ukjent HTML gir tom liste', () => assert.deepEqual(lesDigdirArkiv('<html><body>endret side</body></html>'), []));

test('KI-saker slipper gjennom', () => {
  assert.ok(erKiSak({ title: 'Ny runde i KI-sandkassen', description: '' }));
  assert.ok(erKiSak({ title: 'Rapport', description: 'Om KI Norge og kunstig intelligens i offentlig sektor' }));
  assert.ok(erKiSak({ title: 'Språkmodeller i forvaltningen', description: '' }));
});

test('andre saker stoppes', () => {
  assert.ok(!erKiSak({ title: 'Felles identitetsmatching kan gi gevinster', description: 'Over ni av ti bruker eID.' }));
  assert.ok(!erKiSak({ title: 'Kino og kultur', description: 'SKIL-prosjektet' }));
});

test('artikkel leses uten deleknapper og bunntekst', () => {
  const side = `<p class="node-news-full__ingress fds-typography-ingress-medium">Kort ingress.</p>
    <div class="paragraph-body"><p>Første avsnitt.</p></div><div class="paragraph-body"><p>Andre avsnitt.</p></div>
    <div class="paragraph-share-social-media"><div class="block-social-share__title">Del med andre:</div></div></article><footer>Bunntekst</footer>`;
  const s = lesDigdirSak(side);
  assert.equal(s.ingress, 'Kort ingress.');
  assert.match(s.body, /Første avsnitt\.[\s\S]*Andre avsnitt\./);
  assert.doesNotMatch(s.body, /Del med andre|Bunntekst/);
});

test('artikkel uten deleknapper stopper ved </article>', () => {
  const s = lesDigdirSak('<div class="paragraph-body"><p>Tekst.</p></div></article><footer>Bunntekst</footer>');
  assert.match(s.body, /Tekst\./);
  assert.doesNotMatch(s.body, /Bunntekst/);
});

// Arşivdeki gerçek iki kart (6.12.2026): yapay zekâyı yalnız geçerken anan haber alınmaz.
test('KI bare i forbifarten stoppes, KI i første setning slipper gjennom', () => {
  assert.ok(!erKiSak({
    title: 'IT i praksis: Beredskapen må testes før angrepet kommer',
    description: 'Den siste tiden har vist at dataangrep mot norske virksomheter rammer bredere, skjer raskere og får større konsekvenser enn før. Samtidig peker også myndighetenes trusselvurderinger på et mer krevende digitalt risikobilde og økende bruk av kunstig intelligens i cyberangrep.',
  }));
  assert.ok(erKiSak({
    title: 'Markedsdialog peker på samarbeid fremfor å utvikle alene',
    description: 'Våren 2026 gjennomførte Digitaliseringsdirektoratet (Digdir) en åpen markedsdialog om en mulig fellesløsning for generativ kunstig intelligens i offentlig sektor. Over 200 deltakere bidro.',
  }));
});
