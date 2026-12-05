// /ki-loven/ rehberinin zaman çizelgesi (src/data/ki-loven.json, elle tutulur) için saf yardımcılar.
// Doğrulayıcı build'de ve testte çalışır: kaynaksız, resmî olmayan alanlı ya da sırasız satır sayfaya giremez.

/** Yalnız resmî kaynaklar (ya da alt alanları). Medya kuruluşu yok. */
export const TILLATTE_DOMENER = [
  'regjeringen.no',
  'stortinget.no',
  'nkom.no',
  'datatilsynet.no',
  'digdir.no',
  'lovdata.no',
  'eur-lex.europa.eu',
  'digital-strategy.ec.europa.eu',
  'ec.europa.eu',
];

const MAANEDER = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const DATO = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

function gyldigDato(dato) {
  const m = typeof dato === 'string' ? dato.match(DATO) : null;
  if (!m) return false;
  const [, aar, mnd, dag] = m;
  if (mnd && (Number(mnd) < 1 || Number(mnd) > 12)) return false;
  if (dag) {
    const d = new Date(`${aar}-${mnd}-${dag}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.getUTCDate() === Number(dag);
  }
  return true;
}

/** Kısmi tarihi karşılaştırılabilir yapar: '2025-09' → '2025-09-00', '2027' → '2027-00-00'. */
export function sorteringsnokkel(dato) {
  const [aar, mnd = '00', dag = '00'] = dato.split('-');
  return `${aar}-${mnd}-${dag}`;
}

/** '2025-06-30' → '30. juni 2025', '2025-09' → 'september 2025', '2027' → '2027'. */
export function datoTekstKi(dato) {
  const [aar, mnd, dag] = dato.split('-');
  if (!mnd) return aar;
  const maaned = MAANEDER[Number(mnd) - 1];
  return dag ? `${Number(dag)}. ${maaned} ${aar}` : `${maaned} ${aar}`;
}

/** Tam gün sayısı (UTC gün başına göre). */
export function dagerSiden(dato, naa = new Date()) {
  const fra = Date.parse(`${dato}T00:00:00Z`);
  const til = Date.UTC(naa.getUTCFullYear(), naa.getUTCMonth(), naa.getUTCDate());
  return Math.round((til - fra) / 86_400_000);
}

function sjekkUrl(url, hvor) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`${hvor}: ugyldig url`);
  }
  if (u.protocol !== 'https:') throw new Error(`${hvor}: url må bruke https`);
  const vert = u.hostname.toLowerCase();
  if (!TILLATTE_DOMENER.some((d) => vert === d || vert.endsWith(`.${d}`))) throw new Error(`${hvor}: domene ${vert} er ikke en tillatt offentlig kilde`);
}

/** Dosya geçersizse Error atar. */
export function validerKiLoven(data) {
  if (!data || !Array.isArray(data.hendelser) || data.hendelser.length === 0) throw new Error('ki-loven.json: mangler hendelser');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.sistKontrollert ?? '') || !gyldigDato(data.sistKontrollert)) throw new Error('ki-loven.json: ugyldig sistKontrollert');
  if (typeof data.endret !== 'string' || Number.isNaN(Date.parse(data.endret)) || !/^\d{4}-\d{2}-\d{2}T/.test(data.endret)) {
    throw new Error('ki-loven.json: ugyldig endret');
  }
  let forrige = '';
  data.hendelser.forEach((h, i) => {
    const hvor = `ki-loven.json hendelse ${i + 1}`;
    if (!gyldigDato(h.dato)) throw new Error(`${hvor}: ugyldig dato`);
    if (typeof h.tekst !== 'string' || h.tekst.trim().length === 0) throw new Error(`${hvor}: mangler tekst`);
    if (!h.kilde || typeof h.kilde.navn !== 'string' || !h.kilde.navn.trim() || typeof h.kilde.url !== 'string') throw new Error(`${hvor}: mangler kilde`);
    sjekkUrl(h.kilde.url, hvor);
    const n = sorteringsnokkel(h.dato);
    if (n < forrige) throw new Error(`${hvor}: feil rekkefølge (eldst først)`);
    forrige = n;
  });
}
