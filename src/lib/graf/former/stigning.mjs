// Kaynak: mecmua/site-ortak/graf/former/stigning.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Eğim: her seri iki dönem arasında bir doğru; değerler iki uçta, ad sağda. Vurgu valg.fremhev, yoksa en çok değişen.
import { esc, kortEnhet, kortNavn, r2, skala, tall, tekst, verdiTekst } from '../felles.mjs';

const U = 30, A = 10, X0 = 62, X1 = 250, LUFT = 15;

/** Etiketleri en az LUFT aralıkla dizer; sıra korunur, alan taşmaz. */
export function spre(ys, topp, bunn) {
  const o = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < o.length; k++) o[k].y = Math.max(o[k].y, o[k - 1].y + LUFT);
  let maks = bunn;
  for (let k = o.length - 1; k >= 0; k--) {
    o[k].y = Math.max(topp + k * LUFT, Math.min(o[k].y, maks));
    maks = o[k].y - LUFT;
  }
  const ut = [];
  for (const q of o) ut[q.i] = q.y;
  return ut;
}

/** @param {import('../sema.mjs').GrafData} d @returns {import('../sema.mjs').Tegning} */
export function tegn(d) {
  const bredde = 400;
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const serier = d.serier;
  const [a, b] = serier[0].punkter.map((p) => String(p.x));
  const par = serier.map((s) => s.punkter.map((p) => p.y));
  const alle = par.flat();
  const H = Math.max(200, U + A + serier.length * LUFT + 20);
  const y = skala(Math.min(...alle), Math.max(...alle), H - A - 6, U + 6);
  const endring = par.map(([v0, v1]) => Math.abs(v1 - v0));
  const fremhev = d.valg?.fremhev?.map(String) ?? [serier[endring.indexOf(Math.max(...endring))].navn];
  const yv = spre(par.map((q) => y(q[0])), U + 6, H - A);
  const yh = spre(par.map((q) => y(q[1])), U + 6, H - A);
  const deler = [
    `<line class="g-akse-linje" x1="${X0}" x2="${X0}" y1="${U - 6}" y2="${H - A}"/><line class="g-akse-linje" x1="${X1}" x2="${X1}" y1="${U - 6}" y2="${H - A}"/>`,
    tekst(X0, 14, a, 'text-anchor="middle" class="g-t-blekk"'), tekst(X1, 14, b, 'text-anchor="middle" class="g-t-blekk"'),
  ];
  const punkter = serier.map((s, i) => {
    const [v0, v1] = par[i];
    const ut = fremhev.includes(s.navn);
    deler.push(`<g data-i="${i}" class="g-stigning${ut ? ' g-ut' : ''}">`);
    deler.push(`<line class="g-treff" x1="${X0}" x2="${X1}" y1="${r2(y(v0))}" y2="${r2(y(v1))}"/>`);
    deler.push(`<line x1="${X0}" x2="${X1}" y1="${r2(y(v0))}" y2="${r2(y(v1))}"/><circle cx="${X0}" cy="${r2(y(v0))}" r="4"/><circle cx="${X1}" cy="${r2(y(v1))}" r="4"/>`);
    deler.push(tekst(X0 - 9, yv[i] + 4, tall(v0, des), 'text-anchor="end"'));
    deler.push(tekst(X1 + 9, yh[i] + 4, `${tall(v1, des)}  ${kortNavn(s.navn, 15)}`), '</g>');
    return { x: (X0 + X1) / 2, y: (y(v0) + y(v1)) / 2 - 4, tekst: `${s.navn}\n${a}: ${verdiTekst(v0, des, enh)}\n${b}: ${verdiTekst(v1, des, enh)}` };
  });
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${a} – ${b}: ${serier.map((s) => s.navn).join(', ')}.`;
  return {
    svg: `<svg viewBox="0 0 ${bredde} ${H}" class="g-svg" role="img" aria-label="${esc(beskrivelse)}">${deler.join('')}</svg>`,
    bredde, hoyde: H, modus: 'element', punkter,
    tabell: { kolonner: ['', a, b], rader: serier.map((s, i) => [s.navn, tall(par[i][0], des), tall(par[i][1], des)]) },
    beskrivelse,
  };
}
