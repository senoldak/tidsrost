// Kaynak: mecmua/site-ortak/graf/former/kuler.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Boncuk (abaküs): her satır bir değer, her boncuk valg.prikk kadar; kesir son boncuğun soldan o kadarıdır.
import { esc, kortEnhet, kortNavn, r2, tall, tekst, tom, verdiTekst } from '../felles.mjs';

const RAD = 26, M = 120, R = 6;

/** Satıra en çok 16 boncuk sığacak 1/2/5 × 10ⁿ değer. */
export function kuleVerdi(maks) {
  const ham = (maks || 1) / 16;
  const us = 10 ** Math.floor(Math.log10(ham));
  return Math.round([1, 2, 5, 10].map((k) => k * us).find((v) => v >= ham - 1e-12) * 1e10) / 1e10;
}

/** @param {import('../sema.mjs').GrafData} d @returns {import('../sema.mjs').Tegning} */
export function tegn(d) {
  const bredde = 400;
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const s = d.serier[0];
  const rader = s.punkter;
  const maks = Math.max(0, ...rader.map((q) => q.y ?? 0));
  const prikk = d.valg?.prikk ?? kuleVerdi(maks);
  const steg = Math.min(16, (bredde - M - 62) / Math.max(1, Math.ceil(maks / prikk)));
  const r = Math.min(R, steg / 2 - 0.6);
  const fremhev = (d.valg?.fremhev ?? [rader.at(-1).x]).map(String);
  const H = rader.length * RAD + 4;
  const deler = [];
  const punkter = rader.map((q, i) => {
    const cy = i * RAD + RAD / 2 + 2;
    const ut = fremhev.includes(String(q.x));
    deler.push(`<g data-i="${i}"><rect x="0" y="${cy - RAD / 2}" width="${bredde}" height="${RAD}" class="g-luft"/>`);
    deler.push(tekst(M - 10, cy + 4, kortNavn(String(q.x), 17), 'text-anchor="end" class="g-t-blekk"'));
    const antall = tom(q.y) ? 0 : q.y / prikk;
    const hele = Math.floor(antall + 1e-9);
    const rest = antall - hele;
    const n = hele + (rest >= 0.1 ? 1 : 0);
    const slutt = M + n * steg;
    deler.push(`<line class="g-kuletraad" x1="${M}" x2="${r2(Math.max(slutt, M + steg))}" y1="${cy}" y2="${cy}"/>`);
    const klasse = ut ? 'g-f-su' : 'g-f-bar';
    for (let k = 0; k < hele; k++) deler.push(`<circle cx="${r2(M + k * steg + steg / 2)}" cy="${cy}" r="${r2(r)}" class="${klasse}"/>`);
    if (n > hele) {
      // Kesik boncuk: solundan `rest` kadarı dolu.
      const cx = M + hele * steg + steg / 2;
      const kx = cx - r + 2 * r * rest;
      const h = Math.sqrt(Math.max(0, r * r - (kx - cx) ** 2));
      deler.push(`<path class="${klasse}" d="M${r2(kx)} ${r2(cy - h)}A${r2(r)} ${r2(r)} 0 ${rest > 0.5 ? 1 : 0} 0 ${r2(kx)} ${r2(cy + h)}Z"/>`);
    }
    deler.push(tekst(Math.max(slutt, M + steg) + 7, cy + 4, tom(q.y) ? '–' : tall(q.y, des), 'class="g-t-sterk"'));
    deler.push('</g>');
    return { x: (M + slutt) / 2, y: cy - r - 2, tekst: `${q.x}\n${tom(q.y) ? '–' : verdiTekst(q.y, des, enh)}` };
  });
  const prikkDes = [0, 1, 2, 3].find((k) => Math.abs(prikk * 10 ** k - Math.round(prikk * 10 ** k)) < 1e-9) ?? 3;
  const nokkelTekst = `● = ${verdiTekst(prikk, prikkDes, enh)}`;
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${rader.filter((q) => !tom(q.y)).slice(0, 3).map((q) => `${q.x} ${verdiTekst(q.y, des, enh)}`).join(', ')}.`;
  deler.push(tekst(M, H + 14, nokkelTekst));
  return {
    svg: `<svg viewBox="0 0 ${bredde} ${H + 20}" class="g-svg" role="img" aria-label="${esc(beskrivelse)}">${deler.join('')}</svg>`,
    bredde, hoyde: H + 20, modus: 'element', punkter,
    tabell: { kolonner: ['', s.navn], rader: rader.map((q) => [String(q.x), tom(q.y) ? '–' : tall(q.y, des)]) },
    beskrivelse,
  };
}
