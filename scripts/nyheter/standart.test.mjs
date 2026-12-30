// TEK KAYNAK: mecmua/standartlar/standart.test.mjs (kopyala.mjs ile sitelere yazılır).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as standart from './standart.mjs';
import { standartDenetle, standartBirlestir, kaynakBenzerligi, yayinDurduMu } from './standart.mjs';

// Yatırım tavsiyesi kuralı yalnız finfolis ve kifobu kopyalarında dolu (kopyala.mjs).
const KURAL = JSON.parse(readFileSync(new URL('./standart-kurallar.json', import.meta.url), 'utf8'));
const tavsiyeVar = KURAL.tr.yatirimTavsiyesi.length > 0;

const kurallar = (s) => s.kirmizi.map((b) => b.kural);
const sarilar = (s) => s.sari.map((b) => b.kural);

test('temiz ekonomi haberi geçer', () => {
  const s = standartDenetle({ dil: 'tr', baslik: 'Merkez bankası faizi yüzde 40 seviyesinde sabit tuttu', metin: 'Karar piyasa beklentisiyle uyumlu oldu. Enflasyon eylülde yüzde 33 oldu.' });
  assert.equal(s.karar, 'temiz');
  assert.equal(s.gerekce, '');
});

test('suç: kişi tanınabiliyorsa kırmızı (tr, nb, en)', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Eski mühendis Ahmet Yılmaz tutuklandı.' })).includes('suc'));
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Şirketin 34 yaşındaki çalışanı tutuklandı.' })).includes('suc'));
  assert.ok(kurallar(standartDenetle({ dil: 'nb', metin: 'En mann i 40-årene er siktet for brannen.' })).includes('suc'));
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'The founder, John Smith, was arrested on Monday.' })).includes('suc'));
});

test('suç: kişi yoksa sarı suc-genel, haber yayımlanır', () => {
  const s = standartDenetle({ dil: 'tr', metin: "Fransa'daki gösterilerde yüzlerce kişi gözaltına alındı." });
  assert.equal(s.karar, 'sari');
  assert.ok(sarilar(s).includes('suc-genel'));
  assert.equal(standartDenetle({ dil: 'en', metin: 'Prosecutors charged the company with fraud.' }).karar, 'sari');
  assert.equal(standartDenetle({ dil: 'nb', metin: 'Selskapet er dømt for bedrageri, ifølge tingretten.' }).karar, 'sari');
});

test('Türkçe büyük İ ve ı doğru küçülür', () => {
  assert.ok(sarilar(standartDenetle({ dil: 'tr', baslik: 'İDDİANAME KABUL EDİLDİ' })).includes('suc-genel'));
});

test('çocuk ve ölüm aynı cümlede kırmızı, ayrı cümlelerde değil', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Okulda bir çocuk hayatını kaybetti.' })).includes('cocuk'));
  const ayri = standartDenetle({ dil: 'tr', metin: 'Çocuk parası artırıldı. Başka bir haberde yangında iki kişi öldü.' });
  assert.ok(!kurallar(ayri).includes('cocuk'));
});

test('intihar, terör, savaş tarafı dili kırmızı', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'Suicide rates rose.' })).includes('intihar'));
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'PKK açıklama yaptı.' })).includes('teror'));
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Saldırıda üç asker şehit oldu.' })).includes('savas-dili'));
});

test('Türkiye devlet büyükleri kırmızı; başka ülkenin cumhurbaşkanı değil', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Erdoğan yeni paketi açıkladı.' })).includes('turkiye-devlet'));
  assert.ok(!kurallar(standartDenetle({ dil: 'tr', metin: 'ABD Cumhurbaşkanı gümrük vergisini artırdı.' })).includes('turkiye-devlet'));
  assert.ok(!kurallar(standartDenetle({ dil: 'en', metin: 'Researchers at MIT built a new chip.' })).includes('turkiye-devlet'));
});

test('gülen yüz terör sayılmaz', () => {
  assert.ok(!kurallar(standartDenetle({ dil: 'tr', metin: 'Gülen yüzler ve yeni ürün tanıtıldı.' })).includes('teror'));
});

test('grup ve suç aynı cümlede kırmızı; grup tek başına sarı', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'nb', metin: 'Innvandrere står bak mer kriminalitet, hevder rapporten.' })).includes('grup-genelleme'));
  const sari = standartDenetle({ dil: 'tr', metin: 'Mülteci sayısı yıl içinde arttı.' });
  assert.equal(sari.karar, 'sari');
  assert.ok(sarilar(sari).includes('grup-konu'));
  assert.ok(!kurallar(standartDenetle({ dil: 'tr', metin: 'Birleşik Arap Emirlikleri merkezli fon yatırımcılar arasında.' })).includes('grup-genelleme'));
});

test('yatırım tavsiyesi kırmızı; sorumluluk reddi değil', { skip: !tavsiyeVar && 'bu sitede tavsiye kuralı yok' }, () => {
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Analistler hisse için hedef fiyatı 120 liraya yükseltti.' })).includes('yatirim-tavsiyesi'));
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Uzmanlar hisse için AL diyor.' })).includes('yatirim-tavsiyesi'));
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'The bank set a price target of $40.' })).includes('yatirim-tavsiyesi'));
  assert.equal(standartDenetle({ dil: 'tr', metin: 'Bu içerik yatırım tavsiyesi değildir.' }).karar, 'temiz');
});

test('medya adı: yalnız verilen liste, büyük/küçük harf duyarlı; liste yoksa denetim yok', () => {
  const medyaAdlari = ['Örnek Haber', 'XY'];
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'According to Örnek Haber, the deal closed.', medyaAdlari })).includes('medya-adi'));
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: "XY'nin haberine göre anlaşma imzalandı.", medyaAdlari })).includes('medya-adi'));
  assert.ok(!kurallar(standartDenetle({ dil: 'tr', metin: 'Şirket örnek haber paylaştı. Uygulama xy güncellendi.', medyaAdlari })).includes('medya-adi'));
  assert.ok(!kurallar(standartDenetle({ dil: 'en', metin: 'According to Örnek Haber, the deal closed.' })).includes('medya-adi'));
});

test('medya adı: harfle sıralanmış adsız etiketler ("Ekonomi XY") yayın adı sayılmaz', () => {
  const medyaAdlari = ['XY'];
  const denetle = (metin, ekler = []) => kurallar(standartDenetle({ dil: 'tr', metin, ekler, medyaAdlari }));
  // Sıra Z'yi geçmiş: B ve Z aynı metinde.
  assert.ok(!denetle('Grafikte ülkeler adsızdır.', ['Ekonomi B', 'Ekonomi Z', 'Ekonomi XY']).includes('medya-adi'));
  // Aynı metinde gerçek atıf yine yakalanır.
  assert.ok(denetle("XY'nin haberine göre karar çıktı.", ['Ekonomi B', 'Ekonomi Z', 'Ekonomi XY']).includes('medya-adi'));
  // Sıra yoksa etiket sayılmaz.
  assert.ok(denetle('Ekonomi XY bunu bildirdi.').includes('medya-adi'));
  assert.ok(denetle('Ekonomi B ile Ekonomi XY karşılaştırıldı.').includes('medya-adi'));
});

test('özel haber kalıbı yazıda ya da kaynak metinde kırmızı', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Edindiğimiz bilgiye göre şirket satılıyor.' })).includes('ozel-haber'));
  const k = standartDenetle({ dil: 'en', metin: 'The company is in talks to sell its unit.', kaynakMetni: 'The company is in talks, people familiar with the matter said.' });
  assert.ok(kurallar(k).includes('ozel-haber'));
  // 'has learned' yalnız haber kalıbında ('has learned that', 'has learned.'); 'a model that has learned to' sıradan fiil.
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'The outlet has learned that the firm will close.' })).includes('ozel-haber'));
  assert.ok(!kurallar(standartDenetle({ dil: 'en', metin: 'A model that has learned to reproduce popular beliefs will fail.' })).includes('ozel-haber'));
});

test('kaynağa çok yakın yeniden yazım kırmızı', () => {
  const kaynak = 'The central bank kept its benchmark rate unchanged at four percent on Thursday and said inflation was moving toward the target while growth remained weak across the region and unemployment edged higher in the third quarter according to official figures released by the statistics office.';
  const kopya = 'The central bank kept its benchmark rate unchanged at four percent on Thursday and said inflation was moving toward the target.';
  assert.equal(kaynakBenzerligi(kopya, kaynak).kopya, true);
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: kopya, kaynakMetni: kaynak })).includes('kaynak-benzerligi'));
  const ozgun = 'Rates stay at four percent. Policymakers see prices cooling, but the economy is soft and joblessness rose slightly.';
  assert.equal(kaynakBenzerligi(ozgun, kaynak).kopya, false);
});

test('sarı kurallar yayını durdurmaz ama işaretlenir', () => {
  const s = standartDenetle({ dil: 'nb', metin: 'To personer omkom i en ulykke på E6.' });
  assert.equal(s.karar, 'sari');
  assert.ok(sarilar(s).includes('olum-kaza'));
  assert.equal(s.gerekce, 'standart:sari:olum-kaza');
});

test('iki dilli birleştirme en ağır kararı alır', () => {
  const b = standartBirlestir(standartDenetle({ dil: 'tr', metin: 'Temiz metin.' }), standartDenetle({ dil: 'en', metin: 'The suspect, John Smith, was arrested.' }));
  assert.equal(b.karar, 'kirmizi');
  assert.match(b.gerekce, /^standart:kirmizi:suc/);
});

test('bilinmeyen dil hata verir', () => {
  assert.throws(() => standartDenetle({ dil: 'de', metin: 'x' }));
});

test('yayinDurduMu: bayrak, kapalı, ulaşılamaz (fail-closed ve esnek)', async () => {
  const yanit = (j, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => j });
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({ durdu: true, zaman: '2026-10-16' }) })).durdu, true);
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({ durdu: false }) })).durdu, false);
  // Fail-closed varsayılan: ağ ve HTTP hatalarında durdu: true
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({}, false) })).durdu, true);
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: async () => { throw new Error('ağ'); } })).durdu, true);
  // Geçersiz/boş gövde 200 yanıtında da fail-closed
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({}) })).durdu, true);
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({ durdu: 'evet' }) })).durdu, true);
  assert.equal((await yayinDurduMu({})).durdu, false);

  // YAYIN_DURDURMA_POLITIKASI === 'esnek' ile fail-open (eski davranış)
  const esnekEnv = { YAYIN_DURDURMA_POLITIKASI: 'esnek' };
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({}, false), ortam: esnekEnv })).durdu, false);
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: async () => { throw new Error('ağ'); }, ortam: esnekEnv })).durdu, false);
  assert.equal((await yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn: yanit({}), env: esnekEnv })).durdu, false);
});

test('yayinDurduMu: ulaşılamama ile sahibin durdurması ayrılır', async () => {
  const cagir = (fetchFn, ortam) => yayinDurduMu({ url: 'https://s', anahtar: 'a', site: 'x', fetchFn, ortam });
  const yanit = (j, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => j });
  assert.equal((await cagir(yanit({ durdu: true }))).ulasilamadi, false);
  assert.equal((await cagir(yanit({ durdu: false }))).ulasilamadi, false);
  const kopuk = async () => { throw new Error('ağ'); };
  for (const f of [yanit({}, false), yanit({}), kopuk]) {
    const d = await cagir(f);
    assert.deepEqual([d.durdu, d.ulasilamadi], [true, true]);
    assert.equal((await cagir(f, { YAYIN_DURDURMA_POLITIKASI: 'esnek' })).ulasilamadi, false);
  }
});

test('kurum ve açık olumsuz yargı aynı cümlede kırmızı; olgu cümlesi temiz', () => {
  assert.ok(kurallar(standartDenetle({ dil: 'tr', metin: 'Hükümet bu konuda beceriksizdir.' })).includes('kurum-degerlendirme'));
  assert.ok(kurallar(standartDenetle({ dil: 'nb', metin: 'Regjeringen har feilet.' })).includes('kurum-degerlendirme'));
  assert.ok(!kurallar(standartDenetle({ dil: 'tr', metin: 'Merkez bankası faizi indirdi.' })).includes('kurum-degerlendirme'));
  assert.ok(!kurallar(standartDenetle({ dil: 'en', metin: 'The ministry said the company has failed to pay taxes.' })).includes('kurum-degerlendirme'));
});

test('medya adı: "The" + tek sözcüklü ad, ardından büyük harfli sözcük gelirse ad öbeğidir, yayın adı değildir', () => {
  const medyaAdlari = ['The Ornek'];
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'The Ornek reported that the deal closed.', medyaAdlari })).includes('medya-adi'));
  assert.ok(kurallar(standartDenetle({ dil: 'en', metin: 'Data came from a survey by The Ornek.', medyaAdlari })).includes('medya-adi'));
  assert.ok(!kurallar(standartDenetle({ dil: 'en', metin: 'The Ornek Bureau of Statistics published the data.', medyaAdlari })).includes('medya-adi'));
});

test('kurallar STANDART_KURALLAR dosyasından okunur; yoksa ya da bozuksa yerel kopyadan', () => {
  const klasor = mkdtempSync(join(tmpdir(), 'standart-'));
  const eski = process.env.STANDART_KURALLAR;
  const metin = { dil: 'tr', metin: 'Bu çeyrekte zeytinyağı ihracatı arttı.' };
  try {
    // Ortak dosyadaki kural (burada yalnız test için eklenen 'zeytinyağı') kararı belirler.
    const k = structuredClone(KURAL);
    k.tr.kirmizi.deneme = ['zeytinyağı'];
    writeFileSync(join(klasor, 'site.json'), JSON.stringify(k));
    process.env.STANDART_KURALLAR = join(klasor, 'site.json');
    standart.kurallariSifirla();
    assert.equal(standartDenetle(metin).karar, 'kirmizi');
    assert.equal(standart.kuralKaynagi, join(klasor, 'site.json'));
    // Dosya yok: yerel kopya.
    process.env.STANDART_KURALLAR = join(klasor, 'yok.json');
    standart.kurallariSifirla();
    assert.equal(standartDenetle(metin).karar, 'temiz');
    assert.equal(standart.kuralKaynagi, 'yerel kopya');
    // Bozuk dosya: yerel kopya.
    writeFileSync(join(klasor, 'bozuk.json'), '{"tr":{}}');
    process.env.STANDART_KURALLAR = join(klasor, 'bozuk.json');
    standart.kurallariSifirla();
    assert.equal(standartDenetle(metin).karar, 'temiz');
    assert.equal(standart.kuralKaynagi, 'yerel kopya');
  } finally {
    if (eski === undefined) delete process.env.STANDART_KURALLAR;
    else process.env.STANDART_KURALLAR = eski;
    standart.kurallariSifirla();
  }
});
