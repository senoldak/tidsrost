// Yazı gövdesinin sonundaki kaynak listesi ("## Kaynaklar", "## Sources", "## Kilder"): JSON-LD isBasedOn için.
// Analiz ve açıklayıcı yazılar kaynaklarını ön bilgide değil gövdedeki bu listede taşır. Bölüm bir sonraki başlığa
// kadar sürer; yalnız http(s) bağlantıları alınır, aynı adres bir kez. Bağlantı metni "Kurum: belge" ise ad kurumdur.
const BASLIK = /^##\s+(Kaynaklar|Sources|Kilder)\s*$/i;
const BAGLANTI = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;

/**
 * @param {string | undefined | null} govde
 * @returns {{ ad: string, metin: string, url: string }[]}
 */
export function govdeKaynaklari(govde) {
  const satirlar = String(govde ?? '').split(/\r?\n/);
  const bas = satirlar.findLastIndex((s) => BASLIK.test(s.trim()));
  if (bas < 0) return [];
  const ut = [];
  for (const satir of satirlar.slice(bas + 1)) {
    if (/^#{1,6}\s/.test(satir)) break;
    for (const [, metinHam, url] of satir.matchAll(BAGLANTI)) {
      if (ut.some((k) => k.url === url)) continue;
      const metin = metinHam.trim();
      const iki = metin.indexOf(':');
      ut.push({ ad: iki > 0 ? metin.slice(0, iki).trim() : metin, metin, url });
    }
  }
  return ut;
}
