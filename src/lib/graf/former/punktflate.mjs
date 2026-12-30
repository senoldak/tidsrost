// Kaynak: mecmua/site-ortak/graf/former/punktflate.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Noktalı alan: çizginin altı nokta dokusuyla dolar (kesikli dikey çizgiler; satır içi desen kimliği gerekmez).
import { fineTikker, kortEnhet, r2, skala, sti, tekst, verdiTekst, xEtiketter, yAkse } from '../felles.mjs';
import { akseV, enSerie, ferdig, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 230, U = 18, A = 26;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter, n = p.length, v = p.map((q) => q.y);
  const t = fineTikker(Math.min(...v), Math.max(...v)), V = akseV(t), y = skala(t[0], t.at(-1), H - A, U), X = (i) => V + (i / (n - 1)) * (bredde - V - 8);
  const punkt = p.map((q, i) => ({ x: X(i), y: y(q.y) }));
  let prikker = '';
  for (let x = V + 3, i = 0; x <= X(n - 1); x += 6) {
    while (i < n - 2 && x > punkt[i + 1].x) i++;
    const [a, b] = [punkt[i], punkt[i + 1]], topp = a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
    if (H - A - topp > 6) prikker += `M${r2(x)} ${H - A - 3}V${r2(topp + 3)}`;
  }
  const s = punkt.at(-1);
  const deler = [yAkse(t, y, V, bredde), `<g class="g-akse">${xEtiketter(p.map((q) => q.x), X, H, o.bred ? 10 : 4)}</g>`, `<path class="g-raster" d="${prikker}"/>`, `<g class="g-serie g-s0"><path d="${sti(punkt)}"/><circle cx="${r2(s.x)}" cy="${r2(s.y)}" r="4"/></g>`, tekst(s.x, s.y - 9, verdiTekst(v.at(-1), des, enh), 'text-anchor="end" class="g-siste"')];
  return ferdig(d, { bredde, H, deler, punkter: p.map((q, i) => ({ ...punkt[i], tekst: tips(q.x, q.y, des, enh) })), modus: 'serie', ramme: { topp: U, bunn: H - A }, ...enSerie(d, des, enh) });
}
