// Kaynak: mecmua/site-ortak/graf/former/speil.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Ayna: iki seri ortak bir çizginin üstüne ve altına açılır; ölçek iki yönde aynıdır.
import { kortEnhet, r2, tall, tekst, tikkDesimaler, tom, xEtiketter } from '../felles.mjs';
import { akseV, ferdig, flere, flereTips, nullTikker } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 240, U = 10, A = 26, midt = U + (H - U - A) / 2;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), [opp, ned] = d.serier, n = opp.punkter.length;
  const t = nullTikker([...opp.punkter, ...ned.punkter].map((q) => q.y), 2), V = akseV(t), h = (v) => (v / t.at(-1)) * (midt - U);
  const bw = (bredde - V) / n, w = Math.max(2, Math.min(20, bw * 0.66)), X = (i) => V + i * bw + bw / 2;
  const deler = ['<g class="g-akse">'];
  for (const v of t) for (const s of v ? [-1, 1] : [1]) deler.push(`<line x1="${V}" x2="${bredde}" y1="${r2(midt + s * h(v))}" y2="${r2(midt + s * h(v))}"/>`, tekst(V - 6, midt + s * h(v) + 4, tall(v, tikkDesimaler(t)), 'text-anchor="end"'));
  deler.push(xEtiketter(opp.punkter.map((q) => q.x), X, H, o.bred ? 10 : 4), '</g>');
  const soyle = (v, s, i, k) => (tom(v) || !v ? '' : `<rect class="${k}" x="${r2(X(i) - w / 2)}" y="${r2(s < 0 ? midt - 1 - h(v) : midt + 1)}" width="${r2(w)}" height="${r2(h(v))}" rx="${r2(Math.min(4, w / 4))}"/>`);
  const punkter = opp.punkter.map((q, i) => {
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(X(i) - bw / 2)}" y="${U}" width="${r2(bw)}" height="${H - A - U}"/>${soyle(q.y, -1, i, 'g-f-su')}${soyle(ned.punkter[i].y, 1, i, 'g-f-kontur')}</g>`);
    return { x: X(i), y: midt - h(q.y ?? 0), tekst: flereTips(d, i, des, enh) };
  });
  return ferdig(d, { bredde, H, deler, punkter, ...flere(d, des, enh), nokkel: [{ navn: opp.navn, klasse: 'g-n-su' }, { navn: ned.navn, klasse: 'g-n-kontur' }] });
}
