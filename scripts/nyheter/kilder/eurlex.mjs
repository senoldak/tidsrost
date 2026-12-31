// EUR-Lex: AB'nin Norveç'e ilişkin hukuki işlemleri (AB–Norveç anlaşmaları ve Konsey kararları, EFTA Gözetim Otoritesi
// kararları, Norveç'in bildirimleri, Komisyon görüşleri). Publications Office SPARQL ucu anahtarsızdır; seçim, belgenin
// Cellar'a girdiği tarihe (cmr:creationDate ≈ Resmî Gazete'de yayım) ve İngilizce başlıkta Norveç geçmesine göre yapılır.
// Belge tarihi kullanılmaz: anlaşma ve ESA kararlarında aylarca önce olabilir, 3 günlük süzgeçte haber düşer.
// Metin Cellar'dan gelir: eur-lex.europa.eu otomatik isteklere WAF sınaması (202, boş gövde) döndürür.
// AEA Ortak Komitesi kararlarının başlığında Norveç geçmez; bu kaynak onları bilerek seçmez.
import { USER_AGENT, htmlTilTekst } from '../lib.mjs';
import { lagKilde, MAKS_ALDER_DAGER } from './pressemelding.mjs';

export const SPARQL_URL = 'https://publications.europa.eu/webapi/rdf/sparql';
// Kaynak metin sınırı: istem 12 000 karakter alır, ama kildeTekst yazı işleri denetimine ve kapı yüküne de gider.
export const TEKST_ENCOK = 20_000;
const ZAMAN_ASIMI_MS = 60_000;

// Dışarıda: dava kayıtları, konsolide metinler, öneriler, Parlamento kararları (aynı anlaşmanın ikinci haberi olur).
export const TURLER = new Set(['AGREE_INTERNATION', 'DEC', 'DEC_IMPL', 'REG', 'REG_IMPL', 'NOTICE', 'OPIN', 'ANNOUNC', 'COMMUNIC']);
const ELENEN_CELEX = /R\(\d+\)$/;
const ELENEN_BASLIK = /^Corrigendum\b/i;
const INNGAAELSE = /\bon the (?:conclusion|signing)\b.*\bAgreement\b/i;

export function sorgu(fra) {
  return `PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX cmr: <http://publications.europa.eu/ontology/cdm/cmr#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT DISTINCT ?celex ?tur ?baslik ?girdi WHERE {
  ?work cdm:resource_legal_id_celex ?celex ;
        cdm:work_has_resource-type ?tur ;
        cmr:creationDate ?girdi .
  FILTER(?girdi >= "${fra}T00:00:00"^^xsd:dateTime)
  ?expr cdm:expression_belongs_to_work ?work ;
        cdm:expression_title ?baslik ;
        cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG> .
  FILTER(CONTAINS(STR(?baslik), "Norway") || CONTAINS(STR(?baslik), "Norwegian"))
} ORDER BY DESC(?girdi) LIMIT 100`;
}

export function lesSonuclar(json) {
  const satirlar = json?.results?.bindings;
  if (!Array.isArray(satirlar)) throw new Error('EUR-Lex: SPARQL yanıtında sonuç listesi yok');
  const tekil = new Map();
  for (const s of satirlar) {
    const celex = s.celex?.value;
    const tur = String(s.tur?.value ?? '').split('/').pop();
    const baslik = String(s.baslik?.value ?? '').trim();
    if (!celex || tekil.has(celex) || !TURLER.has(tur) || ELENEN_CELEX.test(celex) || ELENEN_BASLIK.test(baslik)) continue;
    tekil.set(celex, { celex, tur, baslik, girdi: s.girdi?.value });
  }
  // Anlaşma ile onu imzalayan ya da onaylayan Konsey kararı aynı gün girer: aynı haberin ikinci kopyası olur.
  const avtaleVar = [...tekil.values()].some((k) => k.tur === 'AGREE_INTERNATION');
  if (avtaleVar) for (const [c, k] of tekil) if (/^DEC/.test(k.tur) && INNGAAELSE.test(k.baslik)) tekil.delete(c);
  return [...tekil.values()].sort((a, b) => new Date(b.girdi) - new Date(a.girdi));
}

// globalThis.fetch çağrı anında okunur (testler onu değiştirir).
const agFetch = (...a) => globalThis.fetch(...a);

// Cellar metni FORMEX dosya adıyla başlar ("-", "L_202602323EN.000101.fmx.xml"); isteme gürültü olarak girmesin.
const FORMEX_BASI = /^[\s-]*[A-Z]+_[\dA-Z]+\.\d+\.fmx\.xml\s*/;
// Birden çok dosyalı işlemlerde Cellar 300 Multiple Choices ile DOC_n listesi döndürebilir; fetch 300'ü izlemez.
const DOC_LENKE = /https?:\/\/publications\.europa\.eu\/resource\/cellar\/[^"'<>\s]+\/DOC_\d+/;

export async function belgeTekst(celex, { getir = agFetch } = {}) {
  const al = (url) => getir(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/xhtml+xml, text/html;q=0.9', 'Accept-Language': 'eng' },
    redirect: 'follow',
    signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
  });
  let res = await al(`http://publications.europa.eu/resource/celex/${celex}`);
  if (res.status === 300) {
    const doc = (await res.text()).match(DOC_LENKE)?.[0];
    if (!doc) throw new Error(`EUR-Lex ${celex}: Cellar 300 uten DOC-lenke`);
    res = await al(doc);
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`EUR-Lex ${celex}: Cellar ${res.status}`);
  }
  const tur = res.headers.get('content-type') ?? '';
  if (!/html/i.test(tur)) {
    await res.body?.cancel();
    throw new Error(`EUR-Lex ${celex}: uventet innholdstype ${tur || '(ingen)'}`);
  }
  const tekst = htmlTilTekst(await res.text()).trim().replace(FORMEX_BASI, '');
  if (!tekst) throw new Error(`EUR-Lex ${celex}: tomt dokument`);
  return tekst.slice(0, TEKST_ENCOK);
}

async function liste() {
  const fra = new Date(Date.now() - MAKS_ALDER_DAGER * 864e5).toISOString().slice(0, 10);
  const u = new URL(SPARQL_URL);
  u.searchParams.set('query', sorgu(fra));
  u.searchParams.set('format', 'application/sparql-results+json');
  const res = await agFetch(u, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(ZAMAN_ASIMI_MS) });
  if (!res.ok) throw new Error(`EUR-Lex: SPARQL ${res.status}`);
  return lesSonuclar(await res.json()).map((k) => ({
    guid: k.celex,
    title: k.baslik,
    description: k.baslik,
    link: `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${k.celex}`,
    pubDate: k.girdi,
  }));
}

// İstem: EUR-Lex bir yayın yeridir; içerik karar veren ya da gönderen kuruma bağlanır.
const TILSKRIVING = `- Rettsakten er vedtatt eller sendt av en bestemt institusjon (Rådet, Europakommisjonen, Europaparlamentet, EFTAs overvåkingsorgan ESA eller norske myndigheter). Si i første eller andre avsnitt hvem den kommer fra, og tilskriv innholdet den institusjonen («ifølge Rådet», «skriver ESA»). Nevn EUR-Lex bare som stedet rettsakten er publisert, aldri som avsender.
- Presenter aldri vurderinger, mål eller forventninger i rettsakten som fakta.`;

export const eurlexEtat = {
  navn: 'eurlex',
  avsender: 'EU (EUR-Lex)',
  kortnavn: 'EUR-Lex',
  sjanger: 'rettsakten (på engelsk; skriv saken på norsk bokmål)',
  kategorihint: 'utenriks; okonomi for handel, skatt, statsstøtte og energi.',
  underlinje: 'Rettsakt fra eur-lex.europa.eu',
  lisens: 'EU-kommisjonens gjenbruksvedtak 2011/833/EU',
  pressemelding: false,
  tomOk: true, // son 3 günde Norveç'i ilgilendiren belge olmayabilir; bozuk yanıtı lesSonuclar yakalar
  liste,
  side: async (item) => ({ ingress: '', body: await belgeTekst(item.guid) }),
  tilskriving: TILSKRIVING,
};

export default lagKilde(eurlexEtat);
