// Kaynak: mecmua/site-ortak/baslik-adres/baslik-kural.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Haber başlığının kodla denetlenen ortak kuralları (10 Aralık 2026). Kurallar: mecmua/standartlar/BASLIK-VE-ADRES.md.
// Sitenin kendi başlık kapısı (kifobu/jendume baslikKontrol, tidsrost sjekkTittel, finfolis baslikKontrol) bu
// sorunları kendi listesine ekler; bot başlığı modele yeniden yazdırır, haber düşmez. Yalnız ölçülebilen, yanlış
// alarmı düşük kalıplar buradadır; "tek olgu", "tanınmayan şirketi tanıt" gibi yargılar istemdedir.
// Yalnız yeni yazılan başlıklara uygulanır; yayımlanmış başlıklar değiştirilmez.

export const BASLIK_EN_FAZLA = 80;

const METIN = {
  tr: {
    uzun: (n, s) => `Başlık ${n} karakter, en çok ${s}: tek olguyu söyle, ikinci olguyu ve ayrıntıyı spota bırak`,
    noktaliVirgul: 'Başlıkta noktalı virgül var: iki cümleyi birleştirme, tek olguyu söyle, ikincisini spota bırak',
    tire: 'Başlıkta uzun tire var: tek düz cümle kur',
    nokta: 'Başlık noktayla bitiyor: sondaki noktayı kaldır',
    kalip: (k) => `Başlıkta çeviri kokan ya da şişiren kalıp var ("${k}"): düz Türkçe fiil kullan (ör. "düştü", "satın aldı", "arttı")`,
  },
  en: {
    uzun: (n, s) => `The headline is ${n} characters, the limit is ${s}: state one fact and leave the rest to the standfirst`,
    noktaliVirgul: 'The headline has a semicolon: state one fact; move the second one to the standfirst',
    tire: 'The headline has a dash joining two clauses: write one plain sentence',
    nokta: 'The headline ends with a full stop: remove it',
    kalip: (k) => `The headline uses press-release wording ("${k}"): use a plain verb (raises, buys, cuts, launches)`,
  },
  nb: {
    uzun: (n, s) => `Tittelen er ${n} tegn, grensen er ${s}: si én ting og flytt resten til ingressen`,
    noktaliVirgul: 'Tittelen har semikolon: si én ting og flytt den andre til ingressen',
    tire: 'Tittelen har tankestrek mellom to setninger: skriv én enkel setning',
    nokta: 'Tittelen slutter med punktum: fjern det',
    kalip: (k) => `Tittelen bruker pressemeldingsspråk («${k}»): bruk et enkelt verb`,
  },
};

// Kalıplar: arşivde (9.308 başlık) sık görülen ve hiçbir okura bilgi katmayan biçimler.
// \b ve \w yalnız ASCII harfi tanır ("ö", "ş" kelime sınırı sayılır); Türkçe ve Norveççe kalıplar harf sınıfıyla kurulur.
const kelime = (govde) => new RegExp(`(?<!\\p{L})(?:${govde})(?!\\p{L})`, 'iu');
const KALIPLAR = {
  tr: [
    kelime('(?:düşüş|yükseliş|artış|kayıp|değer kaybı|toparlanma)\\p{L}*\\s+yaşa\\p{L}*'),
    kelime('tarafından'),
    kelime('önemli (?:ölçüde|bir şekilde)'),
    kelime('kayda değer'),
    kelime('yeni bir (?:dönem|çağ|sayfa)'),
  ],
  en: [
    /\bsecures?\b/i,
    /\bstreamlin\w*/i,
    /\bunveils?\b/i,
    /\bsignificantly\b/i,
    /\brevolutioni[sz]\w*/i,
    /\bgame[- ]chang\w*/i,
    /\bpoised to\b/i,
    /\bnew era\b/i,
  ],
  nb: [
    kelime('banebrytende'),
    kelime('betydelig\\p{L}*'),
    kelime('revolusjoner\\p{L}*'),
  ],
};

/**
 * Ortak başlık sorunları (boş dizi: sorun yok). dil: 'tr' | 'en' | 'nb'.
 * enFazla: haber için BASLIK_EN_FAZLA; derleme gibi sonuna ek alan başlıklar daha küçük sınır verir.
 * Yalnız uzun tire (—) sayılır: kısa tire tarih aralığında ("30 Kasım – 4 Aralık") ve tidsrost kapağının ana başlık/alt
 * başlık ayırıcısında (" – ") doğru kullanımdır.
 */
export function baslikKurallari(baslik = '', { dil = 'tr', enFazla = BASLIK_EN_FAZLA } = {}) {
  const m = METIN[dil] ?? METIN.tr;
  const b = String(baslik).trim();
  const sorunlar = [];
  const n = [...b].length;
  if (n > enFazla) sorunlar.push(m.uzun(n, enFazla));
  if (b.includes(';')) sorunlar.push(m.noktaliVirgul);
  if (b.includes('—')) sorunlar.push(m.tire);
  // "A.Ş." gibi kısaltmayla biten başlık noktalı kalabilir.
  if (/[^.]\.$/.test(b) && !/(?:^|[\s.])\p{Lu}\.$/u.test(b)) sorunlar.push(m.nokta);
  for (const re of KALIPLAR[dil] ?? []) {
    const k = b.match(re);
    if (k) sorunlar.push(m.kalip(k[0]));
  }
  return sorunlar;
}
