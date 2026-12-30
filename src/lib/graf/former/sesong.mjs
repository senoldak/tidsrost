// Kaynak: mecmua/site-ortak/graf/former/sesong.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Yıllar üst üste: her seri bir yıl (ya da dönem), x ay ya da çeyrek. Vurgu valg.fremhev, yoksa son seri; ötekiler gri.
import { esc, fineTikker, kortEnhet, kortNavn, r2, skala, sti, tall, tekst, tom, verdiTekst, xEtiketter, yAkse } from '../felles.mjs';
import { hizala } from './flerserie.mjs';
import { spre } from './stigning.mjs';

const H = 230, V = 40, U = 14, A = 26;

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] @returns {import('../sema.mjs').Tegning} */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400;
  const des = d.desimaler ?? 1;
  const enh = kortEnhet(d.enhet);
  const { etiketter, verdier } = hizala(d.serier);
  // Sağ boşluk en uzun ada göre: yıl kısa kalır, uzun seri adı karttan taşmaz.
  const navn = d.serier.map((s) => kortNavn(s.navn, 18));
  const S = Math.max(58, Math.max(...navn.map((x) => x.length)) * 7 + 14);
  const n = etiketter.length;
  const alle = verdier.flat().filter((v) => v !== null);
  const tikker = fineTikker(Math.min(...alle), Math.max(...alle));
  const y = skala(tikker[0], tikker.at(-1), H - A, U);
  const x = (i) => (n === 1 ? (V + bredde - S) / 2 : V + (i / (n - 1)) * (bredde - V - S));
  const fremhev = d.valg?.fremhev?.map(String) ?? [d.serier.at(-1).navn];
  const deler = [yAkse(tikker, y, V, bredde - S + 4), `<g class="g-akse">${xEtiketter(etiketter, x, H, o.bred ? 12 : 4)}</g>`];
  const ender = verdier.map((s) => { const i = s.findLastIndex((v) => v !== null); return { i, y: y(s[i]) }; });
  const yt = spre(ender.map((e) => e.y), U, H - A);
  // Vurgulu seri en üste çizilir.
  const rekke = d.serier.map((s, si) => si).sort((a, b) => Number(fremhev.includes(d.serier[a].navn)) - Number(fremhev.includes(d.serier[b].navn)));
  for (const si of rekke) {
    const ut = fremhev.includes(d.serier[si].navn);
    deler.push(`<g class="g-stigning${ut ? ' g-ut' : ''}"><path d="${sti(verdier[si].map((v, i) => ({ x: x(i), y: v === null ? null : y(v) })))}"/><circle cx="${r2(x(ender[si].i))}" cy="${r2(ender[si].y)}" r="3.5"/>${tekst(x(ender[si].i) + 8, yt[si] + 4, navn[si])}</g>`);
  }
  const punkter = etiketter.map((e, i) => {
    const synlig = verdier.map((s) => s[i]).filter((v) => v !== null);
    return { x: x(i), y: y(Math.max(...synlig)), tekst: [e, ...d.serier.map((s, si) => `${s.navn}: ${verdier[si][i] === null ? '–' : verdiTekst(verdier[si][i], des, enh)}`).reverse()].join('\n') };
  });
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${d.serier.map((s) => s.navn).join(', ')}.`;
  return {
    svg: `<svg viewBox="0 0 ${bredde} ${H}" class="g-svg" role="img" aria-label="${esc(beskrivelse)}">${deler.join('')}</svg>`,
    bredde, hoyde: H, modus: 'serie', punkter, ramme: { topp: U, bunn: H - A },
    tabell: { kolonner: ['', ...d.serier.map((s) => s.navn)], rader: etiketter.map((e, i) => [e, ...verdier.map((s) => (tom(s[i]) ? '–' : tall(s[i], des)))]) },
    beskrivelse,
  };
}
