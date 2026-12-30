// Kaynak: mecmua/site-ortak/graf/former/trendpanel.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Gösterge panosu: her seri kendi satırı ve kendi ölçeği (0'dan), solda ad ve son değer, sağda kapaklı mini sütunlar.
import { kortEnhet, kortNavn, r2, tekst, tom, verdiTekst } from '../felles.mjs';
import { celle, ferdig, kortVerdi } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, RAD = 82, M = 150, H = d.serier.length * RAD;
  const enh = kortEnhet(d.enhet), deler = [], punkter = [], rader = [], sagt = [];
  d.serier.forEach((s, si) => {
    const des = s.desimaler ?? d.desimaler ?? 1, y0 = si * RAD, bunn = y0 + RAD - 12, p = s.punkter;
    const maks = Math.max(...p.map((q) => q.y ?? 0)) || 1, bw = (bredde - M) / p.length, w = bw * 0.84;
    const siste = p.findLast((q) => !tom(q.y));
    if (si) deler.push(`<line class="g-akse-linje" x1="0" x2="${bredde}" y1="${y0}" y2="${y0}"/>`);
    deler.push(tekst(0, y0 + 24, kortNavn(s.navn, 22), 'class="g-t-blekk"'), tekst(0, y0 + 48, kortVerdi(siste.y, des, enh, 12), 'class="g-midt-liten"'), tekst(0, y0 + 66, String(siste.x)));
    sagt.push(`${s.navn} ${verdiTekst(siste.y, des, enh)}`);
    p.forEach((q, i) => {
      const h = ((q.y ?? 0) / maks) * (RAD - 28), x = M + i * bw;
      deler.push(`<g data-i="${punkter.length}"><rect class="g-luft" x="${r2(x)}" y="${y0 + 4}" width="${r2(bw)}" height="${RAD - 12}"/>${tom(q.y) ? '' : `<rect class="g-f-su2" x="${r2(x)}" y="${r2(bunn - h)}" width="${r2(w)}" height="${r2(h)}"/><rect class="g-f-su" x="${r2(x)}" y="${r2(bunn - h)}" width="${r2(w)}" height="${r2(Math.min(h, 2.5))}"/>`}</g>`);
      punkter.push({ x: x + w / 2, y: bunn - h, tekst: `${s.navn}, ${q.x}\n${tom(q.y) ? '–' : verdiTekst(q.y, des, enh)}` });
      rader.push([`${s.navn}, ${q.x}`, celle(q.y, des)]);
    });
  });
  return ferdig(d, { bredde, H, deler, punkter, kolonner: ['', d.enhet], rader, sagt });
}
