// Yazar sayfasındaki zaman yolu: her ay bir durak, içinde o ayın yazı sayısı. Derlemede durakları, tarayıcıda süzmeyi hesaplar.
// Dört sitede aynı dosya (finfolis, kifobu, jendume, tidsrost).
import { kelimeler, normalle } from './arama-cekirdek.mjs';

/** Yol ilk açılışta en fazla bu kadar ay gösterir; eskiler yıl düğmesiyle açılır. */
export const SON_AY = 12;

/** 'YYYY-MM', verilen saat dilimine göre. */
export const ayAnahtari = (tarih, saatDilimi) => new Date(tarih).toLocaleDateString('sv-SE', { timeZone: saatDilimi }).slice(0, 7);

/**
 * Yazısı olan aylar, eskiden yeniye.
 * @param {string[]} anahtarlar her yazının 'YYYY-MM' anahtarı
 * @returns {{ ay: string, adet: number }[]}
 */
export function duraklar(anahtarlar) {
  const adet = new Map();
  for (const a of anahtarlar) adet.set(a, (adet.get(a) ?? 0) + 1);
  return [...adet].map(([ay, n]) => ({ ay, adet: n })).sort((a, b) => (a.ay < b.ay ? -1 : 1));
}

/** Yolun eğrisi: takvim ayına bağlı yükseklik (yüzde). Komşu aylar hep aynı eğride buluşur, yıl dönümünde de kırılmaz. */
const DALGA = [63, 56.5, 43.5, 37, 43.5, 56.5];
export const dalga = (ay) => (Number(ay.slice(5, 7)) - 1) % DALGA.length;
export const yukseklik = (ay) => DALGA[dalga(ay)];

/** Seçili yıl yoksa son SON_AY durak, varsa o yılın durakları. */
export const gorunenAylar = (aylar, yil) => (yil ? aylar.filter((a) => a.startsWith(yil)) : aylar.slice(-SON_AY));

/**
 * Yazıyı süzer: donem '' (tümü), 'YYYY' ya da 'YYYY-MM'; sorgudaki her kelime metinde geçmeli (harf ve aksan duyarsız).
 * @param {{ ay: string, metin: string }[]} yazilar metin: normalle() ile sadeleşmiş başlık ve özet
 * @returns {boolean[]}
 */
export function suz(yazilar, donem, sorgu) {
  const ks = kelimeler(sorgu);
  return yazilar.map((y) => y.ay.startsWith(donem) && ks.every((k) => y.metin.includes(k)));
}

export { normalle };
