// Kaynak: mecmua/site-ortak/graf/former/lys.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Mum: gövde açılış (start) ile kapanış (y) arası, ince çizgi en düşük (lav) ile en yüksek (hoy) arası. Düşen mumun içi boştur.
import { fineTikker, kortEnhet, r2, skala, tall, verdiTekst, xEtiketter, yAkse } from '../felles.mjs';
import { akseV, ferdig } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 240, U = 12, A = 26;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter, n = p.length;
  const t = fineTikker(Math.min(...p.map((q) => q.lav)), Math.max(...p.map((q) => q.hoy))), V = akseV(t), y = skala(t[0], t.at(-1), H - A, U);
  const bw = (bredde - V) / n, w = Math.max(2, Math.min(18, bw * 0.62)), X = (i) => V + i * bw + bw / 2;
  const [apning, hoy, lav, slutt] = d.valg.kolonnenavn;
  const deler = [yAkse(t, y, V, bredde), `<g class="g-akse">${xEtiketter(p.map((q) => q.x), X, H, o.bred ? 10 : 4)}</g>`];
  const T = (v) => verdiTekst(v, des, enh);
  const punkter = p.map((q, i) => {
    const opp = q.y >= q.start, a = y(Math.max(q.y, q.start)), b = y(Math.min(q.y, q.start));
    deler.push(`<g data-i="${i}" class="g-lysstake${opp ? '' : ' g-ned'}"><rect class="g-luft" x="${r2(X(i) - bw / 2)}" y="${U}" width="${r2(bw)}" height="${H - A - U}"/><line x1="${r2(X(i))}" x2="${r2(X(i))}" y1="${r2(y(q.hoy))}" y2="${r2(y(q.lav))}"/><rect x="${r2(X(i) - w / 2)}" y="${r2(a)}" width="${r2(w)}" height="${r2(Math.max(1.5, b - a))}"/></g>`);
    return { x: X(i), y: y(q.hoy), tekst: `${q.x}\n${apning}: ${T(q.start)}\n${hoy}: ${T(q.hoy)}\n${lav}: ${T(q.lav)}\n${slutt}: ${T(q.y)}` };
  });
  return ferdig(d, {
    bredde, H, deler, punkter, kolonner: ['', apning, hoy, lav, slutt],
    rader: p.map((q) => [String(q.x), ...[q.start, q.hoy, q.lav, q.y].map((v) => tall(v, des))]),
    sagt: [`${p.at(-1).x} ${slutt} ${T(p.at(-1).y)}`],
    nokkel: [{ navn: d.valg.gruppenavn[0], klasse: 'g-n-su' }, { navn: d.valg.gruppenavn[1], klasse: 'g-n-hul' }],
  });
}
