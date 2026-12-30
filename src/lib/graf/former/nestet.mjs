// Kaynak: mecmua/site-ortak/graf/former/nestet.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// İç içe sütun: ikinci seri geniş ve gri zeminde, ilk seri dar ve renkli önde. valg.kapak: sütun yerine yalnız tepe çizgileri.
import { kortEnhet, r2, skala, tom, xEtiketter, yAkse } from '../felles.mjs';
import { akseV, ferdig, flere, flereTips, nullTikker } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 230, U = 12, A = 26;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), [foran, bak] = d.serier, n = foran.punkter.length, kapak = !!d.valg?.kapak;
  const t = nullTikker([...foran.punkter, ...bak.punkter].map((q) => q.y)), V = akseV(t), y = skala(0, t.at(-1), H - A, U);
  const bw = (bredde - V) / n, X = (i) => V + i * bw + bw / 2;
  const deler = [yAkse(t, y, V, bredde), `<g class="g-akse">${xEtiketter(foran.punkter.map((q) => q.x), X, H, o.bred ? 10 : 4)}</g>`];
  const form = (v, i, w, k) => (tom(v) ? '' : `<rect class="${k}" x="${r2(X(i) - w / 2)}" y="${r2(kapak ? y(v) - 2 : y(v))}" width="${r2(w)}" height="${kapak ? 4 : r2(H - A - y(v))}"/>`);
  const punkter = foran.punkter.map((q, i) => {
    const b = bak.punkter[i].y;
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(X(i) - bw / 2)}" y="${U}" width="${r2(bw)}" height="${H - A - U}"/>`);
    if (kapak && !tom(b) && !tom(q.y)) deler.push(`<rect class="g-spor" x="${r2(X(i) - bw * 0.36)}" y="${r2(Math.min(y(q.y), y(b)))}" width="${r2(bw * 0.72)}" height="${r2(Math.abs(y(q.y) - y(b)))}"/>`);
    deler.push(form(b, i, bw * (kapak ? 0.72 : 0.84), kapak ? 'g-f-kontur' : 'g-f-bar'), form(q.y, i, bw * (kapak ? 0.72 : 0.44), 'g-f-su'), '</g>');
    return { x: X(i), y: y(Math.max(q.y ?? 0, b ?? 0)), tekst: flereTips(d, i, des, enh) };
  });
  return ferdig(d, { bredde, H, deler, punkter, ...flere(d, des, enh), nokkel: [{ navn: foran.navn, klasse: 'g-n-su' }, { navn: bak.navn, klasse: kapak ? 'g-n-kontur' : 'g-n-bar' }] });
}
