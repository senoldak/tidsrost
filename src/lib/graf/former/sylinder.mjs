// Kaynak: mecmua/site-ortak/graf/former/sylinder.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Silindir: her değer cam tüpteki sıvı düzeyidir; tüpün tepesi eksenin en üst değeri.
import { kortEnhet, kortNavn, r2, tekst, tom } from '../felles.mjs';
import { celle, enSerie, ferdig, faarPlass, fremhevet, nullTikker, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 230, U = 24, bunn = 194;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet);
  const p = d.serier[0].punkter, ut = fremhevet(d, p);
  const maks = d.valg?.maks ?? nullTikker(p.map((q) => q.y)).at(-1);
  const bw = bredde / p.length, w = Math.min(44, bw * 0.76), ry = w * 0.15;
  const alle = faarPlass(p, des, bw), deler = [];
  const punkter = p.map((q, i) => {
    const cx = i * bw + bw / 2, x0 = r2(cx - w / 2), x1 = r2(cx + w / 2), rx = r2(w / 2), e = r2(ry);
    const y = bunn - ((q.y ?? 0) / maks) * (bunn - U);
    const v = ut.includes(String(q.x));
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(i * bw)}" y="0" width="${r2(bw)}" height="${H}"/><path class="g-spor" d="M${x0} ${U}A${rx} ${e} 0 0 1 ${x1} ${U}V${bunn}A${rx} ${e} 0 0 1 ${x0} ${bunn}Z"/>`);
    if (!tom(q.y)) {
      const f = v ? 'g-f-su' : 'g-f-bar';
      deler.push(`<path class="${f}" d="M${x0} ${r2(y)}V${bunn}A${rx} ${e} 0 0 0 ${x1} ${bunn}V${r2(y)}Z"/><ellipse class="${f}" cx="${r2(cx)}" cy="${r2(y)}" rx="${rx}" ry="${e}"/><ellipse class="g-lys" cx="${r2(cx)}" cy="${r2(y)}" rx="${rx}" ry="${e}"/>`);
    }
    if (alle || v) deler.push(tekst(cx, 12, celle(q.y, des), `text-anchor="middle" class="${v ? 'g-t-sterk' : 'g-t-blekk'}"`));
    deler.push(tekst(cx, H - 7, kortNavn(String(q.x), Math.max(4, Math.floor(bw / 6.5))), 'text-anchor="middle"'), '</g>');
    return { x: cx, y: y - ry, tekst: tips(q.x, q.y, des, enh) };
  });
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh) });
}
