// Saçılım: sayısal x ve y; valg.trend en küçük kareler doğrusu, valg.koble noktaları sırayla bağlar (döngü grafiği).
// valg.akser [x, y] ({ navn, desimaler, prosent, suffiks }): eksen adları yazılır, her eksen kendi birimi ve ondalığıyla okunur.
// valg.fremhev: ilk ad vurguludur (öteki noktalar gri), sığan bütün adlar noktanın yanına yazılır.
import { fineTikker, kortEnhet, r2, skala, svgKabuk, tall, tekst, tikkDesimaler, tom, yAkse, kortNavn, olcuEnhet, verdiTekst } from '../felles.mjs';

const H0 = 240, V = 40, S = 12, U0 = 14, A0 = 26;
const yuv = (v) => Math.round(v * 1e6) / 1e6;

/** @param {import('../sema.mjs').GrafData} d @param {{ bred?: boolean }} [o] @returns {import('../sema.mjs').Tegning} */
export function tegn(d, o = {}) {
  const bredde = o.bred ? 900 : 400;
  const [ax, ay] = d.valg?.akser ?? [];
  const H = ax ? H0 + 36 : H0, U = ax ? U0 + 16 : U0, A = ax ? A0 + 20 : A0;
  const enh = kortEnhet(d.enhet);
  const fx = (v) => verdiTekst(v, ax?.desimaler ?? d.desimaler ?? 1, ax ? olcuEnhet(ax, enh) : '');
  const fy = (v) => verdiTekst(v, ay?.desimaler ?? d.desimaler ?? 1, olcuEnhet(ay, enh));
  const aksenavn = (o) => `${o.navn}${o.prosent ? ' (%)' : o.suffiks ? ` (${o.suffiks})` : ''}`;
  const fremhev = (d.valg?.fremhev ?? []).map(String);
  const p = d.serier[0].punkter.filter((q) => !tom(q.y) && Number.isFinite(q.x));
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
  const tx = fineTikker(Math.min(...xs), Math.max(...xs));
  const ty = fineTikker(Math.min(...ys), Math.max(...ys));
  const x = skala(tx[0], tx.at(-1), V, bredde - S);
  const y = skala(ty[0], ty.at(-1), H - A, U);
  const dx = tikkDesimaler(tx);
  const deler = [yAkse(ty, y, V, bredde - S)];
  deler.push(`<g class="g-akse">${tx.map((t) => tekst(x(t), H - A + 19, tall(t, dx), 'text-anchor="middle"')).join('')}</g>`);
  if (ax) deler.push(tekst(0, 14, kortNavn(aksenavn(ay), o.bred ? 90 : 48), 'class="g-t-sterk"'), tekst(bredde - S, H - 6, kortNavn(aksenavn(ax), o.bred ? 90 : 48), 'class="g-t-sterk" text-anchor="end"'));
  if (d.valg?.koble) deler.push(`<path class="g-koble" d="M${p.map((q) => `${r2(x(q.x))} ${r2(y(q.y))}`).join('L')}"/>`);
  if (d.valg?.trend && p.length > 1) {
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const sxx = xs.reduce((a, v) => a + (v - mx) ** 2, 0);
    const a = sxx ? xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / sxx : 0;
    const b = my - a * mx;
    const [x0, x1] = [tx[0], tx.at(-1)];
    deler.push(`<line class="g-trend" data-a="${yuv(a)}" data-b="${yuv(b)}" x1="${r2(x(x0))}" x2="${r2(x(x1))}" y1="${r2(y(a * x0 + b))}" y2="${r2(y(a * x1 + b))}"/>`);
  }
  const sterk = (q) => !fremhev.length || String(q.navn) === fremhev[0];
  const punkter = p.map((q, i) => {
    deler.push(`<circle data-i="${i}" cx="${r2(x(q.x))}" cy="${r2(y(q.y))}" r="${fremhev.length && sterk(q) ? 7 : 5}" class="${sterk(q) ? 'g-f-su' : 'g-f-bar'} g-prikk"/>`);
    const navn = q.navn ?? d.serier[0].navn;
    return { x: x(q.x), y: y(q.y) - 5, tekst: ax ? `${navn}\n${ax.navn}: ${fx(q.x)}\n${ay.navn}: ${fy(q.y)}` : `${navn}\nx: ${fx(q.x)} · y: ${fy(q.y)}` };
  });
  // Adlar: sağ, sol, üst, alt sırasıyla ilk boş yere; başka noktaya ya da ada binen ad yazılmaz (ipucunda ve tabloda durur).
  const dolu = p.map((q) => ({ x0: x(q.x) - 7, x1: x(q.x) + 7, y0: y(q.y) - 7, y1: y(q.y) + 7 }));
  for (const navn of fremhev) {
    const i = p.findIndex((q) => String(q.navn) === navn);
    if (i < 0) continue;
    const cx = x(p[i].x), cy = y(p[i].y), g = navn.length * 7.2;
    const plass = [[cx + 11, cy + 4], [cx - 11 - g, cy + 4], [cx - g / 2, cy - 12], [cx - g / 2, cy + 21]]
      .map(([x0, y0]) => ({ x0, x1: x0 + g, y0: y0 - 11, y1: y0 + 3, taban: y0 }))
      .find((k) => k.x0 >= V && k.x1 <= bredde && k.y0 >= U - 8 && k.y1 <= H - A && !dolu.some((e, j) => j !== i && k.x0 < e.x1 && e.x0 < k.x1 && k.y0 < e.y1 && e.y0 < k.y1));
    if (!plass) continue;
    dolu.push(plass);
    deler.push(tekst(plass.x0, plass.taban, navn, `class="${navn === fremhev[0] ? 'g-t-sterk' : 'g-t-blekk'}"`));
  }
  const beskrivelse = `${d.tittel}. ${d.under ? `${d.under}. ` : ''}${p.length} punkter.`;
  return {
    svg: svgKabuk(bredde, H, beskrivelse, deler.join('')),
    bredde, hoyde: H, modus: 'element', punkter,
    tabell: ax
      ? { kolonner: ['', aksenavn(ax), aksenavn(ay)], rader: p.map((q) => [String(q.navn ?? ''), fx(q.x), fy(q.y)]) }
      : { kolonner: ['x', 'y'], rader: p.map((q) => [tall(q.x, d.desimaler ?? 1), tall(q.y, d.desimaler ?? 1)]) },
    beskrivelse,
  };
}
