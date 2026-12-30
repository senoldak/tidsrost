// Kaynak: mecmua/site-ortak/graf/former/bikube.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Petek: yüz altıgen, ortadan dışa doğru paylara bölünür. Yüzdeler 100'e ulaşmıyorsa kalan hücreler boş durur.
import { kortEnhet, r2, verdiTekst } from '../felles.mjs';
import { enSerie, erProsent, ferdig, fordel, RENK, tips } from './kort.mjs';

const CELLER = (() => {
  const ut = [];
  for (let q = -7; q <= 7; q++) for (let r = -7; r <= 7; r++) { const x = q + r / 2, y = (r * Math.sqrt(3)) / 2; ut.push({ x, y, a: Math.atan2(y, x), l: Math.hypot(x, y) }); }
  return ut.sort((a, b) => Math.round((a.l - b.l) * 1e6) || a.a - b.a).slice(0, 100);
})();

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 250, s = 21, R = s / Math.sqrt(3) - 1;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter;
  const antall = fordel(p.map((q) => q.y), 100, erProsent(d));
  const hex = (c) => `M${[0, 1, 2, 3, 4, 5].map((k) => `${r2(bredde / 2 + c.x * s + R * Math.sin((k * Math.PI) / 3))} ${r2(H / 2 + c.y * s + R * Math.cos((k * Math.PI) / 3))}`).join('L')}Z`;
  const deler = [], punkter = [];
  let fra = 0;
  p.forEach((q, i) => {
    const l = CELLER.slice(fra, fra + antall[i]);
    fra += antall[i];
    if (!l.length) return;
    deler.push(`<path data-i="${punkter.length}" class="g-f-${RENK[i]}" d="${l.map(hex).join('')}"/>`);
    const t = l.reduce((a, b) => (b.y < a.y ? b : a));
    punkter.push({ x: bredde / 2 + t.x * s, y: H / 2 + t.y * s - R, tekst: tips(q.x, q.y, des, enh) });
  });
  if (fra < 100) deler.push(`<path class="g-spor" d="${CELLER.slice(fra).map(hex).join('')}"/>`);
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh), nokkel: p.map((q, i) => ({ navn: `${q.x} ${verdiTekst(q.y, des, enh)}`, klasse: `g-n-${RENK[i]}` })) });
}
