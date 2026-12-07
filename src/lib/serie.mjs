// Rapor dizisi: aynı `dizi.kimlik`i taşıyan yazılar sayfada "Serie: <ad>" kutusuyla bağlanır
// (src/content.config.ts `dizi` alanı, src/components/artikkel/SerieBoks.astro). Alan adı sözleşme gereği Türkçe kalır;
// zincir yazar: dizi { kimlik, ad, sira, toplam? } (mecmua yazi-isleri).
import { z } from 'astro/zod';

export const DIZI_KIMLIK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// `toplam` planlanan bölüm sayısı; yoksa yayımlananlar sayılır.
export const serieSkjema = z.object({
  kimlik: z.string().regex(DIZI_KIMLIK),
  ad: z.string().min(3),
  sira: z.number().int().min(1),
  toplam: z.number().int().min(1).optional(),
});

const publisert = (p, na) => !p.data?.draft && p.data?.date <= na;

/**
 * Yazının dizisindeki yayımlanmış yazılar, bölüm sırasıyla (yazının kendisi dahil). Dizisi yoksa boş.
 * Taslak ve ileri tarihli bölüm listeye girmez; yazının kendisi her zaman yerindedir.
 * @param sak  sayfadaki yazı
 * @param kandidater  öteki yazılar (yayımlanmamış olanlar süzülür)
 */
export function serieSaker(sak, kandidater, na = new Date()) {
  const kimlik = sak?.data?.dizi?.kimlik;
  if (!kimlik) return [];
  const saker = kandidater.filter((p) => p.id !== sak.id && p.data?.dizi?.kimlik === kimlik && publisert(p, na));
  saker.push(sak);
  return saker.sort((a, b) => a.data.dizi.sira - b.data.dizi.sira || a.data.date - b.data.date);
}

/** Dizi bölümlerinin sayısı: planlanan toplam, bilinenden azsa bilinen. */
export const serieToplam = (dizi, saker) => Math.max(dizi?.toplam ?? 0, saker.length);
