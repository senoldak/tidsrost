// Kaynak: mecmua/site-ortak/baslik-adres/haber-adresi.test.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADRES_EN_FAZLA, adresKelimeleri, haberAdresi } from './haber-adresi.mjs';

test('Türkçe, Norveççe harfler ASCII olur; kesme işaretinden sonraki ek atılır', () => {
  assert.deepEqual(adresKelimeleri("IBM İstanbul'da ofis açtı"), ['ibm', 'istanbul', 'ofis', 'acti']);
  assert.deepEqual(adresKelimeleri('Rødgrønne Ærøy Åsane'), ['rodgronne', 'aeroy', 'asane']);
  assert.equal(haberAdresi("Bending Spoons, Mailchimp'i aldı"), 'bending-spoons-mailchimp-aldi');
});

test('ondalık sayı tek parça kalır', () => {
  assert.equal(haberAdresi('Şirket 3,35 milyar euro topladı'), 'sirket-3-35-milyar-euro-topladi');
});

test('kısa başlık olduğu gibi adres olur', () => {
  assert.equal(haberAdresi('Naturiga ürünlerini eczanelere taşıyor'), 'naturiga-urunlerini-eczanelere-tasiyor');
});

test('uzun başlık kelime sınırında kesilir, sınırı aşmaz, sonda bağlaç kalmaz', () => {
  const tr = haberAdresi("Bending Spoons, Mailchimp'i 3,35 milyar euro karşılığında satın almak için anlaşmaya vardı");
  assert.equal(tr, 'bending-spoons-mailchimp-3-35-milyar-euro-karsiliginda-satin-almak');
  const en = haberAdresi('Celonis CEO Alexander Rinke emphasizes the need for European AI sovereignty and local champions', { dil: 'en' });
  assert.equal(en, 'celonis-ceo-alexander-rinke-emphasizes-the-need-for-european-ai');
  const nb = haberAdresi('Budsjettforhandlingene mellom de rødgrønne partiene fortsetter under stort tidspress', { dil: 'nb' });
  assert.equal(nb, 'budsjettforhandlingene-mellom-de-rodgronne-partiene-fortsetter');
});

test('özellik: adres hiçbir zaman sınırı aşmaz, kelime ortasında bitmez, kesilen adres bağlaçla bitmez', () => {
  const kelimeler = ['ve', 'için', 'yapay', 'zekâ', 'girişimi', 'Seri', 'A', 'turunda', '126', 'milyon', 'dolar', 'topladı', 'and', 'the', 'og', 'på', 'Øvre', 'İstanbul’da', 'karşılığında'];
  let tohum = 7;
  const rastgele = () => (tohum = (tohum * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) {
    const n = 1 + Math.floor(rastgele() * 25);
    const baslik = Array.from({ length: n }, () => kelimeler[Math.floor(rastgele() * kelimeler.length)]).join(' ');
    for (const dil of ['tr', 'en', 'nb']) {
      const adres = haberAdresi(baslik, { dil });
      assert.ok(adres.length <= ADRES_EN_FAZLA, adres);
      assert.match(adres, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      const tumu = adresKelimeleri(baslik);
      // Adresin her kelimesi başlığın kelimesidir (kelime yarım kalmaz) ve sıra korunur.
      assert.deepEqual(adres.split('-'), tumu.slice(0, adres.split('-').length), baslik);
      const son = adres.split('-').at(-1);
      const bag = { tr: ['ve', 'icin'], en: ['and', 'the'], nb: ['og', 'pa'] }[dil];
      const kesildi = adres.split('-').length < tumu.length;
      assert.ok(!kesildi || adres.split('-').length === 1 || !bag.includes(son), `${dil}: ${adres}`);
    }
  }
});

test('sığan başlık olduğu gibi kalır; bağlaç yalnız kesilen adresin sonundan atılır', () => {
  assert.equal(haberAdresi('Normal haber bir'), 'normal-haber-bir');
  assert.equal(haberAdresi(`${'a'.repeat(65)} ve uzun son`), 'a'.repeat(65));
});

test('boş başlıkta boş adres döner; tek dev kelime sınırda kesilir', () => {
  assert.equal(haberAdresi(''), '');
  assert.equal(haberAdresi('x'.repeat(90)).length, ADRES_EN_FAZLA);
});
