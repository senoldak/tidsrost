// Kaynak: mecmua/site-ortak/graf/former/trakt.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Huni akışı: aşamalar soldan sağa, bandın o çizgideki kalınlığı değerdir; aradaki eğri yalnız geçiştir.
import { kortEnhet, kortNavn, r2, tekst } from '../felles.mjs';
import { ferdig, flere, flereTips, kortVerdi, RENK, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 240, U = 8, B = 44, midt = U + (H - U - B) / 2;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), x0 = d.serier[0].punkter, n = x0.length;
  const sum = x0.map((_, i) => d.serier.reduce((a, s) => a + s.punkter[i].y, 0));
  const k = (H - U - B) / (Math.max(...sum) || 1);
  const X = (i) => 34 + (i / (n - 1)) * (bredde - 68);
  const kurve = (yy) => yy.slice(1).map((y, i) => { const m = r2((X(i) + X(i + 1)) / 2); return `C${m} ${r2(yy[i])} ${m} ${r2(y)} ${r2(X(i + 1))} ${r2(y)}`; }).join('');
  const topp = sum.map((s) => midt - (s * k) / 2);
  const deler = d.serier.map((s, si) => {
    const a = [...topp];
    s.punkter.forEach((q, i) => { topp[i] += q.y * k; });
    const b = [...topp];
    const bak = [...b].reverse();
    const retur = bak.slice(1).map((y, j) => { const i = n - 2 - j; const m = r2((X(i) + X(i + 1)) / 2); return `C${m} ${r2(bak[j])} ${m} ${r2(y)} ${r2(X(i))} ${r2(y)}`; }).join('');
    return `<path class="g-f-${RENK[si]} g-lag" d="M0 ${r2(a[0])}H${r2(X(0))}${kurve(a)}H${bredde}V${r2(b[n - 1])}H${r2(X(n - 1))}${retur}H0Z"/>`;
  });
  const punkter = x0.map((q, i) => {
    const w = (bredde - 68) / (n - 1);
    const anker = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle', tx = i === 0 ? 0 : i === n - 1 ? bredde : X(i);
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(Math.max(0, X(i) - w / 2))}" y="0" width="${r2(w)}" height="${H}"/><line class="g-stasjon" x1="${r2(X(i))}" x2="${r2(X(i))}" y1="${U}" y2="${H - B}"/>${tekst(tx, H - 24, kortVerdi(sum[i], des, enh, Math.floor(bredde / n / 7.4)), `text-anchor="${anker}" class="g-t-sterk"`)}${tekst(tx, H - 8, kortNavn(String(q.x), Math.floor(bredde / n / 6.6)), `text-anchor="${anker}"`)}</g>`);
    return { x: X(i), y: midt - (sum[i] * k) / 2, tekst: d.serier.length > 1 ? flereTips(d, i, des, enh) : tips(q.x, q.y, des, enh) };
  });
  return ferdig(d, { bredde, H, deler, punkter, ...flere(d, des, enh), nokkel: d.serier.length > 1 ? d.serier.map((s, i) => ({ navn: s.navn, klasse: `g-n-${RENK[i]}` })) : undefined });
}
