// Liste sayfalarından hangileri site haritasına girmez? astro.config.mjs (sitemap filter) kullanır.
//
// 17.12.2026 (sahibinin kararı): sitemap-pages'teki 142 adresin 91'i arşiv günü ile kategori ve tema sayfalamasıydı.
// Bu sayfalar çoğunlukla Google'a kapalı haberlere bağlantı verir (src/lib/sok-synlighet.mjs); Google onları içi boş
// liste sayar. Kategori ve temanın 2. ve sonraki sayfaları ile tek tek arşiv günleri haritadan çıkar; sayfalar sitede ve
// okura açık kalır (noindex yok). Kategori ve tema ana sayfaları ile /arkiv/ haritada kalır.
// Geri almak için bu fonksiyonu false döndür.

const SAYFALAMA = /^\/(kategori|tema)\/[^/]+\/\d+\/$/;
const ARKIV_DAG = /^\/arkiv\/\d{4}-\d{2}-\d{2}\/$/;

/** @param {string} yol URL yolu, ör. "/kategori/okonomi/2/" */
export const haritadanCikanListe = (yol) => SAYFALAMA.test(yol) || ARKIV_DAG.test(yol);
