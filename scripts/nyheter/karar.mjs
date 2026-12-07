// Kaynak: mecmua/site-ortak/gemini/karar.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Gemini Decisions API istemcisi (gemini-decision-1): önem puanı ve aynı-olay eşleştirmesi için sınıflandırma soruları.
// Soruları parçalara böler (istek başına en çok 1.000 soru, dakikada en çok 45.000 tahmini giriş tokeni), 429 ve
// geçici hatalarda yeniden dener, güvenlik reddinde parçayı ikiye böler. Hata fırlatmaz: her soru anahtarı ya
// `cevaplar`'dadır (cevap, ya da güvenlik reddiyle null) ya da `basarisiz`'dadır; çağıran eski yola düşer.
import { kullanimEkle, hataEkle } from './kullanim.mjs';

export const KARAR_MODELI = 'gemini-decision-1';
export const KARAR_URL = 'https://generativelanguage.googleapis.com/v1beta/decisions';
export const KARAR_TPM = 45_000;
const AZAMI_SORU = 1_000;
const PENCERE_MS = 60_000;
const ARA = [5_000, 20_000]; // geçici hatada deneme araları
const ZAMAN_ASIMI = 45_000;
// Belgelenmiş güvenlik hata kodları (400 gövdesi); gevşek bir blocked eşleşmesi yanlış pozitif verir.
const GUVENLIK_KODU = /"code"\s*:\s*"(safety|prohibited_content|blocklist|image_safety|content_blocked)"/i;

export function kararAcik(env = process.env) {
  // `node --test` altında (NODE_TEST_CONTEXT) varsayılan süreç ortamı kapalı sayılır: geliştiricinin gerçek
  // GEMINI_API_KEY'i testlerde gerçek Decisions isteği göndermesin. Açıkça verilen env nesnesi etkilenmez.
  if (env === process.env && process.env.NODE_TEST_CONTEXT) return false;
  return env.GEMINI_KARAR !== '0' && !!env.GEMINI_API_KEY;
}

// Karakter başına token, gerçek sayımdan düşük kalmasın diye 2,8 (7 Aralık 2026 ölçümü, usage.total_input_tokens:
// 3,5 ile tahmin gerçeğin İngilizcede %92'si, Türkçede %91'i, Norveççede %78'iydi; 2,8 ile %98–115).
export function tokenTahmini(metin) {
  return Math.ceil(String(metin).length / 2.8);
}

// Süreç boyunca son dakikada gönderilen tahmini tokenlar (hız sınırı).
let gonderilen = [];
// Devre kesici: kesinti (ağ/5xx/ikinci 429/401-403-404/düz 400) görülünce süreç boyunca Decisions çağrılmaz;
// aksi halde her parça tam yeniden deneme çizelgesini (~6 dk) yürütür. Düz 400 parça başına değil istek/yapılandırma
// sorunu olduğundan o da keser. Güvenlik reddi kesmez.
let devre = false;
let devreLogladi = false;
export function kararSifirla() {
  gonderilen = [];
  devre = false;
  devreLogladi = false;
}

async function hizBekle(tahmin, bekle) {
  const simdi = Date.now();
  gonderilen = gonderilen.filter((g) => g.t > simdi - PENCERE_MS);
  const toplam = gonderilen.reduce((n, g) => n + g.token, 0);
  if (toplam > 0 && toplam + tahmin > KARAR_TPM) {
    await bekle(PENCERE_MS);
    gonderilen = [];
  }
  gonderilen.push({ t: Date.now(), token: tahmin });
}

// Tek parça için bir istek (yeniden denemeli). Dönüş: { durum: 'tamam', cevaplar } | 'guvenlik' | 'basarisiz'.
// hiz: her denemeden önce çağrılır (dakikalık token hesabı; yeniden gönderilen istek de aynı tokenları harcar).
async function parcaIste({ girdi, sorular, amac, anahtar, fetchFn, bekle, log, hiz = async () => {} }) {
  const init = {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': anahtar },
    body: JSON.stringify({ model: KARAR_MODELI, input: girdi, questions: sorular }),
  };
  let kotaDenendi = false;
  let kesinti = false; // son deneme geçici hatayla bittiyse true
  let kotaSonrasi = false; // 429 beklemesinden sonraki deneme: geçici hata beklemesi eklenmez
  for (let deneme = 1; deneme <= 3; deneme++) {
    if (deneme > 1 && !kotaSonrasi) await bekle(ARA[deneme - 2]);
    kotaSonrasi = false;
    kesinti = false;
    await hiz();
    let res;
    try {
      res = await fetchFn(KARAR_URL, { ...init, signal: AbortSignal.timeout(ZAMAN_ASIMI) });
    } catch (e) {
      hataEkle(KARAR_MODELI, amac, 0); // ağ hatası: sayaç satırı oluşur, 429/5xx sayılmaz
      log(`  karar: ağ hatası (${String(e?.name ?? e)}), deneme ${deneme}/3`);
      kesinti = true;
      continue;
    }
    if (res.status === 429) {
      hataEkle(KARAR_MODELI, amac, 429);
      if (kotaDenendi) {
        log('  karar: kota (429) yeniden denemede de sürdü, parça başarısız');
        return { durum: 'basarisiz', kesinti: true };
      }
      kotaDenendi = true;
      const sn = Number(res.headers?.get?.('retry-after'));
      await bekle(Math.min(Number.isFinite(sn) && sn > 0 ? sn : 60, 60) * 1000);
      deneme--; // kota beklemesi geçici hata denemesinden sayılmaz
      kotaSonrasi = true;
      continue;
    }
    if (res.status === 400) {
      const govde = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
      hataEkle(KARAR_MODELI, amac, 400);
      if (GUVENLIK_KODU.test(govde)) return { durum: 'guvenlik' };
      log('  karar: 400 (istek reddedildi)');
      return { durum: 'basarisiz', kesinti: true };
    }
    if (!res.ok) {
      hataEkle(KARAR_MODELI, amac, res.status);
      if (res.status >= 500) {
        log(`  karar: ${res.status}, deneme ${deneme}/3`);
        kesinti = true;
        continue;
      }
      log(`  karar: ${res.status}, yeniden denenmez`);
      return { durum: 'basarisiz', kesinti: [401, 403, 404].includes(res.status) };
    }
    const j = await res.json().catch(() => null);
    const cevaplar = j?.answers;
    if (!cevaplar || typeof cevaplar !== 'object' || !Object.keys(cevaplar).length) {
      hataEkle(KARAR_MODELI, amac, 200);
      log('  karar: yanıtta answers yok ya da boş');
      return { durum: 'basarisiz' };
    }
    kullanimEkle({ promptTokenCount: j?.usage?.total_input_tokens ?? 0 }, { model: KARAR_MODELI, amac });
    return { durum: 'tamam', cevaplar };
  }
  return { durum: 'basarisiz', kesinti };
}

export async function kararSor({
  girdi,
  sorular,
  amac,
  env = process.env,
  fetchFn = fetch,
  bekle = (ms) => new Promise((r) => setTimeout(r, ms)),
  log = console.log,
}) {
  const cevaplar = {};
  const basarisiz = new Set();
  const anahtar = env.GEMINI_API_KEY;
  const girdiToken = tokenTahmini(girdi);

  // Parçalama: sırayla topla; token tahmini ya da soru sayısı sınırı aşılacaksa yeni parça.
  const parcalar = [];
  let simdiki = [];
  let token = girdiToken;
  for (const k of Object.keys(sorular)) {
    const t = tokenTahmini(JSON.stringify(sorular[k]));
    if (simdiki.length && (token + t > KARAR_TPM || simdiki.length >= AZAMI_SORU)) {
      parcalar.push(simdiki);
      simdiki = [];
      token = girdiToken;
    }
    simdiki.push(k);
    token += t;
  }
  if (simdiki.length) parcalar.push(simdiki);

  async function isle(anahtarlar) {
    if (devre) {
      for (const k of anahtarlar) basarisiz.add(k);
      return;
    }
    const alt = Object.fromEntries(anahtarlar.map((k) => [k, sorular[k]]));
    const tahmin = girdiToken + anahtarlar.reduce((n, k) => n + tokenTahmini(JSON.stringify(sorular[k])), 0);
    const s = await parcaIste({ girdi, sorular: alt, amac, anahtar, fetchFn, bekle, log, hiz: () => hizBekle(tahmin, bekle) });
    if (s.durum === 'tamam') {
      for (const k of anahtarlar) {
        if (k in s.cevaplar) cevaplar[k] = s.cevaplar[k];
        else basarisiz.add(k);
      }
    } else if (s.durum === 'guvenlik') {
      if (anahtarlar.length === 1) {
        log(`  karar: ${anahtarlar[0]} güvenlik reddi, cevapsız`);
        cevaplar[anahtarlar[0]] = null;
      } else {
        const orta = Math.ceil(anahtarlar.length / 2);
        await isle(anahtarlar.slice(0, orta));
        await isle(anahtarlar.slice(orta));
      }
    } else {
      for (const k of anahtarlar) basarisiz.add(k);
      if (s.kesinti) devre = true;
    }
  }

  if (devre && !devreLogladi) {
    devreLogladi = true;
    log('  karar: önceki kesinti nedeniyle Decisions atlanıyor, eski yola düşülür');
  }
  for (const p of parcalar) {
    await isle(p);
    // Parçanın hepsi güvenlik reddi gibi görünüyorsa yanlış okunmuş bir 400 olabilir: toptan null yerine başarısız say.
    if (p.length > 1 && p.every((k) => cevaplar[k] === null)) {
      log('  karar: parçanın tamamı güvenlik reddi göründü, şüpheli; başarısız sayılıyor');
      for (const k of p) {
        delete cevaplar[k];
        basarisiz.add(k);
      }
    }
  }
  if (devre && !devreLogladi) {
    devreLogladi = true;
    log('  karar: kesinti görüldü, süreç boyunca Decisions atlanacak');
  }
  return { cevaplar, basarisiz };
}

// Soru metni: boşlukları tek boşluğa indirir, kırpar, keser (satır sonu ve fazla boşluk soruya sızmasın).
export function soruMetni(metin, azami = 300) {
  return String(metin ?? '').replace(/\s+/g, ' ').trim().slice(0, azami);
}

// Score cevabını 0-100 tam sayıya çevirir: round(Σ p_k × temsil_k). probabilities yoksa null.
export function puanCevir(cevap, temsiller) {
  const p = cevap?.probabilities;
  if (!p || typeof p !== 'object') return null;
  let toplam = 0;
  let goruldu = false;
  temsiller.forEach((t, k) => {
    const ham = p[String(k)];
    const v = typeof ham === 'number' ? ham : NaN;
    if (Number.isFinite(v)) {
      toplam += v * t;
      goruldu = true;
    }
  });
  if (!goruldu) return null; // sonlu olasılık yok: puan uydurulmaz
  return Math.max(0, Math.min(100, Math.round(toplam)));
}

// Metinleri puanlar; sonuç metinlerle hizalı. undefined = parça başarısız (yedek yola), null = cevapsız (puansız).
export async function puanla({ yonerge, metinler, bantlar, soru, amac, ...secenek }) {
  if (!metinler.length) return [];
  const criteria = bantlar.map((b) => b.etiket);
  const temsiller = bantlar.map((b) => b.temsil);
  const sorular = Object.fromEntries(metinler.map((m, i) => [`q${i}`, { type: 'score', instructions: soru(m), criteria }]));
  const { cevaplar, basarisiz } = await kararSor({ girdi: yonerge, sorular, amac, ...secenek });
  const log = secenek.log ?? console.log;
  return metinler.map((_, i) => {
    const k = `q${i}`;
    if (basarisiz.has(k) || !(k in cevaplar)) return undefined;
    if (cevaplar[k] === null) return null; // yalnız güvenlik reddi: puansız kalır
    const puan = puanCevir(cevaplar[k], temsiller);
    if (puan === null) {
      // Bozuk cevap sessizce puansız bırakılmaz: sayaçta görünür, çağıran yedek yola düşer.
      hataEkle(KARAR_MODELI, amac, 'bozuk');
      log(`  karar: ${k} cevabı bozuk (olasılık yok), yedek yola`);
      return undefined;
    }
    return puan;
  });
}

export const ESIK_AYNI = 0.7;

// Çiftlerin aynı olay olup olmadığını sorar. ayni: noul >= esik olan çift indeksleri; basarisiz: cevap alınamayanlar.
export async function esle({ yonerge, ciftler, soru, kriter, esik = ESIK_AYNI, amac, ...secenek }) {
  const ayni = new Set();
  const basarisiz = new Set();
  if (!ciftler.length) return { ayni, basarisiz };
  const sorular = Object.fromEntries(ciftler.map((c, i) => [`q${i}`, { type: 'noul', instructions: soru(c.a, c.b), criteria: kriter }]));
  const sonuc = await kararSor({ girdi: yonerge, sorular, amac, ...secenek });
  ciftler.forEach((_, i) => {
    const c = sonuc.cevaplar[`q${i}`];
    const n = c?.noul;
    if (sonuc.basarisiz.has(`q${i}`) || typeof n !== 'number' || !Number.isFinite(n)) basarisiz.add(i); // cevapsız ya da sayısal olmayan noul
    else if (n >= esik) ayni.add(i);
  });
  return { ayni, basarisiz };
}
