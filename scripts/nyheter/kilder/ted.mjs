// TED (Tenders Electronic Daily): Norveç'teki kamu alımları.
//  - Haftalık özet: pazartesi–çarşamba, geçen haftanın ilan ve sözleşmeleri.
//  - Büyük sözleşme: belirtilen değeri STOR_KONTRAKT_NOK'u aşan sözleşme verildiğinde tek haber.
// API: TED Search API v3, anahtarsız (docs.ted.europa.eu). Norveç AEA üyesi olduğu için eşik üstü ilanlarını TED'de yayımlar.
import { USER_AGENT } from '../lib.mjs';
import { cpvOmrade } from './cpv-nb.mjs';

const SOK_URL = 'https://api.ted.europa.eu/v3/notices/search';
// data.europa.eu'daki resmî TED veri setinin (Publications Office) lisansı: COM_REUSE.
const LISENS = 'EU-kommisjonens gjenbruksvedtak 2011/833/EU';
const SIDE = 250;
const MAKS_SIDER = 20;
export const FELTER = ['publication-number', 'publication-date', 'notice-type', 'buyer-name', 'buyer-city', 'winner-name',
  'classification-cpv', 'total-value', 'total-value-cur', 'links'];

const TYPER = {
  'cn-standard': 'utlysning', 'cn-social': 'utlysning',
  'can-standard': 'tildeling', 'can-social': 'tildeling',
};

// TED çok dilli alanları { eng: ['...'] } ya da { mul: ['...'] } biçiminde verir; ad kaydın kendi dilindedir.
const forste = (v) => {
  if (v == null) return null;
  if (Array.isArray(v)) return v[0] ?? null;
  if (typeof v === 'object') return forste(Object.values(v)[0]);
  return String(v);
};

export function lesKunngjoring(r) {
  const dato = String(r['publication-date'] ?? '').slice(0, 10);
  const verdi = Number(r['total-value']);
  return {
    nr: r['publication-number'],
    dato,
    tid: new Date(`${dato}T12:00:00Z`),
    type: TYPER[r['notice-type']] ?? null,
    kjoper: forste(r['buyer-name']),
    by: forste(r['buyer-city']),
    vinner: forste(r['winner-name']),
    omrade: cpvOmrade(forste(r['classification-cpv'])),
    verdiNok: forste(r['total-value-cur']) === 'NOK' && Number.isFinite(verdi) && verdi > 0 ? verdi : null,
    url: r.links?.html?.ENG ?? `https://ted.europa.eu/en/notice/-/detail/${r['publication-number']}`,
  };
}

const tedDato = (iso) => iso.replaceAll('-', '');

// fra/til: 'YYYY-MM-DD' (dahil). Yarım sonuçla haber çıkmasın diye her hata fırlatılır.
export async function hentPeriode(fra, til, { hent = fetch } = {}) {
  const query = `buyer-country=NOR AND publication-date>=${tedDato(fra)} AND publication-date<=${tedDato(til)}`;
  const alle = [];
  for (let page = 1; page <= MAKS_SIDER; page++) {
    const svar = await hent(SOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': USER_AGENT },
      body: JSON.stringify({ query, fields: FELTER, limit: SIDE, page }),
    });
    if (!svar.ok) throw new Error(`TED ${svar.status} (side ${page})`);
    const { notices = [] } = await svar.json();
    alle.push(...notices);
    if (notices.length < SIDE) return alle.map(lesKunngjoring);
  }
  throw new Error(`TED: mer enn ${MAKS_SIDER * SIDE} kunngjøringer for ${fra}–${til}`);
}

export const KILDE = { navn: 'TED (EUs kunngjøringsdatabase)', url: 'https://ted.europa.eu/', lisens: LISENS };
