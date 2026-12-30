// Kaynak: mecmua/site-ortak/graf/former/sidefordeling.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Yan dağılımlı çizgi: solda seri, sağda aynı eksende değerlerin hangi düzeyde kaç kez görüldüğü.
import { fineTikker, kortEnhet, r2, skala, sti, tom, xEtiketter, yAkse } from '../felles.mjs';
import { akseV, enSerie, ferdig, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 230, U = 12, A = 26, F = 78, S = bredde - F;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter, n = p.length;
  const v = p.map((q) => q.y).filter((q) => !tom(q)), t = fineTikker(Math.min(...v), Math.max(...v)), V = akseV(t), y = skala(t[0], t.at(-1), H - A, U);
  const X = (i) => V + (i / (n - 1)) * (S - V - 10), N = (t.length - 1) * 4, antall = Array(N).fill(0);
  for (const q of v) antall[Math.min(N - 1, Math.floor(((q - t[0]) / (t.at(-1) - t[0])) * N))] += 1;
  const h = (H - A - U) / N, maks = Math.max(...antall), topp = antall.indexOf(maks);
  const deler = [yAkse(t, y, V, bredde), `<g class="g-akse">${xEtiketter(p.map((q) => q.x), X, H, o.bred ? 10 : 3)}</g>`];
  deler.push(...antall.map((a, i) => (a ? `<rect class="${i === topp ? 'g-f-su' : 'g-f-su2'}" x="${S}" y="${r2(H - A - (i + 1) * h + 0.75)}" width="${r2((a / maks) * (F - 4))}" height="${r2(h - 1.5)}"/>` : '')));
  deler.push(`<g class="g-serie g-s0"><path d="${sti(p.map((q, i) => ({ x: X(i), y: tom(q.y) ? null : y(q.y) })))}"/></g>`);
  const punkter = p.flatMap((q, i) => (tom(q.y) ? [] : [{ x: X(i), y: y(q.y), tekst: tips(q.x, q.y, des, enh) }]));
  return ferdig(d, { bredde, H, deler, punkter, modus: 'serie', ramme: { topp: U, bunn: H - A }, ...enSerie(d, des, enh) });
}
