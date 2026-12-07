// Forklart/Analyse grafikleri: yazıdaki `![…](./graf-N.svg)` paragrafı, yanında `graf-N.json` (grafik setinin şeması,
// resmî rakamlar, alt metinle doğrulanmış) varsa aynı veriyle etkileşimli karta döner. JSON yoksa ya da geçersizse
// resim olduğu gibi kalır. RSS, kapak ve arama dosyaları markdown'dan okur; onlarda resim kalır.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { grafHtml } from './html.mjs';
import { esc } from './felles.mjs';
import { kildeHtml } from '../kilde-lenke.mjs';
import { nyId } from './index.mjs';
import { validerGraf } from './sema.mjs';

const GRAF = /^\.\/(graf-\d+)\.svg$/;

/**
 * Paragraf bir graf-N.svg resminden (ve isteğe bağlı altındaki italik açıklamadan) ibaretse ve JSON'u varsa kart HTML'i;
 * yoksa null. Açıklama kartın altında aynen yazılır; kartın kendi alt başlığı ve kaynak satırı o zaman çıkmaz.
 * nivaa: kart başlığının seviyesi; yazının ilk H2'sinden önceki grafikte 2 (H1'den H3'e atlamasın), sonra 3.
 */
export function grafForAvsnitt(p, mappe, nivaa = 3) {
  const barn = (p.children ?? []).filter((c) => !(c.type === 'text' && !c.value.trim()));
  // Yazının italik açıklaması (alt başlık, dönem, notlar, "Kilde: …, tabell …") kartın altında aynen kalır; yalnız düz metinse.
  let bildetekst;
  if (barn.length === 2 && barn[1].type === 'element' && barn[1].tagName === 'em') {
    const em = barn.pop();
    if (!em.children?.every((c) => c.type === 'text')) return null;
    bildetekst = em.children.map((c) => c.value).join('').trim();
  }
  if (barn.length !== 1 || barn[0].type !== 'element' || barn[0].tagName !== 'img') return null;
  const m = String(barn[0].properties?.src ?? '').match(GRAF);
  if (!m) return null;
  const fil = join(mappe, `${m[1]}.json`);
  if (!existsSync(fil)) return null;
  try {
    const data = JSON.parse(readFileSync(fil, 'utf8'));
    const feil = validerGraf(data);
    if (feil.length) {
      console.warn(`[forklart-graf] ${fil}: ${feil.join('; ')} (bildet beholdes)`);
      return null;
    }
    return grafHtml(data, { id: nyId(), bred: !!data.bred, bildetekst, nivaa });
  } catch (e) {
    console.warn(`[forklart-graf] ${fil}: ${e.message} (bildet beholdes)`);
    return null;
  }
}

/**
 * Yazıdaki kendi başına "Kilde: …" paragrafı (düz ya da tamamı italik, içinde bağlantı yok): etat adları ve SSB tablo
 * numaraları bağlantıya döner (src/lib/kilde-lenke.mjs). Metin değişmez. Bağlanacak ad yoksa ya da paragraf başka bir
 * şeyse null.
 */
export function kildeAvsnitt(p) {
  const barn = (p.children ?? []).filter((c) => !(c.type === 'text' && !c.value.trim()));
  const em = barn.length === 1 && barn[0].type === 'element' && barn[0].tagName === 'em' ? barn[0] : null;
  const tekstBarn = em ? em.children ?? [] : p.children ?? [];
  if (!tekstBarn.length || !tekstBarn.every((c) => c.type === 'text')) return null;
  const tekst = tekstBarn.map((c) => c.value).join('').trim();
  if (!/^Kilder?:\s/.test(tekst)) return null;
  const html = kildeHtml(tekst, esc);
  if (!html.includes('<a ')) return null;
  return em ? `<p><em>${html}</em></p>` : `<p>${html}</p>`;
}

// Sätteri hast-plugin: yalnız src/content/haberler/ altındaki yazılar. GRAF_KART=0 iken kapalı: yazı işlerinin onay
// denetimi (mecmua, onay/site-denetimi.mjs) gövdeyi resim başvurusuyla görür; kart verisini kendisi denetler.
export function satteriGraf() {
  return (fabrikk) => {
    if (process.env.GRAF_KART === '0') return null;
    const sti = fabrikk?.fileURL ? fileURLToPath(fabrikk.fileURL) : '';
    if (!sti.split('\\').join('/').includes('src/content/haberler/')) return null;
    const mappe = dirname(sti);
    // Gezinti belge sırasıyla: ilk H2 görülene kadar grafik başlıkları H2 olur.
    let h2Sett = false;
    return {
      name: 'tidsrost-forklart-graf',
      element: {
        filter: ['p', 'h2'],
        visit(node, ctx) {
          if (node.tagName === 'h2') {
            h2Sett = true;
            return;
          }
          const html = grafForAvsnitt(node, mappe, h2Sett ? 3 : 2) ?? kildeAvsnitt(node);
          if (html) ctx.replaceNode(node, { type: 'raw', value: html });
        },
      },
    };
  };
}
