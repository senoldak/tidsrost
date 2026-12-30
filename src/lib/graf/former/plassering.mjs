// Kaynak: mecmua/site-ortak/graf/former/plassering.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Sıralama değişimi: her dönemde seriler değerlerine göre sıralanır (en yüksek 1.), çizgiler sırayı izler.
import { esc, etikettIndekser, kortEnhet, kortNavn, r2, sti, tall, tekst, tom, verdiTekst } from '../felles.mjs';
import { hizala } from './flerserie.mjs';

const RAD = 30, U = 26, V = 26, S = 128;

/** Dönem başına sıra (1 = en yüksek); değeri olmayan null, eşit değerler aynı sırayı paylaşır. */
export function plasser(verdier) {
  return verdier.map((s) => s.map((v, i) => (v === null ? null : 1 + verdier.filter((t) => t[i] !== null && t[i] > v).length)));
}

/** @param {import('../sema.mjs').GrafData} d @returns {import('../sema.mjs').Tegning} */
export function tegn(d) {
  const bredde = 400;
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const { etiketter, verdier } = hizala(d.serier);
  const rang = plasser(verdier);
  const n = etiketter.length;
  const x = (i) => (n === 1 ? V : V + (i / (n - 1)) * (bredde - V - S));
  // Eşit sıralar üst üste binmesin: aynı yerdeki serilerin çizim sırası bir alttaki boş satıra kayar.
  const plass = rang.map((s, si) => s.map((r, i) => (r === null ? null : r + rang.slice(0, si).filter((t) => t[i] === r).length)));
  const y = (r) => U + (r - 1) * RAD + 8;
  const H = U + d.serier.length * RAD;
  const siste = rang.map((s) => s.findLast((r) => r !== null));
  const fremhev = d.valg?.fremhev?.map(String) ?? [d.serier[siste.indexOf(Math.min(...siste))].navn];
  const deler = [`<g class="g-akse">${etikettIndekser(n, 5).map((i) => tekst(x(i), 12, kortNavn(etiketter[i], 10), 'text-anchor="middle"')).join('')}</g>`];
  const punkter = d.serier.map((s, si) => {
    const p = plass[si].map((r, i) => ({ x: x(i), y: r === null ? null : y(r) }));
    const ende = p.findLast((q) => q.y !== null);
    deler.push(`<g data-i="${si}" class="g-stigning${fremhev.includes(s.navn) ? ' g-ut' : ''}"><path class="g-treff" d="${sti(p)}"/><path d="${sti(p)}"/>`);
    for (const q of p) if (q.y !== null) deler.push(`<circle cx="${r2(q.x)}" cy="${r2(q.y)}" r="4.5"/>`);
    deler.push(tekst(ende.x + 11, ende.y + 4, `${siste[si]}. ${kortNavn(s.navn, 15)}`), '</g>');
    return { x: ende.x, y: ende.y - 6, tekst: [s.navn, ...etikettIndekser(n, 6).map((i) => `${etiketter[i]}: ${rang[si][i] === null ? '–' : `${rang[si][i]}. (${verdiTekst(verdier[si][i], des, enh)})`}`)].join('\n') };
  });
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${etiketter.at(-1)}: ${d.serier.map((s, i) => ({ s, r: siste[i] })).sort((a, b) => a.r - b.r).map(({ s, r }) => `${r}. ${s.navn}`).join(', ')}.`;
  return {
    svg: `<svg viewBox="0 0 ${bredde} ${H}" class="g-svg" role="img" aria-label="${esc(beskrivelse)}">${deler.join('')}</svg>`,
    bredde, hoyde: H, modus: 'element', punkter,
    tabell: { kolonner: ['', ...etiketter], rader: d.serier.map((s, si) => [s.navn, ...verdier[si].map((v) => (tom(v) ? '–' : tall(v, des)))]) },
    beskrivelse,
  };
}
