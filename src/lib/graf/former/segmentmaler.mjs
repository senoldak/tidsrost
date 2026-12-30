// Kaynak: mecmua/site-ortak/graf/former/segmentmaler.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Parçalı kadran: 0–valg.maks arası 24 parça; dolgu değerin tam açısında biter, parçaya yuvarlanmaz.
import { kortEnhet, r2, tekst, verdiTekst } from '../felles.mjs';
import { dilim, enSerie, ferdig, tips } from './kort.mjs';

const N = 24;
/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 214, cx = 200, cy = 180, R = 158, r = 112;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), maks = d.valg.maks, q = d.serier[0].punkter[0];
  const a = (v) => Math.PI * (1 + v / maks), slutt = a(q.y), luft = 0.018;
  let full = '', tomt = '';
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI * (1 + i / N) + luft, a1 = Math.PI * (1 + (i + 1) / N) - luft;
    if (slutt > a0) full += dilim(cx, cy, r, R, a0, Math.min(a1, slutt));
    if (slutt < a1) tomt += dilim(cx, cy, r, R, Math.max(a0, slutt), a1);
  }
  const deler = [tomt && `<path class="g-spor" d="${tomt}"/>`, `<path data-i="0" class="g-f-su" d="${full}"/>`];
  const mal = (d.merknader ?? []).find((m) => m.type === 'mal' && m.y >= 0 && m.y <= maks);
  if (mal) {
    const v = a(mal.y), P = (k) => [r2(cx + k * Math.cos(v)), r2(cy + k * Math.sin(v))];
    const [x1, y1] = P(r - 6), [x2, y2] = P(R + 6);
    deler.push(`<line class="g-mal-hel" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`, tekst(cx, cy + 18, mal.tekst, 'text-anchor="middle" class="g-mal-t"'));
  }
  deler.push(tekst(cx, cy - 26, verdiTekst(q.y, des, enh), 'text-anchor="middle" class="g-midt"'), tekst(cx, cy - 4, String(q.x), 'text-anchor="middle" class="g-t-blekk"'));
  deler.push(tekst(cx - (R + r) / 2, cy + 18, '0', 'text-anchor="middle"'), tekst(cx + (R + r) / 2, cy + 18, verdiTekst(maks, 0, enh), 'text-anchor="middle"'));
  const m = (R + r) / 2;
  return ferdig(d, { bredde, H, deler, punkter: [{ x: cx + m * Math.cos(slutt), y: cy + m * Math.sin(slutt), tekst: tips(q.x, q.y, des, enh) }], ...enSerie(d, des, enh) });
}
