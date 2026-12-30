// Kaynak: mecmua/site-ortak/graf/former/vindu.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Dönem penceresi: sık sütunlar gri, seçilen dönem (merknad periode) renkli; alttaki ray dönemin bütün içindeki yerini gösterir.
import { etikettIndekser, kortEnhet, r2, skala, tekst, tom, yAkse } from '../felles.mjs';
import { akseV, enSerie, ferdig, nullTikker, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 250, U = 26, bunn = 204;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter, n = p.length;
  const t = nullTikker(p.map((q) => q.y)), V = akseV(t), y = skala(0, t.at(-1), bunn, U), bw = (bredde - V) / n, w = Math.max(1, bw * 0.74);
  const m = d.merknader.find((q) => q.type === 'periode'), i0 = p.findIndex((q) => String(q.x) === String(m.fra)), i1 = p.findIndex((q) => String(q.x) === String(m.til));
  const xa = V + i0 * bw, xb = V + (i1 + 1) * bw;
  const deler = [yAkse(t, y, V, bredde), `<rect class="g-periode" x="${r2(xa)}" y="${U}" width="${r2(xb - xa)}" height="${bunn - U}"/>`];
  const punkter = p.map((q, i) => {
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(V + i * bw)}" y="${U}" width="${r2(bw)}" height="${bunn - U}"/>${tom(q.y) ? '' : `<rect class="${i >= i0 && i <= i1 ? 'g-f-su' : 'g-f-bar'}" x="${r2(V + i * bw)}" y="${r2(y(q.y))}" width="${r2(w)}" height="${r2(bunn - y(q.y))}"/>`}</g>`);
    return { x: V + i * bw + w / 2, y: y(q.y ?? 0), tekst: tips(q.x, q.y, des, enh) };
  });
  const cx = (xa + xb) / 2, anker = cx < V + 80 ? 'start' : cx > bredde - 80 ? 'end' : 'middle';
  deler.push(tekst(anker === 'start' ? xa : anker === 'end' ? xb : cx, 14, m.tekst ?? `${m.fra}–${m.til}`, `text-anchor="${anker}" class="g-t-sterk"`));
  deler.push(`<rect class="g-spor" x="${V}" y="${bunn + 6}" width="${bredde - V}" height="8"/><rect class="g-f-su" x="${r2(xa)}" y="${bunn + 6}" width="${r2(xb - xa)}" height="8"/>`);
  deler.push(etikettIndekser(n, o.bred ? 8 : 4).map((i, j, l) => tekst(V + i * bw + w / 2, H - 14, String(p[i].x), `text-anchor="${j === 0 ? 'start' : j === l.length - 1 ? 'end' : 'middle'}"`)).join(''));
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh) });
}
