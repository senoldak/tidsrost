// Kaynak: mecmua/site-ortak/graf/former/vifte.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Dallanan çizgi: ortak geçmiş tek çizgidir, sonra her senaryo ayrı dal; dalların ucu dikey çizgide değeriyle yazılır.
import { fineTikker, kortEnhet, kortNavn, r2, skala, sti, tekst, verdiTekst, xEtiketter, yAkse } from '../felles.mjs';
import { akseV, ferdig, flere, flereTips, spredt } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400, H = 250, U = 14, A = 26;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), x0 = d.serier[0].punkter, n = x0.length;
  const navn = d.serier.map((s) => kortNavn(s.navn, 14)), verdi = d.serier.map((s) => verdiTekst(s.punkter.at(-1).y, des, enh));
  const S = Math.max(...navn.map((t) => t.length), ...verdi.map((t) => t.length)) * 7 + 20;
  const alle = d.serier.flatMap((s) => s.punkter.map((q) => q.y)), t = fineTikker(Math.min(...alle), Math.max(...alle)), V = akseV(t);
  const y = skala(t[0], t.at(-1), H - A, U), X = (i) => V + (i / (n - 1)) * (bredde - V - S);
  const ulik = x0.findIndex((q, i) => d.serier.some((s) => s.punkter[i].y !== q.y));
  const felles = ulik < 0 ? n - 1 : Math.max(0, ulik - 1);
  const ut = (d.valg?.fremhev ?? [d.serier[0].navn]).map(String);
  const vei = (s, a, b) => sti(s.punkter.slice(a, b + 1).map((q, i) => ({ x: X(a + i), y: y(q.y) })));
  const xs = X(n - 1);
  const deler = [yAkse(t, y, V, xs), `<g class="g-akse">${xEtiketter(x0.map((q) => q.x), X, H, o.bred ? 10 : 4)}</g>`];
  if (felles < n - 1) deler.push(`<rect class="g-periode" x="${r2(X(felles))}" y="${U}" width="${r2(xs - X(felles))}" height="${H - A - U}"/>`);
  const yt = spredt(d.serier.map((s) => y(s.punkter.at(-1).y)), U + 4, H - A - 14, 30);
  [...d.serier.keys()].sort((a, b) => ut.includes(d.serier[a].navn) - ut.includes(d.serier[b].navn)).forEach((i) => {
    const s = d.serier[i];
    deler.push(`<g class="g-stigning g-gren${ut.includes(s.navn) ? ' g-ut' : ''}"><path d="${vei(s, felles, n - 1)}"/><circle cx="${r2(xs)}" cy="${r2(y(s.punkter.at(-1).y))}" r="4.5"/>${tekst(xs + 11, yt[i] - 1, navn[i])}${tekst(xs + 11, yt[i] + 13, verdi[i])}</g>`);
  });
  deler.push(`<line class="g-stasjon" x1="${r2(xs)}" x2="${r2(xs)}" y1="${U}" y2="${H - A}"/>`);
  if (felles > 0) deler.push(`<g class="g-serie g-s1"><path d="${vei(d.serier[0], 0, felles)}"/></g>`);
  const punkter = x0.map((q, i) => ({ x: X(i), y: Math.min(...d.serier.map((s) => y(s.punkter[i].y))), tekst: i <= felles ? `${q.x}\n${verdiTekst(q.y, des, enh)}` : flereTips(d, i, des, enh) }));
  return ferdig(d, { bredde, H, deler, punkter, modus: 'serie', ramme: { topp: U, bunn: H - A }, ...flere(d, des, enh) });
}
