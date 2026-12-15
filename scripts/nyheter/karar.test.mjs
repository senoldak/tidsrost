// Kaynak: mecmua/site-ortak/gemini/karar.test.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Gemini Decisions API istemcisi (karar.mjs): parçalama, hız sınırı, yeniden deneme, güvenlik reddi, kullanım kaydı.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { kararSor as kararSorAsil, kararAcik, kararSifirla, soruMetni, puanCevir, puanla, esle, ESIK_AYNI, tokenTahmini, golgeModeli } from './karar.mjs';
import { ayrintiSifirla, ayrintiKayitlari } from './kullanim.mjs';

// Test çıktısı temiz kalsın: istemcinin günlük satırları susturulur.
const sus = () => {};
const kararSor = (o) => kararSorAsil({ log: sus, ...o });

const env = { GEMINI_API_KEY: 'K' };
const soru = { type: 'noul', instructions: 'q' };
const sorular = (n, s = soru) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i}`, s]));
const cevapla = (anahtarlar, usage = { total_input_tokens: 1 }) =>
  new Response(JSON.stringify({ answers: Object.fromEntries(anahtarlar.map((k) => [k, { type: 'noul', noul: 'x', confidence: 1 }])), usage }));
const durum = (n, govde = '', basliklar = {}) => new Response(govde, { status: n, headers: basliklar });

// Sıralı cevaplar (Response ya da (anahtarlar) => Response); istekleri kaydeder.
function ag(cevaplar) {
  const istekler = [];
  const fetchFn = async (url, init) => {
    const govde = JSON.parse(init.body);
    istekler.push({ url, init, govde });
    const c = cevaplar[Math.min(istekler.length - 1, cevaplar.length - 1)];
    return typeof c === 'function' ? c(Object.keys(govde.questions)) : c.clone();
  };
  return { fetchFn, istekler };
}
const beklemeler = () => {
  const liste = [];
  return { liste, bekle: async (ms) => void liste.push(ms) };
};

beforeEach(() => {
  kararSifirla();
  ayrintiSifirla();
});

test('kararSor: gövde model/input/questions taşır, başlıkta anahtar', async () => {
  const { fetchFn, istekler } = ag([(k) => cevapla(k)]);
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: { q0: soru }, amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(istekler.length, 1);
  assert.deepEqual(istekler[0].govde, { model: 'gemini-decision-1', input: 'G', questions: { q0: soru } });
  assert.equal(istekler[0].init.headers['x-goog-api-key'], 'K');
  assert.equal(cevaplar.q0.noul, 'x');
  assert.equal(basarisiz.size, 0);
});

test('kararSor: model seçeneği gövdeye ve kullanım kaydına geçer (ölçüm için ikinci model)', async () => {
  const { fetchFn, istekler } = ag([(k) => cevapla(k)]);
  await kararSor({ girdi: 'G', sorular: { q0: soru }, amac: 'x/y', model: 'gemini-decision-2', env, fetchFn, bekle: async () => {} });
  assert.equal(istekler[0].govde.model, 'gemini-decision-2');
  assert.deepEqual(ayrintiKayitlari().map((s) => s.model), ['gemini-decision-2']);
});

test('esle ve puanla: model seçeneğini kararSor a iletir', async () => {
  const { fetchFn, istekler } = ag([
    () => new Response(JSON.stringify({ answers: { q0: { type: 'noul', noul: 0.9 } }, usage: {} })),
    () => new Response(JSON.stringify({ answers: { q0: { type: 'score', probabilities: { 0: 1 } } }, usage: {} })),
  ]);
  const o = { yonerge: 'Y', amac: 'x/y', model: 'gemini-decision-2', env, fetchFn, bekle: async () => {}, log: sus };
  await esle({ ...o, ciftler: [{ a: 'a', b: 'b' }], soru: (a, b) => `${a}${b}` });
  await puanla({ ...o, metinler: ['m'], bantlar: [{ etiket: 'e', temsil: 10 }, { etiket: 'f', temsil: 90 }], soru: (m) => m });
  assert.deepEqual(istekler.map((i) => i.govde.model), ['gemini-decision-2', 'gemini-decision-2']);
});

test('kararSor: 1.200 soru iki isteğe bölünür', async () => {
  const { fetchFn, istekler } = ag([(k) => cevapla(k)]);
  const { cevaplar } = await kararSor({ girdi: 'G', sorular: sorular(1200), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(istekler.length, 2);
  assert.equal(Object.keys(istekler[0].govde.questions).length, 1000);
  assert.equal(Object.keys(cevaplar).length, 1200);
});

test('tokenTahmini: karakter başına 2,8 (gerçek sayımın altında kalmasın)', () => {
  assert.equal(tokenTahmini('a'.repeat(28)), 10);
  assert.equal(tokenTahmini('a'.repeat(29)), 11);
});

test('kararSor: üç soru ~32.000 token → 3 istek, ikinciden önce 60.000 ms beklenir', async () => {
  const buyuk = { type: 'noul', instructions: 'a'.repeat(90_000) }; // ~32.100 token
  const { fetchFn, istekler } = ag([(k) => cevapla(k)]);
  const b = beklemeler();
  await kararSor({ girdi: 'G', sorular: sorular(3, buyuk), amac: 'x/y', env, fetchFn, bekle: b.bekle });
  assert.equal(istekler.length, 3);
  assert.deepEqual(b.liste, [60_000, 60_000]);
});

test('kararSor: yeniden deneme de dakikalık token hesabına girer (~32.000 tokenlık parça 503 sonrası 60.000 ms bekler)', async () => {
  const buyuk = { type: 'noul', instructions: 'a'.repeat(90_000) };
  const { fetchFn, istekler } = ag([durum(503), (k) => cevapla(k)]);
  const b = beklemeler();
  const { cevaplar } = await kararSor({ girdi: 'G', sorular: sorular(1, buyuk), amac: 'x/y', env, fetchFn, bekle: b.bekle });
  assert.equal(istekler.length, 2);
  assert.deepEqual(b.liste, [5000, 60_000]);
  assert.equal(Object.keys(cevaplar).length, 1);
});

test('kararSor: 5xx iki kez sonra 200 → başarılı', async () => {
  const { fetchFn, istekler } = ag([durum(503), durum(500), (k) => cevapla(k)]);
  const b = beklemeler();
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(2), amac: 'x/y', env, fetchFn, bekle: b.bekle });
  assert.equal(istekler.length, 3);
  assert.deepEqual(b.liste, [5000, 20000]);
  assert.equal(Object.keys(cevaplar).length, 2);
  assert.equal(basarisiz.size, 0);
});

test('kararSor: 429 → bekler (retry-after 7 → 7000 ms), ikinci 429 → basarisiz', async () => {
  const { fetchFn, istekler } = ag([durum(429, '', { 'retry-after': '7' })]);
  const b = beklemeler();
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(3), amac: 'x/y', env, fetchFn, bekle: b.bekle });
  assert.equal(istekler.length, 2);
  assert.deepEqual(b.liste, [7000]);
  assert.deepEqual([...basarisiz].sort(), ['q0', 'q1', 'q2']);
  assert.deepEqual(cevaplar, {});
});

test('kararSor: 5xx sonrası 429 → kota beklemesi, geçici hata beklemesi tekrarlanmaz', async () => {
  const { fetchFn, istekler } = ag([durum(503), durum(429, '', { 'retry-after': '7' }), (k) => cevapla(k)]);
  const b = beklemeler();
  const { cevaplar } = await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn, bekle: b.bekle });
  assert.equal(istekler.length, 3);
  assert.deepEqual(b.liste, [5000, 7000]); // 5 sn (5xx) + 7 sn (429); ikinci 5 sn yok
  assert.equal(Object.keys(cevaplar).length, 1);
});

test('kararSor: 429 sonra 200 → başarılı', async () => {
  const { fetchFn } = ag([durum(429, '', { 'retry-after': '500' }), (k) => cevapla(k)]);
  const b = beklemeler();
  const { cevaplar } = await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn, bekle: b.bekle });
  assert.deepEqual(b.liste, [60_000]); // retry-after en çok 60 sn
  assert.equal(Object.keys(cevaplar).length, 1);
});

test('kararSor: 401 → basarisiz, yeniden denenmez', async () => {
  const { fetchFn, istekler } = ag([durum(401)]);
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(2), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(istekler.length, 1);
  assert.equal(basarisiz.size, 2);
  assert.deepEqual(cevaplar, {});
});

test('kararSor: güvenlik reddi bölünür', async () => {
  const guvenlik = (k) => (k.includes('q2') ? durum(400, '{"error":{"code":"safety"}}') : cevapla(k));
  const { fetchFn } = ag([guvenlik]);
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(4), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(cevaplar.q2, null);
  assert.ok('q2' in cevaplar);
  for (const k of ['q0', 'q1', 'q3']) assert.equal(cevaplar[k].noul, 'x');
  assert.equal(basarisiz.size, 0);
});

test('kararSor: 200 ama answers boş → basarisiz', async () => {
  const { fetchFn } = ag([new Response(JSON.stringify({ answers: {}, usage: {} }))]);
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(2), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.deepEqual(cevaplar, {});
  assert.equal(basarisiz.size, 2);
});

test('kararSor: kullanım kaydı', async () => {
  const { fetchFn } = ag([(k) => cevapla(k, { total_input_tokens: 123 })]);
  await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  const satir = ayrintiKayitlari().find((s) => s.model === 'gemini-decision-1' && s.amac === 'x/y');
  assert.equal(satir.giris, 123);
  assert.equal(satir.cagri, 1);
});

test('kararAcik', () => {
  assert.equal(kararAcik({}), false);
  assert.equal(kararAcik({ GEMINI_API_KEY: 'K' }), true);
  assert.equal(kararAcik({ GEMINI_API_KEY: 'K', GEMINI_KARAR: '0' }), false);
});

// puanla / esle yardımcıları
const skor = (p) => ({ type: 'score', score: 0, probabilities: p, legend: '', confidence: 1 });
const skorlu = (haritasi) => (k) =>
  new Response(JSON.stringify({ answers: Object.fromEntries(k.filter((x) => x in haritasi).map((x) => [x, haritasi[x]])), usage: { total_input_tokens: 1 } }));
const bantlar = [{ etiket: 'dusuk', temsil: 0 }, { etiket: 'yuksek', temsil: 80 }];

test('puanCevir: ağırlıklı toplam, eksikse null, taşarsa 100', () => {
  assert.equal(puanCevir({ probabilities: { 0: 0.1, 1: 0.9 } }, [0, 80]), 72);
  assert.equal(puanCevir({}, [0, 80]), null);
  assert.equal(puanCevir(null, [0, 80]), null);
  assert.equal(puanCevir({ probabilities: {} }, [0, 80]), null);
  assert.equal(puanCevir({ probabilities: { 0: 'x', 1: null } }, [0, 80]), null);
  assert.equal(puanCevir({ probabilities: { 0: 1, 1: 1 } }, [60, 80]), 100);
});

test('puanla: sıra korunur', async () => {
  const { fetchFn, istekler } = ag([skorlu({ q0: skor({ 0: 0.0, 1: 1 }), q1: skor({ 0: 1, 1: 0 }), q2: { type: 'score' } })]); // q2: probabilities yok → null
  const sonuc = await puanla({ yonerge: 'Y', metinler: ['a', 'b', 'c'], bantlar, soru: (m) => `S ${m}`, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: sus });
  assert.deepEqual(sonuc, [80, 0, undefined]); // bozuk cevap (probabilities yok) null değil, yedek yola
  assert.ok(ayrintiKayitlari().some((x) => x.amac === 'x/y'));
  const q = istekler[0].govde.questions.q0;
  assert.deepEqual(q, { type: 'score', instructions: 'S a', criteria: ['dusuk', 'yuksek'] });
  assert.ok(!('question' in q));
  assert.equal(istekler[0].govde.input, 'Y');
});

test('puanla: başarısız parça undefined', async () => {
  const { fetchFn } = ag([skorlu({ q0: skor({ 0: 0, 1: 1 }), q2: skor({ 0: 1, 1: 0 }) })]);
  const sonuc = await puanla({ yonerge: 'Y', metinler: ['a', 'b', 'c'], bantlar, soru: (m) => m, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: sus });
  assert.deepEqual(sonuc, [80, undefined, 0]);
});

test('puanla: boş liste istek yapmaz', async () => {
  const { fetchFn, istekler } = ag([skorlu({})]);
  const sonuc = await puanla({ yonerge: 'Y', metinler: [], bantlar, soru: (m) => m, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: sus });
  assert.deepEqual(sonuc, []);
  assert.equal(istekler.length, 0);
});

test('soruMetni: boşluk indirgenir, kesilir', () => {
  const s = soruMetni('a\n  "b"' + 'x'.repeat(400));
  assert.ok(!/[\r\n]/.test(s));
  assert.ok(s.length <= 300);
  assert.ok(s.startsWith('a "b"'));
});

test('esle: eşik 0.7; başarısız indeksler sayı', async () => {
  const n = (v) => ({ type: 'noul', noul: v, confidence: 1 });
  const { fetchFn, istekler } = ag([skorlu({ q0: n(0.71), q1: n(0.69), q3: n(0.99) })]);
  const kriter = { true_description: 'T', false_description: 'F' };
  const { ayni, basarisiz } = await esle({
    yonerge: 'Y',
    ciftler: [{ a: '1', b: '2' }, { a: '3', b: '4' }, { a: '5', b: '6' }, { a: '7', b: '8' }],
    soru: (a, b) => `${a}|${b}`, kriter, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: sus,
  });
  assert.equal(ESIK_AYNI, 0.7);
  assert.deepEqual([...ayni].sort(), [0, 3]);
  assert.deepEqual([...basarisiz], [2]);
  assert.deepEqual(istekler[0].govde.questions.q0, { type: 'noul', instructions: '1|2', criteria: kriter });
  assert.ok(!('question' in istekler[0].govde.questions.q0));
});

test('kararSor: ağ hatası ve 400 hata sayacına uğrar (satır oluşur)', async () => {
  const fetchFn = async () => { throw new Error('ag'); };
  const { basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'a/b', env, fetchFn, bekle: async () => {} });
  assert.equal(basarisiz.size, 1);
  assert.ok(ayrintiKayitlari().some((s) => s.amac === 'a/b'));
});

test('esle: noul sayı değilse basarisiz', async () => {
  const { fetchFn } = ag([skorlu({ q0: { type: 'noul', noul: 'x', confidence: 1 }, q1: { type: 'noul', confidence: 1 }, q2: { type: 'noul', noul: 0.9, confidence: 1 } })]);
  const kriter = { true_description: 'T', false_description: 'F' };
  const { ayni, basarisiz } = await esle({ yonerge: 'Y', ciftler: [{ a: '1', b: '2' }, { a: '3', b: '4' }, { a: '5', b: '6' }], soru: (a, b) => a + b, kriter, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: sus });
  assert.deepEqual([...ayni], [2]);
  assert.deepEqual([...basarisiz].sort(), [0, 1]);
});

test('kararSor: güvenlik 400 hataEkle ile satır oluşturur', async () => {
  const { fetchFn } = ag([durum(400, '{"error":{"code":"safety"}}')]);
  const { cevaplar } = await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'g/h', env, fetchFn, bekle: async () => {} });
  assert.equal(cevaplar.q0, null);
  assert.ok(ayrintiKayitlari().some((s) => s.amac === 'g/h'));
});

test('kararAcik: varsayılan env test çalıştırıcısında kapalı (gerçek anahtar sızmaz), açık env etkilenmez', () => {
  assert.ok(process.env.NODE_TEST_CONTEXT, 'node --test altında NODE_TEST_CONTEXT tanımlı olmalı');
  const eski = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'GERCEK';
  try {
    assert.equal(kararAcik(), false);
    assert.equal(kararAcik(process.env), false);
    assert.equal(kararAcik({ GEMINI_API_KEY: 'K' }), true);
  } finally {
    if (eski === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = eski;
  }
});

test('puanla: yalnız güvenlik reddi null; bozuk cevap undefined', async () => {
  const guvenlik = (k) => (k.includes('q1') ? durum(400, '{"error":{"code":"safety"}}') : skorlu({ q0: skor({ 0: 0, 1: 1 }), q2: { type: 'score', probabilities: { 0: 'x' } } })(k));
  const { fetchFn } = ag([guvenlik]);
  const sonuc = await puanla({ yonerge: 'Y', metinler: ['a', 'b', 'c'], bantlar, soru: (m) => m, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: sus });
  assert.deepEqual(sonuc, [80, null, undefined]);
});

test('kararSor: gevşek "blocked" metni içeren düz 400 güvenlik sayılmaz', async () => {
  const { fetchFn, istekler } = ag([durum(400, 'request blocked by proxy')]);
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(4), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(istekler.length, 1); // bölünmedi
  assert.deepEqual(cevaplar, {});
  assert.equal(basarisiz.size, 4);
});

test('kararSor: belgelenmiş güvenlik kodları tanınır', async () => {
  for (const kod of ['prohibited_content', 'blocklist', 'image_safety', 'content_blocked']) {
    kararSifirla();
    const { fetchFn } = ag([durum(400, `{"error":{"code": "${kod}"}}`)]);
    const { cevaplar } = await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn, bekle: async () => {} });
    assert.equal(cevaplar.q0, null, kod);
  }
});

test('kararSor: çok soruluk parçanın tamamı güvenlik reddi → başarısız (null değil)', async () => {
  const { fetchFn } = ag([durum(400, '{"error":{"code":"safety"}}')]);
  const { cevaplar, basarisiz } = await kararSor({ girdi: 'G', sorular: sorular(4), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.deepEqual(cevaplar, {});
  assert.equal(basarisiz.size, 4);
});

test('devre kesici: kesintiden sonra sonraki çağrı istek yapmaz', async () => {
  const { fetchFn, istekler } = ag([durum(503)]);
  const ilk = await kararSor({ girdi: 'G', sorular: sorular(2), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(ilk.basarisiz.size, 2);
  const onceki = istekler.length;
  const ikinci = await kararSor({ girdi: 'G', sorular: sorular(3), amac: 'x/y', env, fetchFn, bekle: async () => {} });
  assert.equal(istekler.length, onceki);
  assert.equal(ikinci.basarisiz.size, 3);
  assert.deepEqual(ikinci.cevaplar, {});
  kararSifirla();
  const { fetchFn: iyi, istekler: i2 } = ag([(k) => cevapla(k)]);
  const uc = await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn: iyi, bekle: async () => {} });
  assert.equal(i2.length, 1);
  assert.equal(Object.keys(uc.cevaplar).length, 1);
});

test('devre kesici: ağ hatası, 401 ve düz 400 keser; güvenlik reddi ve tek parça 429-sonrası-başarı kesmez', async () => {
  const tetikleyiciler = [
    async () => { throw new Error('ag'); },
    async () => durum(401),
    async () => durum(400, 'bad'),
  ];
  for (const f of tetikleyiciler) {
    kararSifirla();
    await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn: f, bekle: async () => {} });
    const { fetchFn, istekler } = ag([(k) => cevapla(k)]);
    await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn, bekle: async () => {} });
    assert.equal(istekler.length, 0);
  }
  kararSifirla();
  const g = ag([(k) => (k.includes('q1') ? durum(400, '{"error":{"code":"safety"}}') : cevapla(k))]);
  await kararSor({ girdi: 'G', sorular: sorular(3), amac: 'x/y', env, fetchFn: g.fetchFn, bekle: async () => {} });
  const sonra = ag([(k) => cevapla(k)]);
  await kararSor({ girdi: 'G', sorular: sorular(1), amac: 'x/y', env, fetchFn: sonra.fetchFn, bekle: async () => {} });
  assert.equal(sonra.istekler.length, 1);
});

// Gölge ölçüm (Decision 2 geçişi, 16 Aralık 2026): GEMINI_KARAR_GOLGE=<model> ise puanla ve esle aynı soruları o modele de
// sorar, yalnız "karar-gölge" log satırı yazar; dönüş değeri, devre kesici ve hata sayaçları ana modelinkidir.
const golgeEnv = { ...env, GEMINI_KARAR_GOLGE: 'gemini-decision-2' };
const golgeSatirlari = (satirlar) => satirlar.filter((l) => l.startsWith('karar-gölge ')).map((l) => JSON.parse(l.slice('karar-gölge '.length)));

test('golgeModeli: boş, ana modelle aynı ya da tanımsızsa null', () => {
  assert.equal(golgeModeli({}), null);
  assert.equal(golgeModeli({ GEMINI_KARAR_GOLGE: ' ' }), null);
  assert.equal(golgeModeli({ GEMINI_KARAR_GOLGE: 'gemini-decision-1' }), null);
  assert.equal(golgeModeli({ GEMINI_KARAR_GOLGE: ' gemini-decision-2 ' }), 'gemini-decision-2');
});

test('puanla gölge: sonuç ana modelden; yalnız ana puanı olan sorular gölgeye gider; satırda içerik yok', async () => {
  const { fetchFn, istekler } = ag([
    skorlu({ q0: skor({ 0: 0, 1: 1 }), q2: skor({ 0: 1, 1: 0 }) }),
    skorlu({ q0: skor({ 0: 0.5, 1: 0.5 }), q2: skor({ 0: 0.75, 1: 0.25 }) }),
  ]);
  const satirlar = [];
  const sonuc = await puanla({ yonerge: 'Y', metinler: ['gizli başlık a', 'b', 'c'], bantlar, soru: (m) => m, amac: 'x/puan', env: golgeEnv, fetchFn, bekle: async () => {}, log: (l) => satirlar.push(l) });
  assert.deepEqual(sonuc, [80, undefined, 0]);
  assert.deepEqual(istekler.map((i) => i.govde.model), ['gemini-decision-1', 'gemini-decision-2']);
  assert.deepEqual(Object.keys(istekler[1].govde.questions), ['q0', 'q2']);
  const g = golgeSatirlari(satirlar);
  assert.deepEqual(g.map(({ amac, t, a, g: gp }) => [amac, t, a, gp]), [['x/puan', 'puan', 80, 40], ['x/puan', 'puan', 0, 20]]);
  assert.match(g[0].id, /^[0-9a-f]{8}$/);
  assert.ok(!satirlar.some((l) => l.includes('gizli')));
});

test('esle gölge: ana karar değişmez, satırda iki noul', async () => {
  const n = (v) => ({ type: 'noul', noul: v });
  const { fetchFn } = ag([skorlu({ q0: n(0.75), q1: n(0.2) }), skorlu({ q0: n(0.6), q1: n(0.0123456) })]);
  const satirlar = [];
  const { ayni } = await esle({ yonerge: 'Y', ciftler: [{ a: '1', b: '2' }, { a: '3', b: '4' }], soru: (a, b) => `${a}|${b}`, amac: 'x/esle', env: golgeEnv, fetchFn, bekle: async () => {}, log: (l) => satirlar.push(l) });
  assert.deepEqual([...ayni], [0]);
  assert.deepEqual(golgeSatirlari(satirlar).map(({ t, a, g }) => [t, a, g]), [['esle', 0.75, 0.6], ['esle', 0.2, 0.0123]]);
});

test('gölge hatası: tek deneme, beklemez, devreyi açmaz, hata sayacına girmez, ana sonucu bozmaz', async () => {
  const n = (v) => ({ type: 'noul', noul: v });
  const { fetchFn, istekler } = ag([skorlu({ q0: n(0.9) }), durum(503), skorlu({ q0: n(0.9) })]);
  const b = beklemeler();
  const o = { yonerge: 'Y', ciftler: [{ a: '1', b: '2' }], soru: (a, c) => a + c, amac: 'x/esle', env: golgeEnv, fetchFn, bekle: b.bekle, log: sus };
  const ilk = await esle(o);
  assert.deepEqual([...ilk.ayni], [0]);
  assert.equal(istekler.length, 2); // gölge 503: yeniden denenmez
  assert.deepEqual(b.liste, []);
  assert.ok(!ayrintiKayitlari().some((s) => s.model === 'gemini-decision-2' && s.h503));
  const ikinci = await esle({ ...o, env }); // devre açılmadı: ana model yine sorulur
  assert.deepEqual([...ikinci.ayni], [0]);
  assert.equal(istekler.length, 3);
});

test('gölge kapalıyken tek istek, gölge satırı yok', async () => {
  const { fetchFn, istekler } = ag([skorlu({ q0: skor({ 0: 0, 1: 1 }) })]);
  const satirlar = [];
  await puanla({ yonerge: 'Y', metinler: ['a'], bantlar, soru: (m) => m, amac: 'x/y', env, fetchFn, bekle: async () => {}, log: (l) => satirlar.push(l) });
  assert.equal(istekler.length, 1);
  assert.equal(golgeSatirlari(satirlar).length, 0);
});
