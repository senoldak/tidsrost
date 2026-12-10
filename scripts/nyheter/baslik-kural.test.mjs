// Kaynak: mecmua/site-ortak/baslik-adres/baslik-kural.test.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASLIK_EN_FAZLA, baslikKurallari } from './baslik-kural.mjs';

test('kuralı geçen başlıklar sorun vermez', () => {
  for (const [b, dil] of [
    ['Naturiga ürünlerini eczanelere ve diyetisyen kliniklerine taşıyor', 'tr'],
    ['Mecka 1,4 milyar dolar değerlemeyle 126 milyon dolar topladı', 'tr'],
    ["ABD'nin en büyük şirketlerinde haftanın karnesi · 30 Kasım – 4 Aralık 2026", 'tr'],
    ['Hepsiburada A.Ş.', 'tr'],
    ['LiteLLM raises $24.7 million for enterprise AI spending tools', 'en'],
    ['Norge vant 26–24 mot Romania i EM-åpningen', 'nb'],
    ['Strømstøtten – pris etter støtte nær fjoråret', 'nb'],
  ]) assert.deepEqual(baslikKurallari(b, { dil }), [], b);
});

test('uzunluk karakterle sayılır, sınır seçilebilir', () => {
  assert.equal(baslikKurallari('ş'.repeat(BASLIK_EN_FAZLA)).length, 0);
  assert.match(baslikKurallari('ş'.repeat(BASLIK_EN_FAZLA + 1))[0], /81 karakter, en çok 80/);
  assert.match(baslikKurallari('a'.repeat(71), { enFazla: 70 })[0], /en çok 70/);
});

test('noktalı virgül, uzun tire ve sondaki nokta yakalanır', () => {
  assert.equal(baslikKurallari("Almanya'da GSYH arttı; emisyon azaldı").length, 1);
  assert.equal(baslikKurallari('Gece Bülteni — 10 Kasım 2026').length, 1);
  assert.equal(baslikKurallari('Bebehum Kırgızistan’da satışa başladı.').length, 1);
  assert.equal(baslikKurallari('Tittelen har semikolon; to setninger', { dil: 'nb' }).length, 1);
});

test('Türkçe kalıplar Türkçe harfli kelimelerde de yakalanır', () => {
  assert.match(baslikKurallari('ABD doğal gazı son 8 ayın en sert günlük yükselişini yaşadı')[0], /yükselişini yaşadı/);
  assert.match(baslikKurallari('Bumble Ithaca Holdings tarafından satın alınıyor')[0], /tarafından/);
  assert.match(baslikKurallari('Satışlar önemli ölçüde arttı')[0], /önemli ölçüde/);
  // Kelimenin içinde geçen parça kalıp sayılmaz.
  assert.deepEqual(baslikKurallari('Yaşadığı kentte artışlar sürüyor'), []);
});

test('İngilizce basın bülteni fiilleri yakalanır', () => {
  assert.match(baslikKurallari('LiteLLM secures $24.7 million to streamline AI spending', { dil: 'en' }).join(' '), /secures/);
  assert.match(baslikKurallari('Public trust in AI declines significantly', { dil: 'en' })[0], /significantly/);
});

test('mesaj dili başlığın diliyle aynıdır', () => {
  assert.match(baslikKurallari('a;b', { dil: 'en' })[0], /^The headline/);
  assert.match(baslikKurallari('a;b', { dil: 'nb' })[0], /^Tittelen/);
  assert.match(baslikKurallari('a;b')[0], /^Başlık/);
});
