// Kaynak: mecmua/site-ortak/graf/former/segmentlinje.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Parçalı çubuk: her satır 0–valg.maks arası 40 parça; son parça kesriyle dolar.
import { kortEnhet, kortNavn, r2, tekst, verdiTekst } from '../felles.mjs';
import { enSerie, ferdig, tips } from './kort.mjs';

const N = 40;
/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, RAD = 52, p = d.serier[0].punkter, H = p.length * RAD + 18;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), maks = d.valg.maks, b = bredde / N, w = b - 2.6;
  const mal = (d.merknader ?? []).find((m) => m.type === 'mal' && m.y >= 0 && m.y <= maks);
  const deler = [];
  const punkter = p.map((q, i) => {
    const y = i * RAD + 22, f = (q.y / maks) * N;
    let full = '', tomt = '';
    for (let k = 0; k < N; k++) {
      const del = Math.max(0, Math.min(1, f - k)) * w;
      if (del > 0.05) full += `M${r2(k * b)} ${y}h${r2(del)}v20h-${r2(del)}z`;
      if (del < w - 0.05) tomt += `M${r2(k * b + del)} ${y}h${r2(w - del)}v20h-${r2(w - del)}z`;
    }
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="0" y="${y - 20}" width="${bredde}" height="${RAD - 4}"/>${tomt && `<path class="g-spor" d="${tomt}"/>`}${full && `<path class="g-f-su" d="${full}"/>`}`);
    deler.push(tekst(0, y - 7, kortNavn(String(q.x), 40), 'class="g-t-blekk"'), tekst(bredde, y - 7, verdiTekst(q.y, des, enh), 'text-anchor="end" class="g-t-sterk"'), '</g>');
    return { x: (q.y / maks) * bredde, y, tekst: tips(q.x, q.y, des, enh) };
  });
  if (mal) {
    const x = r2((mal.y / maks) * bredde);
    for (let i = 0; i < p.length; i++) deler.push(`<line class="g-mal-hel" x1="${x}" x2="${x}" y1="${i * RAD + 18}" y2="${i * RAD + 46}"/>`);
    deler.push(tekst(Math.max(40, Math.min(bredde - 80, x)), H - 3, mal.tekst, 'text-anchor="middle" class="g-mal-t"'));
  }
  deler.push(tekst(0, H - 3, '0'), tekst(bredde, H - 3, verdiTekst(maks, 0, enh), 'text-anchor="end"'));
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh) });
}
