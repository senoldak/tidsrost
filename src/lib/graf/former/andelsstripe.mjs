// Kaynak: mecmua/site-ortak/graf/former/andelsstripe.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Bileşim şeridi: bütünü oluşturan parçalar tek yatay şeritte, altında ad ve değer listesi. Sıra korunur.
import { esc, kortEnhet, kortNavn, r2, tall, tekst, tom, verdiTekst } from '../felles.mjs';
import { farge } from './flerserie.mjs';

const RAD = 22, SH = 40;

/** @param {import('../sema.mjs').GrafData} d @returns {import('../sema.mjs').Tegning} */
export function tegn(d) {
  const bredde = 400;
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const s = d.serier[0];
  const p = s.punkter.filter((q) => !tom(q.y) && q.y > 0);
  const sum = p.reduce((a, q) => a + q.y, 0);
  const H = SH + 14 + p.length * RAD;
  const deler = [];
  let x = 0;
  const punkter = p.map((q, i) => {
    const w = (q.y / sum) * bredde;
    const yy = SH + 14 + i * RAD;
    deler.push(`<g data-i="${i}"><rect x="0" y="${yy}" width="${bredde}" height="${RAD}" class="g-luft"/>`);
    deler.push(`<rect x="${r2(x)}" y="0" width="${r2(Math.max(1, w - 1.5))}" height="${SH}" class="${farge(i)}"/>`);
    deler.push(`<rect x="0" y="${yy + 5}" width="12" height="12" class="${farge(i)}"/>`);
    deler.push(tekst(20, yy + 15, kortNavn(String(q.x), 42), 'class="g-t-blekk"'));
    deler.push(tekst(bredde, yy + 15, verdiTekst(q.y, des, enh), 'text-anchor="end" class="g-t-sterk"'), '</g>');
    const midt = x + w / 2;
    x += w;
    return { x: midt, y: 2, tekst: `${q.x}\n${verdiTekst(q.y, des, enh)}` };
  });
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${p.map((q) => `${q.x} ${verdiTekst(q.y, des, enh)}`).join(', ')}.`;
  return {
    svg: `<svg viewBox="0 0 ${bredde} ${H}" class="g-svg" role="img" aria-label="${esc(beskrivelse)}">${deler.join('')}</svg>`,
    bredde, hoyde: H, modus: 'element', punkter,
    tabell: { kolonner: ['', s.navn], rader: s.punkter.map((q) => [String(q.x), tom(q.y) ? '–' : tall(q.y, des)]) },
    beskrivelse,
  };
}
