// Küçük çoklular: her seri kendi küçük çizgi paneli, ortak ve solda etiketli y ölçeği; valg.kolonner (varsayılan 2) ızgara.
// Çizim geniş kartta da 400 birimdir: tek SVG telefonda okunur kalır, geniş ekranda graf.css 640 pikselde durdurur.
import { etikettIndekser, fineTikker, kortEnhet, r2, skala, sti, svgKabuk, tall, tekst, tikkDesimaler, tom, yAkse } from '../felles.mjs';

const BREDDE = 400, TEGN = 6.6, LINJE = 15, PLOTT = 92, LUFT = 16;
const vidde = (s) => String(s).length * TEGN;

/** Adı panel genişliğine sığan satırlara böler (kelime ortasından bölmez). */
function brytNavn(navn, maks) {
  const linjer = [''];
  for (const ord of navn.split(' ')) {
    const ny = linjer.at(-1) ? `${linjer.at(-1)} ${ord}` : ord;
    if (linjer.at(-1) && vidde(ny) > maks) linjer.push(ord);
    else linjer[linjer.length - 1] = ny;
  }
  return linjer;
}

/** Panelin x etiketleri: az noktada hepsi, sığmazsa yalnız ilk ve son. Kenarlar panelin içinde kalır. */
function xNavn(etiketter, x, venstre, hoyre) {
  const plasser = (idx) => idx.map((i) => {
    const b = vidde(etiketter[i]);
    return { i, b, m: Math.max(venstre + b / 2, Math.min(hoyre - b / 2, x(i))) };
  });
  const n = etiketter.length;
  const alle = plasser(etikettIndekser(n, n <= 4 ? n : 2));
  const ryms = alle.every((p, k) => !k || p.m - p.b / 2 - (alle[k - 1].m + alle[k - 1].b / 2) >= 6);
  return ryms ? alle : plasser(etikettIndekser(n, 2));
}

/** @param {import('../sema.mjs').GrafData} d @returns {import('../sema.mjs').Tegning} */
export function tegn(d) {
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const k = Math.max(1, d.valg?.kolonner ?? 2);
  const alle = d.serier.flatMap((s) => s.punkter.map((p) => p.y)).filter((v) => !tom(v));
  const t = fineTikker(Math.min(...alle), Math.max(...alle), 2);
  const V = Math.max(...t.map((v) => vidde(tall(v, tikkDesimaler(t))))) + 8;
  const pw = (BREDDE - V) / k;
  const sisteB = Math.max(...alle.map((v) => vidde(tall(v, des)))) + 8;
  const navn = d.serier.map((s) => brytNavn(s.navn, pw - 8));
  const hode = Math.max(...navn.map((l) => l.length)) * LINJE + 12;
  const ph = hode + PLOTT + 20 + LUFT;
  const rader = Math.ceil(d.serier.length / k);
  const H = rader * ph - LUFT;
  const deler = [];
  for (let r = 0; r < rader; r++) {
    const y = skala(t[0], t.at(-1), r * ph + hode + PLOTT, r * ph + hode);
    const iRad = Math.min(k, d.serier.length - r * k);
    deler.push(yAkse(t, y, V, r2(V + iRad * pw - 8)));
  }
  const punkter = d.serier.map((s, si) => {
    const px = V + (si % k) * pw, py = Math.floor(si / k) * ph, bunn = py + hode + PLOTT;
    const y = skala(t[0], t.at(-1), bunn, py + hode);
    const n = s.punkter.length;
    const x = (i) => (n === 1 ? px + pw / 2 : px + 6 + (i / (n - 1)) * (pw - 14 - sisteB));
    const i0 = s.punkter.findIndex((p) => !tom(p.y)), i1 = s.punkter.findLastIndex((p) => !tom(p.y));
    const forste = s.punkter[i0], siste = s.punkter[i1];
    deler.push(`<g data-i="${si}"><rect x="${r2(px)}" y="${py}" width="${r2(pw)}" height="${ph - LUFT}" class="g-luft"/>`);
    navn[si].forEach((l, li) => deler.push(tekst(px + 2, py + 12 + li * LINJE, l, 'class="g-t-sterk"')));
    deler.push(`<path class="g-smaa-linje" d="${sti(s.punkter.map((p, i) => ({ x: x(i), y: tom(p.y) ? null : y(p.y) })))}"/>`);
    if (siste) {
      deler.push(`<circle class="g-smaa-punkt" cx="${r2(x(i1))}" cy="${r2(y(siste.y))}" r="3"/>`);
      deler.push(tekst(x(i1) + 6, y(siste.y) + 4, tall(siste.y, des), 'class="g-siste"'));
    }
    if (i1 > i0) {
      // Başlangıç değeri çizginin gitmediği yana: çizgi yükseliyorsa alta, yer yoksa ya da iniyorsa üste.
      const neste = s.punkter.slice(i0 + 1).find((p) => !tom(p.y));
      const under = neste.y > forste.y && y(forste.y) + 18 <= bunn;
      deler.push(`<circle class="g-smaa-punkt" cx="${r2(x(i0))}" cy="${r2(y(forste.y))}" r="3"/>`);
      deler.push(tekst(px + 2, y(forste.y) + (under ? 16 : -8), tall(forste.y, des), 'class="g-smaa-start"'));
    }
    for (const e of xNavn(s.punkter.map((p) => String(p.x)), x, px + 2, px + pw - 2)) {
      deler.push(tekst(e.m, bunn + 17, s.punkter[e.i].x, 'text-anchor="middle"'));
    }
    deler.push('</g>');
    const endring = i1 > i0 ? `\nEndring fra ${forste.x}: ${siste.y - forste.y >= 0 ? '+' : ''}${tall(siste.y - forste.y, des)}` : '';
    return { x: px + pw / 2, y: py + 4, tekst: `${s.navn}\nSiste: ${siste ? `${tall(siste.y, des)}${enh} (${siste.x})` : '–'}${endring}` };
  });
  const etiketter = d.serier[0].punkter.map((p) => String(p.x));
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${d.serier.length} små grafer med felles skala.`;
  return {
    svg: svgKabuk(BREDDE, H, beskrivelse, deler.join('')),
    bredde: BREDDE, hoyde: H, modus: 'element', punkter,
    tabell: { kolonner: ['', ...etiketter], rader: d.serier.map((s) => [s.navn, ...etiketter.map((e) => { const p = s.punkter.find((q) => String(q.x) === e); return p && !tom(p.y) ? tall(p.y, des) : '–'; })]) },
    beskrivelse,
  };
}
