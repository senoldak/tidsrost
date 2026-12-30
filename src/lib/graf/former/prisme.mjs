// Kaynak: mecmua/site-ortak/graf/former/prisme.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Prizma: üç boyutlu sütun. Üç dikey kenarın boyu da değere eşittir; derinlik değer taşımaz.
import { kortEnhet, kortNavn, r2, tekst, tom } from '../felles.mjs';
import { celle, enSerie, ferdig, faarPlass, fremhevet, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 240, bunn = 208;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet);
  const p = d.serier[0].punkter, ut = fremhevet(d, p);
  const bw = bredde / p.length, w = Math.min(46, bw * 0.66), e = w * 0.16;
  const maks = Math.max(...p.map((q) => q.y ?? 0)) || 1, hoy = bunn - 22 - 2 * e;
  const alle = faarPlass(p, des, bw), deler = [];
  const punkter = p.map((q, i) => {
    const cx = i * bw + bw / 2, h = ((q.y ?? 0) / maks) * hoy, v = ut.includes(String(q.x));
    const P = (...a) => a.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L');
    const L = cx - w / 2, R = cx + w / 2, t = bunn - h;
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(i * bw)}" y="0" width="${r2(bw)}" height="${H}"/>`);
    if (!tom(q.y)) {
      deler.push(`<path class="${v ? 'g-f-su' : 'g-f-bar'}" d="M${P([L, bunn - e], [L, t - e], [cx, t - 2 * e], [R, t - e], [R, bunn - e], [cx, bunn])}Z"/>`);
      deler.push(`<path class="g-skygge" d="M${P([cx, bunn], [cx, t], [R, t - e], [R, bunn - e])}Z"/><path class="g-lys" d="M${P([L, t - e], [cx, t - 2 * e], [R, t - e], [cx, t])}Z"/>`);
    }
    if (alle || v) deler.push(tekst(cx, t - 2 * e - 7, celle(q.y, des), `text-anchor="middle" class="${v ? 'g-t-sterk' : 'g-t-blekk'}"`));
    deler.push(tekst(cx, H - 8, kortNavn(String(q.x), Math.max(4, Math.floor(bw / 6.5))), 'text-anchor="middle"'), '</g>');
    return { x: cx, y: t - 2 * e, tekst: tips(q.x, q.y, des, enh) };
  });
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh) });
}
