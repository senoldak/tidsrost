// Standartlar Faz 0: her sayfanın sonundaki tek yapay zekâ notu ve "Meld fra om feil" bağlantısı.
// Bot yazıları ve sahibin adıyla çıkan yazılar (yazar Şenol Dak ya da Forklart) farklı not alır.
// Sahibin yazısı (Forklart, Analyse) "Slik er saken laget" bölümünü alır: yazar, dil ve KI, tall ve kilder,
// (Analyse'de) metode, ansvar. produksjon ki-redigert olsa da sahibin yazısı bu bölümü alır.
// Zincir notu yalnız sahibin olmayan ki-redigert yazılar için kalır.
// Rapor dizisi bölümü (ön bilgide dizi + produksjon ki-redigert, erSerieKjede): Şenol Dak yazar değil, yalnız redaktör;
// önce bu kural gelir, sahip notundan ve zincir notundan önce (SERIE_NOTAT). Elle yazılmış dizi yazısı kartını korur.
// Not yalnız görünür metindir; JSON-LD'ye girmez. redaksjon.json içindeki visKiMerking bu notu etkilemez.
export const EPOST = 'redaksjon@tidsrost.com';
export const REDAKTOR = 'Şenol Dak';
export const KJEDE_PRODUKSJON = 'ki-redigert';

export const BOT_NOTAT = 'Saken er skrevet automatisk med KI.';
// Kısa özet (standardrapport, forfatter sayfası); makalede EIER_RADER gösterilir.
export const EIER_NOTAT =
  'Skrevet på tyrkisk av forfatteren og oversatt til norsk med KI-verktøy, som også er brukt til språkvask. KI er ikke brukt til innhold, vinkling eller tall. Alle tall er hentet fra offisielle kilder og kontrollert av forfatteren og maskinelt.';
export const EIER_TITTEL = 'Slik er saken laget';
/** @typedef {{ etikett: string, tekst: string, lenke?: { parca: string, adres: string } }} Rad */
/** @type {Rad[]} */
export const EIER_RADER = [
  {
    etikett: 'Forfatter',
    tekst: `Saken er skrevet av ${REDAKTOR}, utgiver og redaktør i tidsrøst. Valg av tema, data og vinkling, og alle beregninger, er gjort av forfatteren.`,
  },
  {
    etikett: 'Språk og KI',
    tekst:
      'Saken er skrevet på tyrkisk og oversatt til norsk med KI-verktøy, som også er brukt til språkvask. Forfatteren har lest og godkjent den norske teksten og kontrollert oversettelsen med flere verktøy. KI er ikke brukt til innhold, vinkling eller tall, og er aldri en kilde.',
  },
  {
    etikett: 'Tall og kilder',
    tekst:
      'Alle tall er hentet fra offisielle kilder, som er oppført under «Kilder». Tallene er kontrollert mot kildene, både av forfatteren og maskinelt, før publisering.',
  },
];
/** @type {Rad} */
export const METODE_RAD = { etikett: 'Metode', tekst: 'Beregningene er forklart under «Slik regnet vi».' };
export const ANSVAR_RAD = {
  etikett: 'Ansvar',
  tekst: 'Redaktøren har det redaksjonelle ansvaret for saken. tidsrøst følger Vær Varsom-plakaten som rettesnor.',
  lenke: { parca: 'Vær Varsom-plakaten', adres: '/redaksjonelle-prinsipper/' },
};
export const KI_SIDE = { tekst: 'Slik bruker vi KI →', href: '/bruk-av-ki/' };
export const KJEDE_NOTAT =
  'Saken er skrevet med KI-verktøy. Tall og sitater er kontrollert mot offisielle kilder, og redaksjonen har lest og godkjent saken før publisering.';
export const SERIE_NOTAT =
  'Saken ble laget av KI-agentene i redaksjonskjeden vår; tallene ble kontrollert mot sidene i rapporten; Şenol Dak leste den og godkjente den for publisering.';
export const SERIE_SIGNATUR = `Redaktør: ${REDAKTOR}`;
export const LENKE_TEKST = 'Meld fra om feil →';

// Rapor dizisi bölümü, zincirin yazısı: dizi alanı var ve produksjon ki-redigert.
export const erSerieKjede = ({ dizi, produksjon } = {}) => !!dizi && produksjon === KJEDE_PRODUKSJON;

// Kapak ve sosyal görsellerin imza adı (fm: ön bilgi). Dizi bölümünde kimse imzalanmaz (undefined): zincir author'a
// Şenol Dak yazsa da kapakta ve paylaşım görselinde kişi adı çıkmaz. Elle yazılmış dizi yazısı yazarını korur.
export const imzaForfatter = (fm = {}) => (erSerieKjede({ dizi: fm.dizi, produksjon: fm.produksjon }) ? undefined : fm.author);

// Görünen yazar satırı: dizi bölümünde "Redaktør: Şenol Dak", başka yazıda null (olağan yazar satırı).
export const signaturLinje = (sak = {}) => (erSerieKjede(sak) ? SERIE_SIGNATUR : null);

// Sahibin adıyla çıkan yazı: yazar Şenol Dak ya da sjanger forklart.
// Dizi bölümünde Şenol Dak yazar değildir: hiçbir koşulda sahibin yazısı sayılmaz.
export const erEierSak = ({ author, sjanger, dizi, produksjon } = {}) =>
  !erSerieKjede({ dizi, produksjon }) && (author === REDAKTOR || sjanger === 'forklart');

// Yazı işleri zincirinin yazısı: produksjon ki-redigert ve sahibin yazısı değil. Dizi bölümü burada false döner
// (kendi notu var); istatistik "zincir" sayarken erSerieKjede'yi de sayar.
export const erKjedeSak = ({ produksjon, author, sjanger, dizi } = {}) =>
  produksjon === KJEDE_PRODUKSJON && !erSerieKjede({ dizi, produksjon }) && !erEierSak({ author, sjanger });

// Döner: { tekst, lenkeTekst, href, eier, kjede, serie, rader? }. url: sayfanın tam adresi.
// Sahibin yazısında rader = "Slik er saken laget" satırları (Analyse'de metode satırı da).
/** @param {{ author?: string, sjanger?: string, produksjon?: string, dizi?: unknown, tittel?: string, url?: string, epost?: string, bot?: boolean }} [sak] */
export function kiNotat({ author, sjanger, produksjon, dizi, tittel, url, epost = EPOST, bot = false } = {}) {
  const serie = !bot && erSerieKjede({ dizi, produksjon });
  const eier = !bot && !serie && erEierSak({ author, sjanger });
  const kjede = serie || (!bot && !eier && erKjedeSak({ produksjon, author, sjanger }));
  const href = `mailto:${epost}?subject=${encodeURIComponent(`Feil i saken: ${tittel}`)}&body=${encodeURIComponent(url)}`;
  const rader = eier ? [...EIER_RADER, ...(sjanger === 'analyse' ? [METODE_RAD] : []), ANSVAR_RAD] : undefined;
  return { tekst: serie ? SERIE_NOTAT : kjede ? KJEDE_NOTAT : eier ? EIER_NOTAT : BOT_NOTAT, lenkeTekst: LENKE_TEKST, href, eier, kjede, serie, rader };
}
