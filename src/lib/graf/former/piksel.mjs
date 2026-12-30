// Kaynak: mecmua/site-ortak/graf/former/piksel.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Piksel sütun: değer kare kare dizilir (en yakın kareye yuvarlanır). Tek seride tepe karesi koyu; 2–3 seri üst üste biner.
import { etikettIndekser, kortEnhet, kortNavn, r2, tekst, verdiTekst } from '../felles.mjs';
import { enhetDes, ferdig, flere, flereTips, penEnhet, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet);
  const n = d.serier[0].punkter.length, S = d.serier.length;
  const sum = d.serier[0].punkter.map((_, i) => d.serier.reduce((a, s) => a + s.punkter[i].y, 0));
  const en = penEnhet(Math.max(...sum), 20), rader = Math.max(1, Math.ceil(Math.max(...sum) / en - 1e-9)) + 1;
  const bw = bredde / n, k = Math.max(1, Math.floor(bw / 10)), c = Math.min(bw / k, 13), W = c * k;
  const topp = 4, bunn = topp + rader * c, H = r2(bunn + 40), a = r2(c * 0.82);
  const rute = (x, r) => `M${r2(x)} ${r2(bunn - (r + 1) * c)}h${a}v${a}h-${a}z`;
  const deler = [];
  const punkter = sum.map((v, i) => {
    const x0 = i * bw + (bw - W) / 2;
    const felt = (fra, til) => { let u = ''; for (let r = fra; r < til; r++) for (let j = 0; j < k; j++) u += rute(x0 + j * c, r); return u; };
    let acc = 0, fra = 0;
    const lag = d.serier.map((s) => { acc += s.punkter[i].y; const til = Math.round(acc / en); const l = [fra, til]; fra = til; return l; });
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(i * bw)}" y="0" width="${r2(bw)}" height="${r2(bunn)}"/>`);
    if (fra < rader) deler.push(`<path class="g-spor" d="${felt(fra, rader)}"/>`);
    if (S === 1 && fra) {
      if (fra > 1) deler.push(`<path class="g-f-su2" d="${felt(0, fra - 1)}"/>`);
      deler.push(`<path class="g-f-su" d="${felt(fra - 1, fra)}"/>`);
    } else lag.forEach(([p, q], s) => { if (q > p) deler.push(`<path class="g-f-${['su', 'kontur', 'gul'][s]}" d="${felt(p, q)}"/>`); });
    deler.push('</g>');
    return { x: i * bw + bw / 2, y: bunn - fra * c, tekst: S === 1 ? tips(d.serier[0].punkter[i].x, v, des, enh) : flereTips(d, i, des, enh) };
  });
  for (const i of etikettIndekser(n, o.bred ? 10 : Math.min(n, 6))) deler.push(tekst(i * bw + bw / 2, bunn + 15, kortNavn(String(d.serier[0].punkter[i].x), 9), 'text-anchor="middle"'));
  deler.push(tekst(2, H - 6, `■ = ${verdiTekst(en, enhetDes(en), enh)}`));
  return ferdig(d, { bredde, H, deler, punkter, ...flere(d, des, enh), nokkel: S > 1 ? d.serier.map((s, i) => ({ navn: s.navn, klasse: `g-n-${['su', 'kontur', 'gul'][i]}` })) : undefined });
}
