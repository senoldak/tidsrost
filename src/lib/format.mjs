// Saf metin biçimleyicileri (yüzde, tarih, ay, çeyrek). Astro'ya ve veri dosyalarına bağımlı değil; böylece
// node --test altında da yüklenir. data.ts ve datasider.ts bunları yeniden dışa açar, mevcut içe aktarmalar değişmez.

const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const MND_KORT = ['jan.', 'feb.', 'mars', 'apr.', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];

/** 4.5 → '4,50 %' */
export const prosent = (n) => `${n.toLocaleString('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;

/** '2026-09-25' ya da ISO zaman → '25. september 2026' (Oslo saati) */
export const datoTekst = (iso) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });

/** '2026-09' → 'september 2026' */
export const maanedTekst = (ym) => `${MND[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
/** '2026-09' → 'sep. 26' (grafik ekseni) */
export const maanedKort = (ym) => `${MND_KORT[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;
/** '2026K3' → '3. kvartal 2026' */
export const kvartalTekst = (k) => `${k.slice(5)}. kvartal ${k.slice(0, 4)}`;
/** '2026K3' → 'K3 26' */
export const kvartalKort = (k) => `K${k.slice(5)} ${k.slice(2, 4)}`;
