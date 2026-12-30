// Kaynak: mecmua/site-ortak/graf/former/radialspor.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// İzli daire: her dönem tam boy açık bir dilim, değer içten dışa dolar; ortada son değer.
import { kortEnhet, r2, tekst, tom } from '../felles.mjs';
import { dilim, enSerie, ferdig, fremhevet, kortVerdi, nullTikker, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 290, cx = 200, cy = 145, r0 = 58, R = 122;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter, n = p.length, ut = fremhevet(d, p);
  const maks = d.valg?.maks ?? nullTikker(p.map((q) => q.y)).at(-1), deler = [];
  const punkter = p.map((q, i) => {
    const a = (k) => -Math.PI / 2 + (k / n) * 2 * Math.PI, a0 = a(i) + 0.025, a1 = a(i + 1) - 0.025, am = (a0 + a1) / 2, r = r0 + ((q.y ?? 0) / maks) * (R - r0);
    deler.push(`<g data-i="${i}"><path class="g-spor" d="${dilim(cx, cy, r0, R, a0, a1)}"/>${q.y > 0 ? `<path class="${ut.includes(String(q.x)) ? 'g-f-su' : 'g-f-su2'}" d="${dilim(cx, cy, r0, r, a0, a1)}"/>` : ''}</g>`);
    if (n <= 12) deler.push(tekst(cx + (R + 13) * Math.cos(am), cy + (R + 13) * Math.sin(am) + 4, String(q.x).slice(0, 5), 'text-anchor="middle"'));
    return { x: cx + r * Math.cos(am), y: cy + r * Math.sin(am), tekst: tips(q.x, q.y, des, enh) };
  });
  const s = p.find((q) => !tom(q.y) && ut.includes(String(q.x))) ?? p.findLast((q) => !tom(q.y));
  deler.push(tekst(cx, cy + 2, kortVerdi(s.y, des, enh, 9), 'text-anchor="middle" class="g-midt-liten"'), tekst(cx, cy + 20, String(s.x), 'text-anchor="middle"'));
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh) });
}
