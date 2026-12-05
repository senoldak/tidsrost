// Ekonomi alanının "şu anki değer" satırları. /tall/ vitrini ve ekonomi kategori sayfasının bloğu aynı satırları
// buradan alır (metin tek yerde). Rakamlar yalnız src/data/*.json'dan gelir; değer yoksa '–' gösterilir.
// JSON'lar içe aktarma özniteliğiyle okunur ki modül node --test altında da yüklensin (okonomi-tall.test.ts).
import { tallTekst } from './graf.mjs';
import { datoTekst, kvartalTekst, maanedTekst, prosent } from './format.mjs';
import renteData from '../data/styringsrente.json' with { type: 'json' };
import prisData from '../data/prisstigning.json' with { type: 'json' };
import boligData from '../data/boligpriser.json' with { type: 'json' };
import arbeidData from '../data/arbeidsledighet.json' with { type: 'json' };
import valutaData from '../data/valutakurser.json' with { type: 'json' };

// kort: telefonda metin ve kaynak satırı yerine gösterilen tek satır (kaynak · dönem), rakam tarihsiz kalmasın.
export type TallRad = { url: string; navn: string; verdi: string; tekst: string; kilde: string; kort: string; gruppe: 'priser' | 'arbeid' | 'teknologi' };

/** Ekonomi bloğunda bağlantısı gösterilen temalar (sayfası üretilmişse). */
export const OKONOMI_TEMAER = ['norges-bank', 'oljefondet', 'ssb', 'finanstilsynet', 'skatteetaten', 'forbrukerradet', 'konkurransetilsynet'];

/** Blokta en çok bu kadar satır olur; haber akışı ilk ekrandan aşağı itilmesin. */
export const MAKS_RADER = 5;

export const radRente = (r: { rente: number; gjeldendeFra: string | null }): TallRad => ({
  url: '/styringsrenten/',
  navn: 'Styringsrenten nå',
  verdi: prosent(r.rente),
  tekst: r.gjeldendeFra ? `Gjeldende fra ${datoTekst(r.gjeldendeFra)}.` : 'Norges Banks styringsrente.',
  kilde: 'Norges Bank',
  kort: r.gjeldendeFra ? `Norges Bank · fra ${datoTekst(r.gjeldendeFra)}` : 'Norges Bank',
  gruppe: 'priser',
});

export const radPris = (p: { tolvMnd: number; sisteMaaned: string }): TallRad => ({
  url: '/prisstigning/',
  navn: 'Prisstigningen nå',
  verdi: `${tallTekst(p.tolvMnd)} %`,
  tekst: `Endring i konsumprisene siste tolv måneder, ${maanedTekst(p.sisteMaaned)}.`,
  kilde: 'SSB',
  kort: `SSB · tolv måneder, ${maanedTekst(p.sisteMaaned)}`,
  gruppe: 'priser',
});

export const radBolig = (b: { sisteKvartal: string; regioner: { kode: string; endringAar: number | null }[] }): TallRad => {
  const landet = b.regioner.find((r) => r.kode === 'TOTAL');
  return {
    url: '/boligpriser/',
    navn: 'Boligprisene nå',
    verdi: typeof landet?.endringAar === 'number' ? `${tallTekst(landet.endringAar)} %` : '–',
    tekst: `Endring i prisene på brukte boliger siste år, ${kvartalTekst(b.sisteKvartal)}.`,
    kilde: 'SSB',
    kort: `SSB · siste år, ${kvartalTekst(b.sisteKvartal)}`,
    gruppe: 'priser',
  };
};

export const radArbeid = (a: { prosent: number; sisteMaaned: string }): TallRad => ({
  url: '/arbeidsledighet/',
  navn: 'Arbeidsledigheten nå',
  verdi: `${tallTekst(a.prosent)} %`,
  tekst: `Arbeidsledige i prosent av arbeidsstyrken, ${maanedTekst(a.sisteMaaned)}.`,
  kilde: 'SSB',
  kort: `SSB · ${maanedTekst(a.sisteMaaned)}`,
  gruppe: 'arbeid',
});

export const radValuta = (v: { sisteDato: string; kurser: { kode: string; kurs: number; dato?: string }[] }): TallRad => {
  const eur = v.kurser.find((k) => k.kode === 'EUR');
  // Tarih euronun kendi gözlem günü; sisteDato başka bir para biriminin günü olabilir.
  const dato = datoTekst(eur?.dato ?? v.sisteDato);
  return {
    url: '/valutakurser/',
    navn: 'Valutakurser nå',
    verdi: eur ? `${tallTekst(eur.kurs, 2)} kr` : '–',
    tekst: `Én euro i norske kroner, Norges Banks kurs ${dato}.`,
    kilde: 'Norges Bank',
    kort: eur ? `Norges Bank · 1 euro, ${dato}` : `Norges Bank · ${dato}`,
    gruppe: 'priser',
  };
};

/** Yalnız /tall/ için (blok 5 satırla sınırlı). */
export const radBoliglan = (b: { rente: number; sisteMaaned: string }): TallRad => ({
  url: '/boliglansrente/',
  navn: 'Boliglånsrenten nå',
  verdi: `${tallTekst(b.rente, 2)} %`,
  tekst: `Gjennomsnittsrenten på nye boliglån til husholdninger, ${maanedTekst(b.sisteMaaned)}.`,
  kilde: 'SSB',
  kort: `SSB · ${maanedTekst(b.sisteMaaned)}`,
  gruppe: 'priser',
});

/** Yalnız /tall/ için. */
export const radStrom = (s: { iAlt: number; sisteKvartal: string }): TallRad => ({
  url: '/strompris/',
  navn: 'Strømprisen for husholdninger',
  verdi: `${tallTekst(s.iAlt, 1)} øre`,
  tekst: `Strøm og nettleie med avgifter per kWh for husholdninger, snitt for ${kvartalTekst(s.sisteKvartal)}.`,
  kilde: 'SSB',
  kort: `SSB · ${kvartalTekst(s.sisteKvartal)}`,
  gruppe: 'priser',
});

/** /tall/ "Teknologi" grubu ve teknoloji kategori bloğu (src/data/kunstig-intelligens.json, SSB 14365). */
export const radKi = (b: { andel: number | null; sisteAar: string }): TallRad => ({
  url: '/kunstig-intelligens-i-norge/',
  navn: 'Kunstig intelligens i Norge',
  verdi: typeof b.andel === 'number' ? `${tallTekst(b.andel, Number.isInteger(b.andel) ? 0 : 1)} %` : '–',
  tekst: `Andel 16–79 år som har brukt generative KI-verktøy siste tre måneder, ${b.sisteAar}.`,
  kilde: 'SSB',
  kort: `SSB · 16–79 år, ${b.sisteAar}`,
  gruppe: 'teknologi',
});

/** Ekonomi bloğunun satırları, sabit sırayla. */
export function okonomiRader(): TallRad[] {
  return [
    radRente(renteData as { rente: number; gjeldendeFra: string | null }),
    radPris(prisData),
    radBolig(boligData as { sisteKvartal: string; regioner: { kode: string; endringAar: number | null }[] }),
    radArbeid(arbeidData),
    radValuta(valutaData),
  ].slice(0, MAKS_RADER);
}
