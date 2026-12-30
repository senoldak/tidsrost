// Kaynak: mecmua/site-ortak/graf/former/linjepynt.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Çizgi grafiğinin ekleri: olay notu (merknad hendelse) ve kareli nokta (valg.merke = 'kare').
import { r2, tekst } from '../felles.mjs';

/** Olay notları: etiketin x'inde dikey kesik çizgi, metin üstte; yan yana sığmayan not bir satır aşağı iner. */
export function hendelser(d, etiketter, x, topp, bunn, hoyre) {
  let ut = '';
  const slutt = [-Infinity, -Infinity, -Infinity];
  for (const m of d.merknader ?? []) {
    if (m.type !== 'hendelse') continue;
    const i = etiketter.indexOf(String(m.x));
    if (i < 0) continue;
    const w = m.tekst.length * 6.4;
    const venstre = x(i) + w + 6 > hoyre;
    const fra = venstre ? x(i) - w - 5 : x(i) + 5;
    const rad = Math.max(0, slutt.findIndex((s) => s <= fra));
    slutt[rad] = fra + w + 8;
    ut += `<line class="g-hendelse" x1="${r2(x(i))}" x2="${r2(x(i))}" y1="${topp - 6}" y2="${bunn}"/>`;
    ut += tekst(venstre ? x(i) - 5 : x(i) + 5, topp + 3 + rad * 14, m.tekst, `class="g-hendelse-t"${venstre ? ' text-anchor="end"' : ''}`);
  }
  return ut;
}

/** valg.merke 'kare': her veri noktasına küçük kare. */
export function merker(d, p) {
  if (d.valg?.merke !== 'kare') return '';
  return p.filter((q) => q.y !== null).map((q) => `<rect class="g-merke" x="${r2(q.x - 4)}" y="${r2(q.y - 4)}" width="8" height="8"/>`).join('');
}
