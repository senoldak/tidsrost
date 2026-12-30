// Kaynak: mecmua/site-ortak/graf/former/malsoyle.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Hedef çubuğu: her satır bir değer, dikey kesik çizgi hedef (merknad mal; yoksa 100). Hedefi aşan kısım açık renktir.
import { esc, kortEnhet, kortNavn, r2, skala, tall, tekst, tom, verdiTekst } from '../felles.mjs';

const RAD = 28, M = 130;

/** @param {import('../sema.mjs').GrafData} d @returns {import('../sema.mjs').Tegning} */
export function tegn(d) {
  const bredde = 400;
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const s = d.serier[0];
  const mal = (d.merknader ?? []).find((m) => m.type === 'mal');
  const hedef = mal?.y ?? 100;
  const rader = d.valg?.sorter === false ? s.punkter : [...s.punkter].sort((a, b) => (b.y ?? -Infinity) - (a.y ?? -Infinity));
  const x = skala(0, Math.max(hedef, ...rader.map((q) => q.y ?? 0)), M, bredde - 52);
  const H = 22 + rader.length * RAD;
  const deler = [];
  const punkter = rader.map((q, i) => {
    const yy = 22 + i * RAD;
    const v = q.y ?? 0;
    const naadd = v >= hedef;
    deler.push(`<g data-i="${i}"><rect x="0" y="${yy}" width="${bredde}" height="${RAD}" class="g-luft"/>`);
    deler.push(tekst(M - 8, yy + 18, kortNavn(String(q.x), 19), 'text-anchor="end" class="g-t-blekk"'));
    if (!tom(q.y)) {
      deler.push(`<rect x="${M}" y="${yy + 6}" width="${r2(Math.max(1, x(Math.min(v, hedef)) - M))}" height="16" class="${naadd ? 'g-f-su' : 'g-f-bar'}"/>`);
      if (v > hedef) deler.push(`<rect x="${r2(x(hedef))}" y="${yy + 6}" width="${r2(x(v) - x(hedef))}" height="16" class="g-f-su2"/>`);
    }
    // Değer çubuğun ucunda; hedef çizgisine değecekse çizginin sağına alınır.
    const ende = x(v) + 5;
    const kolliderer = ende < x(hedef) && ende + tall(v, des).length * 7 + 4 > x(hedef);
    deler.push(tekst(kolliderer ? x(hedef) + 5 : ende, yy + 18, tom(q.y) ? '–' : tall(v, des), 'class="g-t-sterk"'), '</g>');
    return { x: x(v / 2), y: yy + 4, tekst: `${q.x}\n${tom(q.y) ? '–' : verdiTekst(v, des, enh)}` };
  });
  const hx = x(hedef);
  deler.push(`<line class="g-mal" x1="${r2(hx)}" x2="${r2(hx)}" y1="18" y2="${H}"/>`);
  const malTekst = mal?.tekst ?? verdiTekst(hedef, 0, enh);
  deler.push(tekst(hx, 13, malTekst, `class="g-mal-t" text-anchor="${hx > bredde - 70 ? 'end' : 'middle'}"`));
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${malTekst}; ${rader.filter((q) => !tom(q.y)).slice(0, 3).map((q) => `${q.x} ${verdiTekst(q.y, des, enh)}`).join(', ')}.`;
  return {
    svg: `<svg viewBox="0 0 ${bredde} ${H}" class="g-svg" role="img" aria-label="${esc(beskrivelse)}">${deler.join('')}</svg>`,
    bredde, hoyde: H, modus: 'element', punkter,
    tabell: { kolonner: ['', s.navn], rader: rader.map((q) => [String(q.x), tom(q.y) ? '–' : tall(q.y, des)]) },
    beskrivelse,
  };
}
