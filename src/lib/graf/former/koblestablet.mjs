// Kaynak: mecmua/site-ortak/graf/former/koblestablet.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Bağlı yığın: yığılmış sütunlar, aynı serinin parçaları açık bantlarla bağlanır.
import { kortEnhet, kortNavn, r2, tekst, verdiTekst } from '../felles.mjs';
import { ferdig, flere, kortVerdi, RENK } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 250, U = 24, A = 26;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), x0 = d.serier[0].punkter, n = x0.length;
  const w = Math.min(54, (bredde / n) * 0.5), X = (i) => (i / (n - 1)) * (bredde - w);
  const sum = x0.map((_, i) => d.serier.reduce((a, s) => a + s.punkter[i].y, 0));
  const k = (H - U - A) / (Math.max(...sum) || 1);
  const acc = x0.map(() => H - A), bro = [], boks = [], punkter = [];
  d.serier.forEach((s, si) => {
    const l = s.punkter.map((q, i) => { const y1 = acc[i]; acc[i] -= q.y * k; return [acc[i], y1]; });
    l.slice(1).forEach(([a, b], i) => bro.push(`<path class="g-f-${RENK[si]} g-bro" d="M${r2(X(i) + w)} ${r2(l[i][0])}L${r2(X(i + 1))} ${r2(a)}V${r2(b)}L${r2(X(i) + w)} ${r2(l[i][1])}Z"/>`));
    l.forEach(([a, b], i) => {
      if (b - a < 0.05) return;
      boks.push(`<rect data-i="${punkter.length}" class="g-f-${RENK[si]} g-lag-kant" x="${r2(X(i))}" y="${r2(a)}" width="${r2(w)}" height="${r2(b - a)}"/>`);
      punkter.push({ x: X(i) + w / 2, y: a, tekst: `${x0[i].x}\n${s.navn}: ${verdiTekst(s.punkter[i].y, des, enh)}` });
    });
  });
  const akse = x0.map((q, i) => { const t = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle', x = i === 0 ? 0 : i === n - 1 ? bredde : X(i) + w / 2; return tekst(x, acc[i] - 7, kortVerdi(sum[i], des, enh, Math.floor(bredde / n / 7.4)), `text-anchor="${t}" class="g-t-sterk"`) + tekst(x, H - 8, kortNavn(String(q.x), 12), `text-anchor="${t}"`); });
  return ferdig(d, { bredde, H, deler: [...bro, ...boks, ...akse], punkter, ...flere(d, des, enh), nokkel: d.serier.map((s, i) => ({ navn: s.navn, klasse: `g-n-${RENK[i]}` })) });
}
