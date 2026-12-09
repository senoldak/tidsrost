// Kaynak: mecmua/site-ortak/lib/src/lib/lisans-notu.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Açık lisanslı veri için yazı sonu notu (9 Aralık 2026). CC BY ve CC BY-SA üç şey ister: kaynağı anmak, lisansı
// (bağlantısıyla) belirtmek, değişiklik yapıldığını söylemek. Yazı gövdesinde ya da ön bilgideki kaynaklarda bu
// kurumlardan birine bağlantı varsa not tek satır olarak çıkar; yazı metnine dokunulmaz (zincirin denetlenmiş metni
// değişmez, eski yazılar da notu alır).
// - lisansNotu({ govde, adresler = [], dil, site }) -> [{ onEk, lisans: { ad, url }, sonEk }] (lisans başına bir satır;
//   bağlantı yoksa boş dizi). dil 'nb' | 'tr' | 'en'; site notta adı geçen yayın.
// KURUMLAR, mecmua/yazi-isleri/kurallar/veri-lisanslari.json'daki CC BY kayıtlarıyla aynı alan adlarını taşır
// (mecmua'da site-ortak/lisans-notu-esitlik.test.mjs denetler).

const CC_BY = { ad: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };
const CC_BY_SA = { ad: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };

export const KURUMLAR = [
  { alan: 'ssb.no', lisans: CC_BY, ad: { nb: 'SSB', tr: 'SSB', en: 'Statistics Norway' } },
  { alan: 'nav.no', lisans: CC_BY, ad: { nb: 'Nav', tr: 'NAV', en: 'NAV' } },
  { alan: 'worldbank.org', lisans: CC_BY, ad: { nb: 'Verdensbanken', tr: 'Dünya Bankası', en: 'the World Bank' } },
  { alan: 'europa.eu', lisans: CC_BY, ad: { nb: 'EU', tr: 'Avrupa Birliği', en: 'the European Union' } },
  { alan: 'wipo.int', lisans: CC_BY, ad: { nb: 'WIPO', tr: 'WIPO', en: 'WIPO' } },
  { alan: 'iea.org', lisans: CC_BY, ad: { nb: 'IEA', tr: 'IEA', en: 'the IEA' } },
  { alan: 'uis.unesco.org', lisans: CC_BY_SA, ad: { nb: 'UNESCOs statistikkinstitutt', tr: 'UNESCO İstatistik Enstitüsü', en: 'the UNESCO Institute for Statistics' } },
];

// Bir kurumun alan adı altında kendi (açık olmayan) lisansıyla duran alt alanlar: not vermez (ECB'nin şartları CC BY değil;
// TED ve EUR-Lex 2011/833/AB yeniden kullanım kararıyla kullanılır).
export const HARIC = ['ecb.europa.eu', 'ted.europa.eu', 'eur-lex.europa.eu'];

const VE = { nb: 'og', tr: 've', en: 'and' };

function listele(adlar, dil) {
  if (adlar.length < 2) return adlar.join('');
  return `${adlar.slice(0, -1).join(', ')} ${VE[dil]} ${adlar.at(-1)}`;
}

function cumle(adlar, dil, site) {
  const k = listele(adlar, dil);
  if (dil === 'nb') return { onEk: `Tall fra ${k} er brukt under lisensen `, sonEk: ` og bearbeidet av ${site}.` };
  if (dil === 'tr') return { onEk: `${k} verileri `, sonEk: ` lisansıyla kullanıldı ve ${site} tarafından işlendi.` };
  return { onEk: `Data from ${k} are used under `, sonEk: ` and were adapted by ${site}.` };
}

function alanAdi(adres) {
  try {
    return new URL(adres).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function lisansNotu({ govde, adresler = [], dil, site }) {
  if (!(dil in VE)) throw new Error(`dil desteklenmiyor: ${dil}`);
  if (typeof site !== 'string' || !site) throw new Error('site adı gerekli');
  const tum = [...adresler, ...[...String(govde ?? '').matchAll(/\]\((https?:\/\/[^)\s]+)/g)].map((m) => m[1])];
  const altAlan = (a, k) => a === k || a.endsWith(`.${k}`);
  const alanlar = new Set(tum.map(alanAdi).filter((a) => a && !HARIC.some((h) => altAlan(a, h))));
  const bulunan = KURUMLAR.filter((k) => [...alanlar].some((a) => altAlan(a, k.alan)));
  const satirlar = [];
  for (const lisans of [CC_BY, CC_BY_SA]) {
    const adlar = bulunan.filter((k) => k.lisans === lisans).map((k) => k.ad[dil]);
    if (adlar.length) satirlar.push({ ...cumle(adlar, dil, site), lisans });
  }
  return satirlar;
}
