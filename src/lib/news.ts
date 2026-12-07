import { getCollection, type CollectionEntry } from 'astro:content';
import { CATEGORIES, dayBand, formatDay } from './site';
import { erSerieKjede } from './kinote.mjs';

export type Haber = CollectionEntry<'haberler'>;

// Taslaklar ve tarihi gelmemiş (planlanmış) haberler canlı sitede görünmez, yerel geliştirmede görünür.
// Planlanmış haberler, mecmua-saat'in her sabah 07:00'de (Oslo) başlattığı derlemeyle yayına girer.
export function yayinda(data: { draft: boolean; date: Date }) {
  return !data.draft && data.date.getTime() <= Date.now();
}

export async function getNews(): Promise<Haber[]> {
  const all = await getCollection('haberler', ({ data }) => import.meta.env.DEV || yayinda(data));
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// Menülerde sadece en az bir yayınlanmış haberi olan kategoriler gösterilir;
// boş bir kategoriye ilk haber eklenince menüye kendiliğinden gelir.
export async function getActiveCategories() {
  const used = new Set((await getNews()).map((h) => h.data.category));
  return CATEGORIES.filter((c) => used.has(c.slug));
}

// "Forklart" bölümü: tablo ve grafiklerle açıklayıcı yazılar.
export const FORKLART = { slug: 'forklart', name: 'Forklart' } as const;
export const erForklart = (h: Haber) => h.data.sjanger === 'forklart';

// "Analyse" bölümü: yazı işleri zincirinin analiz yazıları (yatırım tavsiyesi değildir).
export const ANALYSE = { slug: 'analyse', name: 'Analyse' } as const;
export const erAnalyse = (h: Haber) => h.data.sjanger === 'analyse';

// Rapor dizisi bölümü, zincirin yazısı (dizi + ki-redigert): Şenol Dak yazar değil, yalnız redaktör; yazar sayfası,
// yazar etkinliği, analiz listesi ve analiz menü bağlantısı bu yazıları saymaz.
export const erSerieSak = (h: Haber) => erSerieKjede({ dizi: h.data.dizi, produksjon: h.data.produksjon });

// Yazar sayfası adresi; sitenin kendi adıyla (bot) yayımlanan haberlerin yazar sayfası yoktur.
export function forfatterSlug(navn: string) {
  return navn
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function newsUrl(haber: Haber) {
  return `/artikkel/${haber.id}/`;
}

// Resmî kaynaklı haberde frontmatter `kilder` ilk kaynak; ki-medier'in medya kaynakları burada dönmez (sayfa yeniden tasarımına kadar eski görünüm).
function resmiKilde(haber: Haber) {
  return haber.data.produksjon === 'ki-medier' ? undefined : haber.data.kilder?.[0];
}

// Haberin sonundaki "*Kilde: [Ad](link)*" satırından kaynağın adını okur; listelerde gösterilir.
export function kilde(haber: Haber) {
  return resmiKilde(haber)?.navn ?? haber.body?.match(/\*Kilde:\s*\[([^\]]+)\]/)?.[1];
}

// Aynı satırın bağlantısı (yalnız https). Bot bu satırı yalnız offentlig kilde için yazar; medya haberinde satır yoktur.
export function kildeUrl(haber: Haber) {
  return resmiKilde(haber)?.url ?? haber.body?.match(/\*Kilde:\s*\[[^\]]+\]\((https:\/\/[^\s)]+)\)/)?.[1];
}

// Haberleri gün bantlarına ayırır: I dag, I går, Tidligere (anasayfa ve kategori sayfaları).
export function groupByDay(news: Haber[]) {
  const bands = new Map<string, Haber[]>();
  for (const h of news) {
    // "Tidligere" birden çok günü tek bantta karıştırıyordu (saatler sırasız görünüyordu): eski günler kendi tarihini alır.
    const band = dayBand(h.data.date);
    const key = band === 'Tidligere' ? formatDay(h.data.date) : band;
    bands.set(key, [...(bands.get(key) ?? []), h]);
  }
  return [...bands].map(([label, items]) => ({ label, items }));
}
