import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { grafForAvsnitt, kildeAvsnitt, satteriGraf } from './forklart.mjs';

const mappe = mkdtempSync(join(tmpdir(), 'forklart-'));
writeFileSync(join(mappe, 'graf-1.json'), JSON.stringify({ form: 'soyle', tittel: 'Drepte', kilde: { navn: 'SSB' }, enhet: 'personer', desimaler: 0, serier: [{ navn: 'Drepte', punkter: [{ x: '2024', y: 87 }, { x: '2025', y: 106 }] }] }));
const p = (src, ekstra = []) => ({ type: 'element', tagName: 'p', children: [...ekstra, { type: 'element', tagName: 'img', properties: { src, alt: 'x' }, children: [] }] });

test('grafForAvsnitt: JSON varsa etkileşimli kart', () => {
  const h = grafForAvsnitt(p('./graf-1.svg'), mappe);
  assert.match(h, /^<figure class="g-kort" data-graf/);
  assert.match(h, /Drepte/);
});
test('grafForAvsnitt: JSON yoksa null (resim kalır)', () => assert.equal(grafForAvsnitt(p('./graf-2.svg'), mappe), null));
test('grafForAvsnitt: başka resim ya da yazılı paragraf dokunulmaz', () => {
  assert.equal(grafForAvsnitt(p('./cover.png'), mappe), null);
  assert.equal(grafForAvsnitt(p('./graf-1.svg', [{ type: 'text', value: 'Tekst ' }]), mappe), null);
});
test('grafForAvsnitt: boşluk metni sayılmaz', () => assert.notEqual(grafForAvsnitt(p('./graf-1.svg', [{ type: 'text', value: '\n' }]), mappe), null));
test('grafForAvsnitt: geçersiz JSON derlemeyi düşürmez, null', () => {
  writeFileSync(join(mappe, 'graf-3.json'), '{"form":"yok"}');
  assert.equal(grafForAvsnitt(p('./graf-3.svg'), mappe), null);
});
test('grafForAvsnitt: resim + italik açıklama paragrafı da değişir', () => {
  const avsnitt = { type: 'element', tagName: 'p', children: [{ type: 'element', tagName: 'img', properties: { src: './graf-1.svg' }, children: [] }, { type: 'text', value: '\n' }, { type: 'element', tagName: 'em', children: [{ type: 'text', value: 'Kilde: SSB' }] }] };
  assert.notEqual(grafForAvsnitt(avsnitt, mappe), null);
});
test('grafForAvsnitt: resim + düz metin değişmez', () => {
  const avsnitt = { type: 'element', tagName: 'p', children: [{ type: 'element', tagName: 'img', properties: { src: './graf-1.svg' }, children: [] }, { type: 'text', value: ' mer tekst' }] };
  assert.equal(grafForAvsnitt(avsnitt, mappe), null);
});
test('grafForAvsnitt: yazının italik açıklaması olduğu gibi kalır; kartın alt başlığı ve kaynak satırı çıkmaz', () => {
  const avsnitt = { type: 'element', tagName: 'p', children: [{ type: 'element', tagName: 'img', properties: { src: './graf-1.svg' }, children: [] }, { type: 'text', value: '\n' }, { type: 'element', tagName: 'em', children: [{ type: 'text', value: 'Drepte per år, 2001–2025. Kilde: SSB, tabell 06752.' }] }] };
  const h = grafForAvsnitt(avsnitt, mappe);
  assert.match(
    h,
    /<p class="g-bildetekst"><em>Drepte per år, 2001–2025\. Kilde: <a href="https:\/\/www\.ssb\.no\/">SSB<\/a>, tabell <a href="https:\/\/www\.ssb\.no\/statbank\/table\/06752">06752<\/a>\.<\/em><\/p><\/figure>$/,
  );
  assert.doesNotMatch(h, /class="g-kilde"|class="g-under"/);
});
test('grafForAvsnitt: açıklamada metin dışı öğe varsa dokunulmaz', () => {
  const avsnitt = { type: 'element', tagName: 'p', children: [{ type: 'element', tagName: 'img', properties: { src: './graf-1.svg' }, children: [] }, { type: 'element', tagName: 'em', children: [{ type: 'element', tagName: 'a', properties: { href: 'x' }, children: [{ type: 'text', value: 'SSB' }] }] }] };
  assert.equal(grafForAvsnitt(avsnitt, mappe), null);
});

test('satteriGraf: GRAF_KART=0 iken eklenti kapalı (yazı işlerinin onay denetimi)', () => {
  const fileURL = new URL('file:///C:/site/src/content/haberler/x/index.md');
  const once = process.env.GRAF_KART;
  try {
    process.env.GRAF_KART = '0';
    assert.equal(satteriGraf()({ fileURL }), null);
    delete process.env.GRAF_KART;
    assert.equal(satteriGraf()({ fileURL })?.name, 'tidsrost-forklart-graf');
  } finally {
    if (once === undefined) delete process.env.GRAF_KART;
    else process.env.GRAF_KART = once;
  }
});

const tekstP = (t, em = false) => ({
  type: 'element',
  tagName: 'p',
  children: em ? [{ type: 'element', tagName: 'em', children: [{ type: 'text', value: t }] }] : [{ type: 'text', value: t }],
});

test('kildeAvsnitt: "Kilde: SSB, tabell …" satırı bağlantılı, metin aynı', () => {
  assert.equal(
    kildeAvsnitt(tekstP('Kilde: SSB, tabell 06752.', true)),
    '<p><em>Kilde: <a href="https://www.ssb.no/">SSB</a>, tabell <a href="https://www.ssb.no/statbank/table/06752">06752</a>.</em></p>',
  );
  assert.equal(kildeAvsnitt(tekstP('Kilder: Nav og Udir.')), '<p>Kilder: <a href="https://www.nav.no/">Nav</a> og <a href="https://www.udir.no/">Udir</a>.</p>');
});

test('kildeAvsnitt: başka paragraf, bağlanacak ad yok ya da zaten bağlantılı: dokunulmaz', () => {
  assert.equal(kildeAvsnitt(tekstP('SSB melder at ledigheten steg.')), null);
  assert.equal(kildeAvsnitt(tekstP('Kilde: Tidsrøst.', true)), null);
  const lenket = { type: 'element', tagName: 'p', children: [{ type: 'text', value: 'Kilde: ' }, { type: 'element', tagName: 'a', properties: { href: 'https://www.ssb.no/' }, children: [{ type: 'text', value: 'SSB' }] }] };
  assert.equal(kildeAvsnitt(lenket), null);
});

test('grafForAvsnitt: nivaa kart başlığının seviyesini belirler', () => {
  assert.match(grafForAvsnitt(p('./graf-1.svg'), mappe), /<h3 class="g-tittel">/);
  assert.match(grafForAvsnitt(p('./graf-1.svg'), mappe, 2), /<h2 class="g-tittel">/);
});

test('satteriGraf: ilk H2 öncesindeki grafik başlığı H2, sonrakiler H3', async () => {
  const { mkdirSync } = await import('node:fs');
  const { pathToFileURL } = await import('node:url');
  const yazi = join(mkdtempSync(join(tmpdir(), 'forklart-eklenti-')), 'src', 'content', 'haberler', 'x');
  mkdirSync(yazi, { recursive: true });
  writeFileSync(join(yazi, 'graf-1.json'), JSON.stringify({ form: 'soyle', tittel: 'Drepte', kilde: { navn: 'SSB' }, enhet: 'personer', desimaler: 0, serier: [{ navn: 'Drepte', punkter: [{ x: '2024', y: 87 }, { x: '2025', y: 106 }] }] }));
  const once = process.env.GRAF_KART;
  delete process.env.GRAF_KART;
  try {
    const eklenti = satteriGraf()({ fileURL: pathToFileURL(join(yazi, 'index.md')) });
    const cikti = [];
    const ctx = { replaceNode: (_n, yeni) => cikti.push(yeni.value) };
    const v = eklenti.element;
    assert.deepEqual(v.filter, ['p', 'h2']);
    v.visit(p('./graf-1.svg'), ctx);
    v.visit({ type: 'element', tagName: 'h2', children: [] }, ctx);
    v.visit(p('./graf-1.svg'), ctx);
    assert.equal(cikti.length, 2);
    assert.match(cikti[0], /<h2 class="g-tittel">/);
    assert.match(cikti[1], /<h3 class="g-tittel">/);
  } finally {
    if (once !== undefined) process.env.GRAF_KART = once;
  }
});

test('astro.config: grafik eklentisi sözlükten önce (açıklamadaki sözlük düğmesi kartı resme düşürüyordu)', () => {
  const c = readFileSync(new URL('../../../astro.config.mjs', import.meta.url), 'utf8');
  assert.match(c, /hastPlugins: \[satteriGraf\(\)/);
});
