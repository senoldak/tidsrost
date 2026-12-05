// Veri sayfasının site haritasındaki lastmod tarihi: içeriğin son değiştiği an (endret), yoksa alma anı (hentet).
// Saf JS: astro.config.mjs ve testler (veri-tarihi.test.mjs) kullanır.

/**
 * @param {Record<string, any>} json src/data/*.json içeriği
 * @param {string} [alan] tarih bir alt alandaysa (ör. varselarkiv.json 'lopende') onun adı
 * @returns {Date | null}
 */
export function veriTarihi(json, alan) {
  const alt = alan ? json?.[alan] : null;
  const deger = (alt ? (alt.endret ?? alt.hentet) : null) ?? json?.endret ?? json?.hentet;
  const t = new Date(deger);
  return Number.isNaN(t.getTime()) ? null : t;
}
