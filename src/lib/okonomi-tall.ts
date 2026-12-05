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

export type TallRad = { url: string; navn: string; verdi: string; tekst: string; kilde: string; gruppe: 'priser' | 'arbeid' };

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
  gruppe: 'priser',
});

export const radPris = (p: { tolvMnd: number; sisteMaaned: string }): TallRad => ({
  url: '/prisstigning/',
  navn: 'Prisstigningen nå',
  verdi: `${tallTekst(p.tolvMnd)} %`,
  tekst: `Endring i konsumprisene siste tolv måneder, ${maanedTekst(p.sisteMaaned)}.`,
  kilde: 'SSB',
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
    gruppe: 'priser',
  };
};

export const radArbeid = (a: { prosent: number; sisteMaaned: string }): TallRad => ({
  url: '/arbeidsledighet/',
  navn: 'Arbeidsledigheten nå',
  verdi: `${tallTekst(a.prosent)} %`,
  tekst: `Arbeidsledige i prosent av arbeidsstyrken, ${maanedTekst(a.sisteMaaned)}.`,
  kilde: 'SSB',
  gruppe: 'arbeid',
});

export const radValuta = (v: { sisteDato: string; kurser: { kode: string; kurs: number }[] }): TallRad => {
  const eur = v.kurser.find((k) => k.kode === 'EUR');
  return {
    url: '/valutakurser/',
    navn: 'Valutakurser nå',
    verdi: eur ? `${tallTekst(eur.kurs, 2)} kr` : '–',
    tekst: `Én euro i norske kroner, Norges Banks kurs ${datoTekst(v.sisteDato)}.`,
    kilde: 'Norges Bank',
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
  gruppe: 'priser',
});

/** Yalnız /tall/ için. */
export const radStrom = (s: { iAlt: number; sisteKvartal: string }): TallRad => ({
  url: '/strompris/',
  navn: 'Strømprisen for husholdninger',
  verdi: `${tallTekst(s.iAlt, 1)} øre`,
  tekst: `Strøm og nettleie med avgifter per kWh for husholdninger, snitt for ${kvartalTekst(s.sisteKvartal)}.`,
  kilde: 'SSB',
  gruppe: 'priser',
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
