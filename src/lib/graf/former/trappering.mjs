// Kaynak: mecmua/site-ortak/graf/former/trappering.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Kademeli halka: dilimin açısı paydır; en büyük dilim en kalın, sıra küçüldükçe halka incelir (kalınlık yalnız sıradır).
import { kortEnhet, r2, tekst, verdiTekst } from '../felles.mjs';
import { dilim, enSerie, erProsent, ferdig, kortVerdi, RENK, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 260, cx = 200, cy = 130, r0 = 62;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = [...d.serier[0].punkter].sort((a, b) => b.y - a.y);
  const sum = p.reduce((a, q) => a + q.y, 0), hel = erProsent(d) && sum <= 100.5 ? Math.max(100, sum) : sum;
  const midt = (v) => kortVerdi(v, des, enh, 6);
  const deler = [], punkter = [];
  let a = -Math.PI / 2;
  p.forEach((q, i) => {
    const del = (q.y / hel) * 2 * Math.PI, R = 122 - i * (34 / Math.max(1, p.length - 1)), am = a + del / 2;
    if (del > 0.001) {
      deler.push(`<path data-i="${punkter.length}" class="g-f-${RENK[i]} g-skive" d="${dilim(cx, cy, r0, R, a, a + Math.min(del, 2 * Math.PI - 0.0001))}"/>`);
      if (del > 0.42) deler.push(`<circle class="g-merkelapp" cx="${r2(cx + ((R + r0) / 2) * Math.cos(am))}" cy="${r2(cy + ((R + r0) / 2) * Math.sin(am))}" r="13"/>`, tekst(cx + ((R + r0) / 2) * Math.cos(am), cy + ((R + r0) / 2) * Math.sin(am) + 4, String(i + 1), 'text-anchor="middle" class="g-t-sterk g-merkelapp-t"'));
      punkter.push({ x: cx + R * Math.cos(am), y: cy + R * Math.sin(am), tekst: tips(q.x, q.y, des, enh), midt: midt(q.y) });
    }
    a += del;
  });
  if (hel - sum > 0.05) deler.push(`<path class="g-spor" d="${dilim(cx, cy, r0, 84, a, 1.5 * Math.PI - 0.0001)}"/>`);
  deler.push(tekst(cx, cy + 9, midt(p[0].y), `data-midt="" text-anchor="middle" class="${Math.max(...p.map((q) => midt(q.y).length)) > 6 ? 'g-midt-liten' : 'g-midt'}"`));
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh, p), sagt: p.slice(0, 3).map((q) => `${q.x} ${verdiTekst(q.y, des, enh)}`), nokkel: p.map((q, i) => ({ navn: `${i + 1}. ${q.x} ${verdiTekst(q.y, des, enh)}`, klasse: `g-n-${RENK[i]}` })) });
}
