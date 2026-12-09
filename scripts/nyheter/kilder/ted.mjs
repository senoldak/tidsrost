// TED (Tenders Electronic Daily): Norveç'teki kamu alımları.
//  - Haftalık özet: pazartesi–çarşamba, geçen haftanın ilan ve sözleşmeleri.
//  - Büyük sözleşme: belirtilen değeri STOR_KONTRAKT_NOK'u aşan sözleşme verildiğinde tek haber.
// API: TED Search API v3, anahtarsız (docs.ted.europa.eu). Norveç AEA üyesi olduğu için eşik üstü ilanlarını TED'de yayımlar.
import { USER_AGENT, osloIso, norskDato, mdMetin } from '../lib.mjs';
import { tallkort } from '../bilde.mjs';
import { cpvOmrade } from './cpv-nb.mjs';

const SOK_URL = 'https://api.ted.europa.eu/v3/notices/search';
// data.europa.eu'daki resmî TED veri setinin (Publications Office) lisansı: COM_REUSE.
const LISENS = 'EU-kommisjonens gjenbruksvedtak 2011/833/EU';
const SIDE = 250;
// Bundan az ilanlı haftada (Noel, yılbaşı) özet yazılmaz.
export const MIN_KUNNGJORINGER = 20;
const TOPP = 5;
// Bu değerin üstündeki sözleşme ayrı haber olur.
export const STOR_KONTRAKT_NOK = 1_000_000_000;
const FERSK_DAGER = 3;
const MAKS_SIDER = 20;
export const FELTER = ['publication-number', 'publication-date', 'notice-type', 'buyer-name', 'buyer-city', 'winner-name',
  'classification-cpv', 'total-value', 'total-value-cur', 'framework-agreement-lot', 'result-lot-identifier', 'links'];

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
const alle = (v) => (v == null ? [] : Array.isArray(v) ? v.map(String) : typeof v === 'object' ? alle(Object.values(v)[0]) : [String(v)]);

// TED bazı adları tamamen büyük harfle verir ("HELSE SØR-ØST RHF"): okur metninde "Helse Sør-Øst RHF".
// Şirket ve kurum kısaltmaları büyük kalır; sondaki ", VESAR" gibi ek ad paranteze alınır ki cümlenin öznesi liste gibi okunmasın.
const BEHOLD = new Set(['AS', 'ASA', 'RHF', 'HF', 'KF', 'IKS', 'SA', 'BA', 'DA', 'ANS', 'NUF', 'NAV', 'KO', 'IT']);
const SMAORD = new Set(['og', 'for', 'i', 'av', 'til', 'på', 'med']);
export function navn(s) {
  if (s == null) return null;
  let t = String(s).trim();
  if (/\p{Lu}/u.test(t) && t === t.toUpperCase()) {
    t = t.split(/\s+/).map((w, i) => {
      if (BEHOLD.has(w.replace(/[(),.]/g, ''))) return w;
      const liten = w.toLowerCase();
      if (i > 0 && SMAORD.has(liten)) return liten;
      return liten.replace(/(^|[-(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    }).join(' ');
  }
  return t.replace(/,\s*(\p{Lu}{2,})$/u, ' ($1)');
}

export function lesKunngjoring(r) {
  const dato = String(r['publication-date'] ?? '').slice(0, 10);
  const verdi = Number(r['total-value']);
  return {
    nr: r['publication-number'],
    dato,
    tid: new Date(`${dato}T12:00:00Z`),
    type: TYPER[r['notice-type']] ?? null,
    kjoper: navn(forste(r['buyer-name'])),
    by: navn(forste(r['buyer-city'])),
    // Bir ilan birden çok parça (lot) ve kazanan taşıyabilir; çerçeve anlaşmasında değer üst sınırdır.
    vinnere: [...new Set(alle(r['winner-name']).map(navn))],
    rammeavtale: alle(r['framework-agreement-lot']).some((x) => x && x !== 'none'),
    delkontrakter: new Set(alle(r['result-lot-identifier'])).size || 1,
    omrade: cpvOmrade(forste(r['classification-cpv'])),
    verdiNok: forste(r['total-value-cur']) === 'NOK' && Number.isFinite(verdi) && verdi > 0 ? verdi : null,
    url: r.links?.html?.ENG ?? `https://ted.europa.eu/en/notice/-/detail/${r['publication-number']}`,
  };
}

const tedDato = (iso) => iso.replaceAll('-', '');

// fra/til: 'YYYY-MM-DD' (dahil). Yarım sonuçla haber çıkmasın diye her hata fırlatılır.
export async function hentPeriode(fra, til, { hent = fetch } = {}) {
  const query = `buyer-country=NOR AND publication-date>=${tedDato(fra)} AND publication-date<=${tedDato(til)}`;
  const hentet = [];
  for (let page = 1; page <= MAKS_SIDER; page++) {
    const svar = await hent(SOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': USER_AGENT },
      body: JSON.stringify({ query, fields: FELTER, limit: SIDE, page }),
    });
    if (!svar.ok) throw new Error(`TED ${svar.status} (side ${page})`);
    const { notices, totalNoticeCount } = await svar.json();
    if (!Array.isArray(notices)) throw new Error(`TED: svar uten kunngjøringsliste (side ${page})`);
    hentet.push(...notices);
    if (notices.length < SIDE) {
      if (Number.isFinite(totalNoticeCount) && hentet.length !== totalNoticeCount) {
        throw new Error(`TED: fikk ${hentet.length} av ${totalNoticeCount} kunngjøringer for ${fra}–${til}`);
      }
      return hentet.map(lesKunngjoring);
    }
  }
  throw new Error(`TED: mer enn ${MAKS_SIDER * SIDE} kunngjøringer for ${fra}–${til}`);
}

export const KILDE = { navn: 'TED (EUs kunngjøringsdatabase)', url: 'https://ted.europa.eu/', lisens: LISENS };

// ── Ortak metin ────────────────────────────────────────────────────────

const OM_TED =
  'TED viser bare anskaffelser over EØS-terskelverdiene. Mindre kunngjøringer ligger bare i Doffin, den nasjonale kunngjøringsdatabasen. For rammeavtaler er oppgitt verdi ofte en øvre grense, ikke det som faktisk blir kjøpt.';

const tall = (n, d) => n.toLocaleString('nb-NO', { maximumFractionDigits: d });

export function kroner(n) {
  if (n >= 1e9) return n === 1e9 ? '1 milliard kroner' : `${tall(n / 1e9, 2)} milliarder kroner`;
  if (n >= 1e6) return n === 1e6 ? '1 million kroner' : `${tall(n / 1e6, 1)} millioner kroner`;
  return `${tall(n, 0)} kroner`;
}

const celle = (s) => mdMetin(s ?? '–').replaceAll('|', '/');
// "Bygge- og anleggsarbeid" cümle içinde küçük harfle; "IT-tjenester" gibi kısaltmalar olduğu gibi kalır.
const iSetning = (s) => (/^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const liste = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} og ${a.at(-1)}`);
const dag = (iso) => new Date(`${iso}T12:00:00Z`);

// ── Haftalık özet ──────────────────────────────────────────────────────

const osloDag = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(d);
const pluss = (iso, n) => new Date(dag(iso).getTime() + n * 864e5).toISOString().slice(0, 10);

function isoUke(iso) {
  const d = dag(iso);
  const torsdag = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * 864e5);
  const ar = torsdag.getUTCFullYear();
  // ISO haftası: haftanın perşembesi hangi yıldaysa hafta o yılındır.
  const uke = Math.floor((torsdag - Date.UTC(ar, 0, 1)) / 864e5 / 7) + 1;
  return `${ar}-W${String(uke).padStart(2, '0')}`;
}

// Oslo saatine göre bir önceki ISO haftası (pazartesi–pazar).
export function forrigeUke(na = new Date()) {
  const idag = osloDag(na);
  const mandag = pluss(idag, -((dag(idag).getUTCDay() + 6) % 7));
  const fra = pluss(mandag, -7);
  return { fra, til: pluss(fra, 6), uke: isoUke(fra) };
}

export function ukeSak(alle, { fra, til, uke }) {
  const iUka = alle.filter((k) => k.dato >= fra && k.dato <= til);
  const utlysninger = iUka.filter((k) => k.type === 'utlysning');
  const tildelinger = iUka.filter((k) => k.type === 'tildeling');
  if (utlysninger.length < MIN_KUNNGJORINGER) return null;
  const medVerdi = tildelinger.filter((k) => k.verdiNok != null).sort((a, b) => b.verdiNok - a.verdiNok);
  const sum = medVerdi.reduce((s, k) => s + k.verdiNok, 0);
  const ukenr = Number(uke.slice(-2));
  const periode = `${norskDato(dag(fra))}–${norskDato(dag(til))}`;

  const omrader = Object.entries(Object.groupBy(utlysninger, (k) => k.omrade))
    .filter(([o]) => o !== 'Annet')
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3)
    // Sayı, kendi içinde virgül ve "og" taşıyan alan adlarını ("avløp, avfall, renhold og miljø") birbirinden ayırır.
    .map(([o, l]) => `${iSetning(o)} (${l.length})`);
  const leverandor = (v) => (v.length === 1 ? celle(v[0]) : v.length ? `${v.length} leverandører` : '–');

  return {
    id: `ted:uke:${uke}`,
    tid: dag(til),
    tittel: `TED uke ${uke}`,
    antall: { utlysninger: utlysninger.length, tildelinger: tildelinger.length },
    async lag() {
      const tittel = `${utlysninger.length} offentlige anbud lyst ut i uke ${ukenr}`;
      const tildelt = tildelinger.length
        ? ` Samme uke ble det kunngjort ${tildelinger.length} tildelinger. ${medVerdi.length} av ${tildelinger.length} oppga verdi i kroner${medVerdi.length ? `, med samlet oppgitt verdi ${kroner(sum)}` : ''}.`
        : '';
      const avsnitt = [
        `Offentlige oppdragsgivere i Norge lyste ut ${utlysninger.length} anbud i EUs kunngjøringsdatabase TED i uke ${ukenr} (${periode}).${tildelt}`,
        medVerdi.length
          ? ['| Oppdragsgiver | Leverandør | Område | Oppgitt verdi |', '|---|---|---|---:|',
              ...medVerdi.slice(0, TOPP).map((k) => `| ${celle(k.kjoper)} | ${leverandor(k.vinnere)} | ${celle(k.omrade)} | ${kroner(k.verdiNok)} |`)].join('\n')
          : null,
        omrader.length ? `Flest utlysninger gjaldt ${liste(omrader)}.` : null,
        OM_TED,
      ].filter(Boolean);
      return {
        title: tittel,
        description: `${utlysninger.length} anbud ble lyst ut og ${tildelinger.length} tildelinger kunngjort i uke ${ukenr}, viser EUs kunngjøringsdatabase TED.`,
        body: avsnitt.join('\n\n'),
        category: 'okonomi',
        date: osloIso(),
        produksjon: 'automatisk',
        kilde: KILDE,
        bilde: {
          svg: () => tallkort({ overlinje: 'Offentlige anbud', tall: String(utlysninger.length), underlinje: `lyst ut i uke ${ukenr}` }),
          alt: `${utlysninger.length} offentlige anbud ble lyst ut i uke ${ukenr}.`,
          kreditt: 'Grafikk: tidsrøst. Data: TED.',
        },
      };
    },
  };
}

// ── Büyük sözleşme ─────────────────────────────────────────────────────

const kortKroner = (n) => (n >= 1e9 ? `${tall(n / 1e9, 1)} mrd. kr` : `${tall(n / 1e6, 0)} mill. kr`);

export function storeKontrakter(alle, na = new Date()) {
  const grense = pluss(osloDag(na), -FERSK_DAGER);
  return alle
    .filter((k) => k.type === 'tildeling' && k.verdiNok >= STOR_KONTRAKT_NOK && k.dato >= grense)
    .map((k) => ({
      id: `ted:kontrakt:${k.nr}`,
      tid: dag(k.dato),
      tittel: `TED kontrakt ${k.nr}`,
      async lag() {
        const verdi = kroner(k.verdiNok);
        const kjoper = k.kjoper ?? 'En offentlig oppdragsgiver';
        const v = k.vinnere;
        const omrade = iSetning(k.omrade);
        // Tek kazanan yalnız gerçekten tek kazanan varsa anılır: çerçeve anlaşması ve çok parçalı sözleşme tek şirkete yazılmaz.
        let title, lead, description;
        if (k.rammeavtale) {
          title = `${kjoper} inngår rammeavtale på inntil ${verdi}`;
          lead = `${kjoper} har inngått en rammeavtale med oppgitt verdi ${verdi}${v.length > 1 ? ` med ${v.length} leverandører` : v.length ? ` med ${v[0]}` : ''}. Verdien er en øvre grense for hva som kan kjøpes på avtalen, ikke et beløp som allerede er brukt. Avtalen gjelder ${omrade}.`;
          description = `${kjoper} har inngått en rammeavtale med oppgitt verdi på inntil ${verdi}, viser EUs kunngjøringsdatabase TED.`;
        } else if (k.delkontrakter > 1 || v.length > 1) {
          title = `${kjoper} tildeler kontrakter for ${verdi}`;
          lead = `${kjoper} har tildelt ${k.delkontrakter > 1 ? `${k.delkontrakter} delkontrakter` : 'kontrakter'} med samlet oppgitt verdi ${verdi}${v.length > 1 ? `, fordelt på ${liste(v)}` : v.length ? ` til ${v[0]}` : ''}. Kontraktene gjelder ${omrade}.`;
          description = `${kjoper} har tildelt kontrakter med samlet oppgitt verdi ${verdi}, viser EUs kunngjøringsdatabase TED.`;
        } else {
          title = `${kjoper} tildeler kontrakt på ${verdi}`;
          lead = `${kjoper} har tildelt en kontrakt med oppgitt verdi ${verdi}${v.length ? ` til ${v[0]}` : ''}. Kontrakten gjelder ${omrade}.`;
          description = `${kjoper} har tildelt ${v.length ? `${v[0]} ` : ''}en kontrakt med oppgitt verdi ${verdi}, viser EUs kunngjøringsdatabase TED.`;
        }
        const avsnitt = [
          lead,
          `Tildelingen ble kunngjort i EUs kunngjøringsdatabase TED ${norskDato(dag(k.dato))} (nr. ${k.nr}).${k.by ? ` Oppdragsgiveren holder til i ${k.by}.` : ''} [Les kunngjøringen i TED](${k.url}).`,
          OM_TED,
        ];
        return {
          title,
          description,
          body: avsnitt.join('\n\n'),
          category: 'okonomi',
          date: osloIso(),
          produksjon: 'automatisk',
          kilde: { ...KILDE, url: k.url },
          bilde: {
            svg: () => tallkort({ overlinje: k.rammeavtale ? 'Rammeavtale' : 'Tildelt kontrakt', tall: kortKroner(k.verdiNok), underlinje: kjoper }),
            alt: `${title}.`,
            kreditt: 'Grafikk: tidsrøst. Data: TED.',
          },
        };
      },
    }));
}

// ── Kaynak ─────────────────────────────────────────────────────────────

// Pazartesi–çarşamba geçen haftanın özeti de aranır; iki aralık tek çekimde birleşir.
export async function hentSaker(na = new Date(), { hent = fetch } = {}) {
  const idag = osloDag(na);
  const ukedag = (dag(idag).getUTCDay() + 6) % 7;
  const uke = ukedag <= 2 ? forrigeUke(na) : null;
  const fersk = pluss(idag, -FERSK_DAGER);
  const alle = await hentPeriode(uke && uke.fra < fersk ? uke.fra : fersk, idag, { hent });
  const sak = uke && ukeSak(alle, uke);
  return [...(sak ? [sak] : []), ...storeKontrakter(alle, na)];
}

export default {
  navn: 'ted',
  hent: () => hentSaker(),
};
