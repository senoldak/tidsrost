// Kaynak: mecmua/site-ortak/graf/former/strekkode.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Barkod: bütün, yüz ince çubuktur; her pay kendi rengindeki çubuklar ve başındaki bayrakla ayrılır.
import { kortEnhet, r2, tekst, verdiTekst } from '../felles.mjs';
import { enSerie, erProsent, ferdig, fordel, RENK, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 112, y = 32, h = 78, b = bredde / 100, w = 2.5;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter;
  const antall = fordel(p.map((q) => q.y), 100, erProsent(d));
  const strek = (a, n, t) => Array.from({ length: n }, (_, k) => `M${r2((a + k) * b)} ${t}h${w}V${y + h}h-${w}z`).join('');
  const deler = [], punkter = [];
  let fra = 0;
  p.forEach((q, i) => {
    const n = antall[i];
    if (!n) return;
    const t = verdiTekst(q.y, des, enh);
    const plass = n * b > t.length * 7 + 8;
    deler.push(`<g data-i="${punkter.length}"><rect class="g-luft" x="${r2(fra * b)}" y="0" width="${r2(n * b)}" height="${H}"/><path class="g-f-${RENK[i]}" d="${strek(fra, 1, plass ? 8 : y)}${strek(fra + 1, n - 1, y)}"/>${plass ? tekst(fra * b + 7, 21, t, 'class="g-t-sterk"') : ''}</g>`);
    punkter.push({ x: (fra + n / 2) * b, y, tekst: tips(q.x, q.y, des, enh) });
    fra += n;
  });
  if (fra < 100) deler.push(`<path class="g-spor" d="${strek(fra, 100 - fra, y)}"/>`);
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh), nokkel: p.map((q, i) => ({ navn: `${q.x} ${verdiTekst(q.y, des, enh)}`, klasse: `g-n-${RENK[i]}` })) });
}
