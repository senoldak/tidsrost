// Künyedeki yayın adlarını o yayınların ana sayfasına, ferden.dev adını sahibinin kişisel sayfasına bağlar (dört sitede aynı dosya).
export const YAYINLAR = {
  kifobu: 'https://kifobu.com/',
  finfolis: 'https://finfolis.com/',
  'JEN DUME': 'https://jendume.com/',
  jenDume: 'https://jendume.com/',
  'tidsrøst': 'https://tidsrost.com/',
};

// Sahibinin kişisel sayfası (JSON-LD sameAs). Yayın değildir; YAYINLAR'a girmez (tidsrøst'te worksFor o listeden kurulur).
export const KISISEL_SAYFA = 'https://ferden.dev/';

const AD = /(kifobu|finfolis|JEN DUME|jenDume|tidsrøst|ferden\.dev)/;

/** Paragrafı parçalara böler: [{ metin, adres? }]; yayın adı ya da ferden.dev olan parçanın adresi dolu. kisiselAdres: ferden.dev'in sayfanın dilindeki adresi.
 * @param {string} paragraf
 * @param {string} [kisiselAdres]
 * @returns {{ metin: string, adres?: string }[]}
 */
export function kunyeParcalari(paragraf, kisiselAdres = KISISEL_SAYFA) {
  const adresler = { ...YAYINLAR, 'ferden.dev': kisiselAdres };
  return paragraf
    .split(AD)
    .filter((p) => p !== '')
    .map((p) => (adresler[p] ? { metin: p, adres: adresler[p] } : { metin: p }));
}

/** Satırı bağlantılı parçalara böler: baglanti { parca, adres } metnin içindeki parçayı bağlar.
 * @param {string} metin
 * @param {{ parca: string, adres: string }} [baglanti]
 * @returns {{ metin: string, adres?: string }[]}
 */
export function satirParcalari(metin, baglanti) {
  if (!baglanti || !metin.includes(baglanti.parca)) return [{ metin }];
  const i = metin.indexOf(baglanti.parca);
  return [
    { metin: metin.slice(0, i) },
    { metin: baglanti.parca, adres: baglanti.adres },
    { metin: metin.slice(i + baglanti.parca.length) },
  ].filter((p) => p.metin !== '');
}
