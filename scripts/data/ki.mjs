// "Kunstig intelligens i Norge" sayfasının verisi: SSB 14365 (kişiler), SSB 14942 (şirketler) ve Eurostat isoc_eb_ai
// (Norveç, İsveç, Danimarka, AB). Saf dönüşümler; ağ işi hent-data.mjs'te (ki.test.mjs).
// Değer tahmin edilmez: kaynağın boş bıraktığı hücre null kalır.
import { lesJsonStat2 } from './ssb.mjs';

export const EUROSTAT_KILDE = {
  navn: 'Eurostat',
  url: 'https://ec.europa.eu/eurostat',
  data: 'https://ec.europa.eu/eurostat/databrowser/view/isoc_eb_ai/default/table',
  lisens: 'CC BY 4.0',
  lisensUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

export const EUROPA_LAND = ['NO', 'SE', 'DK', 'EU27_2020'];
const LAND_NAVN = { NO: 'Norge', SE: 'Sverige', DK: 'Danmark', EU27_2020: 'EU' };

// SSB 14942'nin etiketleri Nynorsk; sayfa Bokmål. Anlamı değiştirmeyen Bokmål karşılıkları; bilinmeyen kodda SSB etiketi kalır.
const BOKMAL = {
  '10-39': 'Industri, kraft- og vannforsyning, avløp, renovasjon og opprydding',
  '41-43': 'Bygg og anlegg',
  '46-47': 'Varehandel',
  '49-53': 'Transport og lagring',
  '55-56': 'Overnatting og servering',
  '58-63': 'IT- og medievirksomhet mv.',
  '68-75+77-82+95.1': 'Annen tjenesteyting',
  '02': '10–19 sysselsatte',
  '03': '20–49 sysselsatte',
  '04': '50–99 sysselsatte',
  '05': '100 sysselsatte eller flere',
  TekstAnalyse: 'Tekstanalyse',
  TaleTilMaskin: 'Talegjenkjenning',
  GenSkriftTale: 'Generering av tekst, tale eller programkode',
  GenBileteLyd: 'Generering av bilder, video eller lyd',
  BildeGjenKjenn: 'Bildegjenkjenning og bildebehandling',
  MaskinLaering: 'Maskinlæring for dataanalyse',
  AutoArbProsess: 'Automatisering av arbeidsprosesser eller beslutningsstøtte',
  MaskinBevegelse: 'Autonome roboter, droner og kjøretøy',
};
const navn = (kode, ssb) => BOKMAL[kode] ?? ssb ?? kode;

const ALDERSGRUPPER = ['16-24', '25-34', '35-44', '45-54', '55-64', '65-74', '75-79'];
const ALLE = '16-79';
const GENERATIV = 'BruktGenerativKI';
const BRUKER_KI = 'BrukarKunstigIntelli';

/** Eurostat isteği: 10+ çalışanlı şirketlerde en az bir yapay zekâ teknolojisi kullananların oranı, dört ülke/bölge. */
export function eurostatUrl() {
  const deler = ['format=JSON', 'lang=EN', 'size_emp=GE10', 'unit=PC_ENT', 'indic_is=E_AI_TANY', ...EUROPA_LAND.map((g) => `geo=${g}`)];
  return `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_eb_ai?${deler.join('&')}`;
}

const finn = (rader, krit) => rader.find((r) => Object.entries(krit).every(([k, v]) => r[k] === v))?.verdi ?? null;
const synkende = (a, b) => (b.andel ?? -Infinity) - (a.andel ?? -Infinity);
// Kaynak kod değiştirirse dönüşüm boş/null döndürür ve grafikler bütün build'i düşürür: önce hata ver, eski dosya kalsın.
function sjekkAndeler(tabell, verdier) {
  for (const v of verdier) if (v !== null && !(v >= 0 && v <= 100)) throw new Error(`SSB ${tabell}: verdi utenfor 0–100 (${v})`);
}

const perioder = (etiketter) => Object.keys(etiketter.Tid ?? etiketter.time ?? {}).sort();

/** SSB 14365: son üç ayda üretken yapay zekâ kullananlar (yüzde), 16–79 yaş, iki cinsiyet. */
export function kiBefolkning(json) {
  const { oppdatert, rader, etiketter } = lesJsonStat2(json);
  const aar = perioder(etiketter);
  if (aar.length === 0) throw new Error('SSB 14365: ingen perioder');
  const andel = (Tid, Kjonn = '0', Alder = ALLE, ContentsCode = GENERATIV) => finn(rader, { Tid, Kjonn, Alder, ContentsCode });
  const sisteAar = aar.at(-1);
  const forrigeAar = aar.at(-2);
  if (andel(sisteAar) === null) throw new Error('SSB 14365: mangler hovedtall (16–79 år, generativ KI)');
  sjekkAndeler('14365', rader.map((r) => r.verdi));
  return {
    oppdatert,
    sisteAar,
    andel: andel(sisteAar),
    forrige: forrigeAar ? { aar: forrigeAar, andel: andel(forrigeAar) } : null,
    serie: aar.map((a) => ({ aar: a, andel: andel(a) })),
    alder: ALDERSGRUPPER.map((g) => ({ gruppe: g, navn: etiketter.Alder?.[g] ?? g, andel: andel(sisteAar, '0', g) })),
    formal: {
      privat: andel(sisteAar, '0', ALLE, 'BruktKIprivat'),
      jobb: andel(sisteAar, '0', ALLE, 'BruktKIjobb'),
      utdanning: andel(sisteAar, '0', ALLE, 'BruktKIutdanning'),
    },
    kvinner: andel(sisteAar, '2'),
    menn: andel(sisteAar, '1'),
  };
}

/** SSB 14942: yapay zekâ teknolojisi kullanan şirketler (yüzde), sektör ve çalışan sayısına göre. */
export function kiForetak(json) {
  const { oppdatert, rader, etiketter } = lesJsonStat2(json);
  const aar = perioder(etiketter).at(-1);
  if (!aar) throw new Error('SSB 14942: ingen perioder');
  const v = (NACE2025, SyssGrpIKT, ContentsCode = BRUKER_KI) => finn(rader, { Tid: aar, NACE2025, SyssGrpIKT, ContentsCode });
  const naering = Object.keys(etiketter.NACE2025 ?? {})
    .filter((k) => k !== '_T')
    .map((kode) => ({ kode, navn: navn(kode, etiketter.NACE2025[kode]), andel: v(kode, '00') }))
    .sort(synkende);
  const storrelse = Object.keys(etiketter.SyssGrpIKT ?? {})
    .filter((k) => k !== '00')
    .map((kode) => ({ kode, navn: navn(kode, etiketter.SyssGrpIKT[kode]), andel: v('_T', kode) }));
  const teknologier = Object.keys(etiketter.ContentsCode ?? {})
    .filter((k) => k !== BRUKER_KI)
    .map((kode) => ({ kode, navn: navn(kode, etiketter.ContentsCode[kode]), andel: v('_T', '00', kode) }))
    .sort(synkende);
  if (v('_T', '00') === null || naering.length === 0 || storrelse.length === 0 || teknologier.length === 0) {
    throw new Error('SSB 14942: mangler hovedtall eller næringer');
  }
  sjekkAndeler('14942', rader.map((r) => r.verdi));
  return { oppdatert, aar, andel: v('_T', '00'), naering, storrelse, teknologier };
}

// Eurostat JSON-stat 2.0 yanıtındaki seyrek value nesnesini SSB okuyucusunun beklediği yoğun diziye çevirir.
function lesEurostat(json) {
  if (!json || !Array.isArray(json.size) || json.value == null) throw new Error('Uventet svar fra Eurostat');
  const antall = json.size.reduce((a, b) => a * b, 1);
  const value = Array.isArray(json.value) ? json.value : Array.from({ length: antall }, (_, i) => json.value[String(i)] ?? null);
  return lesJsonStat2({ ...json, class: 'dataset', value });
}

/** Eurostat: son yıl (Norveç'in değeri olan) dört ülke/bölge ve Norveç'in yıllara göre oranı; Norveç yoksa null. */
export function kiEuropa(json) {
  const { rader, etiketter } = lesEurostat(json);
  const aar = perioder(etiketter);
  const v = (geo, time) => finn(rader, { geo, time });
  const norgeSerie = aar.map((a) => ({ aar: a, andel: v('NO', a) })).filter((p) => p.andel !== null);
  if (norgeSerie.length === 0) return null;
  const sisteAar = norgeSerie.at(-1).aar;
  const land = EUROPA_LAND.map((kode) => ({ kode, navn: LAND_NAVN[kode], andel: v(kode, sisteAar) })).filter((l) => l.andel !== null);
  return { sisteAar, land, norgeSerie };
}

/**
 * Eurostat ikincil kaynak: istek ya da okuma başarısız olursa önceki dosyadaki europa korunur (yoksa null),
 * SSB verisi bekletilmez. hentJson: () => Promise<object>. vedFeil: hatayı veri alarmına yazar.
 */
export async function hentEuropa(hentJson, gammel, vedFeil = async () => {}) {
  try {
    const ny = kiEuropa(await hentJson());
    if (!ny) throw new Error('mangler tall for Norge');
    await vedFeil(null);
    return ny;
  } catch (err) {
    console.warn(`kunstig-intelligens.json: Eurostat ikke oppdatert (${err.message})`);
    await vedFeil(err);
    return gammel?.europa ?? null;
  }
}
