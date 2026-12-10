// Kaynak: mecmua/site-ortak/baslik-adres/haber-adresi.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Yeni haberin adresi (slug) başlıktan (10 Aralık 2026). Kurallar: mecmua/standartlar/BASLIK-VE-ADRES.md.
// Eski üreticiler başlığın tamamını 80 karaktere kadar alıp kesiyordu: jendume'de 742, finfolis'te 340 adres kelime
// ortasında bitti ("...-artificial-in"), kifobu'da adresler "-icin", "-ve" ile bitti. Bu üretici adresi kelime
// sınırında en çok ADRES_EN_FAZLA karaktere indirir ve kesilen adresin sonundaki bağlaçları atar. 70: hedef başlık boyu
// 50-70 olduğu için çoğu başlık adrese tam sığar; çoğu başlıkta sondaki fiil de adrese girer. Yalnız yeni haberler için çağrılır;
// yayımlanmış adresler değişmez (Google'daki adres ve dış bağlantılar bozulmasın).

export const ADRES_EN_FAZLA = 70;

const HARF = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c', æ: 'ae', ø: 'o', å: 'a', ß: 'ss' };

// Kesilen adresin sonunda anlam taşımayan kelimeler (dile göre). Ortadakiler kalır: "...-ve-..." okunurluk için gerekli olabilir.
const SON_ATILAN = {
  tr: ['ve', 'ile', 'icin', 'bir', 'olarak', 'da', 'de', 'ki', 'mi', 'gibi', 'daha', 'en', 'cok', 'ya', 'veya', 'kadar', 'sonra', 'once', 'gore', 'uzere', 'arasinda', 'yeni'],
  en: ['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'by', 'as', 'at', 'from', 'its', 'is', 'are', 'after', 'into', 'over', 'new'],
  nb: ['og', 'i', 'pa', 'for', 'til', 'med', 'av', 'en', 'et', 'ei', 'som', 'er', 'har', 'den', 'det', 'de', 'etter', 'om', 'fra', 'mot', 'ved', 'under', 'ny', 'nye'],
};

/** Başlığı ASCII kelimelere çevirir. Kesme işaretinden sonraki ek atılır: "Mailchimp'i" → "mailchimp". */
export function adresKelimeleri(baslik = '') {
  return String(baslik)
    // tr-TR küçültmesi: "I" → "ı", "İ" → "i"; ı aşağıda "i"ye döner, İngilizce ve Norveççe adlar da doğru çıkar.
    .toLocaleLowerCase('tr-TR')
    .replace(/[ığüşöçæøåß]/g, (h) => HARF[h])
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/(\p{L})['’](\p{L}+)/gu, '$1')
    .replace(/(\d)[.,](\d)/g, '$1-$2')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Başlıktan adres: kelime ortasından kesilmez, sonda bağlaç kalmaz, en çok `enFazla` karakter.
 * dil: 'tr' | 'en' | 'nb' (sondan atılacak kelime listesi). Boş başlıkta boş dize döner; çağıran yedek ad verir.
 */
export function haberAdresi(baslik = '', { dil = 'tr', enFazla = ADRES_EN_FAZLA } = {}) {
  const atilan = new Set(SON_ATILAN[dil] ?? SON_ATILAN.tr);
  const kelimeler = adresKelimeleri(baslik);
  const secilen = [];
  let uzunluk = 0;
  for (const k of kelimeler) {
    const ek = (secilen.length ? 1 : 0) + k.length;
    if (uzunluk + ek > enFazla) break;
    secilen.push(k);
    uzunluk += ek;
  }
  // Tek kelime bile sığmıyorsa (çok uzun bileşik ad) kelime kesilmek zorunda; başka yol yok.
  if (!secilen.length && kelimeler.length) return kelimeler[0].slice(0, enFazla);
  // Başlık sığdıysa olduğu gibi kalır; kesildiyse yarım kalan sondaki bağlaçlar ("-icin", "-ve", "-the") atılır.
  if (secilen.length < kelimeler.length) while (secilen.length > 1 && atilan.has(secilen.at(-1))) secilen.pop();
  return secilen.join('-');
}
