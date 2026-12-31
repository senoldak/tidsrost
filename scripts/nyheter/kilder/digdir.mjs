// Digitaliseringsdirektoratet (Digdir): yalnız yapay zekâ haberleri (KI Norge, KI-sandkasse …).
// RSS yok; haber arşivi sayfası okunur. Yapay zekâ dışı haberler (eID, Altinn, standartlar) alınmaz:
// bot hacmi konu dışında büyümesin (spec 2026-12-06-ki-kilder-design.md). Ortak süreç: pressemelding.mjs.
import { hentTekst, htmlTilTekst } from '../lib.mjs';
import { ikkeTom, lagKilde, mellom } from './pressemelding.mjs';
import { TEMAER } from '../../../src/lib/tema.mjs';

const TABAN = 'https://www.digdir.no';
const ARKIV = `${TABAN}/digdir/nyheitsarkiv/691`;
// Bokmål ve Nynorsk ay adları aynı.
const MAANEDER = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];

const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Kelime sınırı Unicode harflerine göre (\b å/ø/æ'yi tanımaz).
const kelime = (s, bayrak = 'iu') => new RegExp(`(?<![\\p{L}\\d])${kacis(s)}(?![\\p{L}\\d])`, bayrak);
const KI_ORD = TEMAER.find((t) => t.slug === 'kunstig-intelligens').ord.map((o) => kelime(o));
// Büyük harf, tam kelime "KI" ("KI-sandkasse", "KI Norge"); "kino", "SKIL" değil.
const KI = kelime('KI', 'u');

/** Arşiv sayfasındaki kartlar; tarihi ya da bağlantısı okunamayan kart atlanır. */
export function lesDigdirArkiv(html = '') {
  return [...String(html).matchAll(/<article\b[^>]*class="[^"]*\bteaser-card\b[^"]*"[^>]*>([\s\S]*?)<\/article>/g)].flatMap(([, kort]) => {
    const href = kort.match(/<a\b[^>]*class="[^"]*\bteaser-card__link\b[^"]*"[^>]*href="([^"]+)"/)?.[1]
      ?? kort.match(/<a\b[^>]*href="([^"]+)"[^>]*class="[^"]*\bteaser-card__link\b/)?.[1];
    const tittel = htmlTilTekst(kort.match(/class="[^"]*\bteaser-card__title\b[^"]*"[^>]*>([\s\S]*?)<\/h\d>/)?.[1] ?? '').trim();
    const ingress = htmlTilTekst(kort.match(/class="[^"]*\bteaser-card__paragraph\b[^"]*"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '').trim();
    const d = kort.match(/class="[^"]*\bteaser-card__meta-item\b[^"]*"[^>]*>\s*(\d{1,2})\.\s*([a-zæøå]+)\s+(\d{4})\s*</i);
    const mnd = d ? MAANEDER.indexOf(d[2].toLowerCase()) + 1 : 0;
    if (!href || !tittel || !mnd) return [];
    const link = new URL(href, TABAN).href;
    return [{
      guid: link,
      title: tittel,
      link,
      description: ingress,
      // Saat yok: günün başı (Oslo), Datatilsynet'teki gibi.
      pubDate: `${d[3]}-${String(mnd).padStart(2, '0')}-${d[1].padStart(2, '0')}T00:00:00+02:00`,
    }];
  });
}

/** Başlıkta ya da özetin ilk cümlesinde yapay zekâ teması sözcüğü ya da "KI" geçiyor mu. Yapay zekâyı
 *  yalnız geçerken anan haber (ör. siber saldırı haberinin ikinci cümlesi) alınmaz. */
export function erKiSak({ title = '', description = '' }) {
  const ilkSetning = String(description ?? '').trim().split(/(?<=[.!?])\s+/)[0] ?? '';
  const metin = `${title ?? ''}\n${ilkSetning}`;
  return KI.test(metin) || KI_ORD.some((re) => re.test(metin));
}

/** Haber sayfası: ingress ve gövde; gövde paylaşım düğmelerinde (yoksa </article>'da) biter. */
export function lesDigdirSak(html = '') {
  const s = String(html);
  const slutt = s.includes('class="paragraph-share-social-media"') ? 'class="paragraph-share-social-media"' : '</article>';
  return {
    ingress: mellom(s, 'class="node-news-full__ingress', '</p>'),
    body: mellom(s, 'class="paragraph-body"', slutt).replace(/<?div$/, '').trim(),
  };
}

export default lagKilde({
  navn: 'digdir',
  avsender: 'Digitaliseringsdirektoratet (Digdir)',
  kortnavn: 'Digdir',
  sjanger: 'nyhetssaken',
  kategorihint: 'teknologi for KI og digitalisering; ellers innenriks.',
  underlinje: 'Nyhet fra digdir.no',
  tomOk: true, // arşivde yapay zekâ haberi olmayabilir
  async liste() {
    return ikkeTom(lesDigdirArkiv(await hentTekst(ARKIV))).filter(erKiSak);
  },
  les: lesDigdirSak,
});
