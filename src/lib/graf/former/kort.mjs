// Kaynak: mecmua/site-ortak/graf/former/kort.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Yeni biçimlerin ortak parçaları: sonuç nesnesi, renk sırası, pay dağıtımı.
import { fineTikker, r2, svgKabuk, tall, tikkDesimaler, tom, verdiTekst } from '../felles.mjs';

/** Sınıf sırası; aynı sıra her biçimde aynı seriye düşer. */
export const RENK = ['su', 'kontur', 'gul', 'rk4', 'su2', 'bar'];

export const celle = (v, des) => (tom(v) ? '–' : tall(v, des));
/** Birim yüzde mi? Kısa birime bakılmaz: 'prosent' her sitede kısalmaz. */
export const erProsent = (d) => /%|prosent(?!poeng)|y[üu]zde(?! puan)/i.test(String(d.enhet));
/** İpucu metni: ad ve birimli değer. */
export const tips = (x, v, des, enh) => `${x}\n${tom(v) ? '–' : verdiTekst(v, des, enh)}`;
/** Vurgulu x'ler; verilmemişse son dolu nokta. */
export const fremhevet = (d, p) => (d.valg?.fremhev ?? [p.findLast((q) => !tom(q.y))?.x]).map(String);
/** Sıfırdan başlayan eksen değerleri. */
export const nullTikker = (verdier, n = 4) => fineTikker(0, Math.max(0, ...verdier.filter((v) => !tom(v))) || 1, n);
/** 1/2/5 × 10ⁿ: `maks` en çok `antall` parçaya sığsın. */
export function penEnhet(maks, antall) {
  const ham = (maks || 1) / antall;
  const us = 10 ** Math.floor(Math.log10(ham));
  return Math.round([1, 2, 5, 10].map((k) => k * us).find((v) => v >= ham - 1e-12) * 1e10) / 1e10;
}
/** Birim karenin ondalığı (0,5 → 1). */
export const enhetDes = (v) => [0, 1, 2, 3].find((k) => Math.abs(v * 10 ** k - Math.round(v * 10 ** k)) < 1e-9) ?? 3;

/**
 * Değerleri `antall` birime böler (en büyük kalan yöntemi). Yüzdelerin toplamı 100'ün altındaysa kalan boş bırakılır,
 * pay şişirilmez.
 */
export function fordel(verdier, antall, prosent) {
  const sum = verdier.reduce((a, b) => a + b, 0);
  const hel = prosent && sum <= 100.5 ? Math.max(100, sum) : sum;
  const ham = verdier.map((v) => (v / hel) * antall);
  const ut = ham.map(Math.floor);
  let rest = Math.round(ham.reduce((a, b) => a + b, 0)) - ut.reduce((a, b) => a + b, 0);
  for (const i of ham.map((v, i) => i).sort((a, b) => (ham[b] % 1) - (ham[a] % 1))) if (rest-- > 0) ut[i] += 1;
  return ut;
}

/** Halka dilimi yolu. */
export function dilim(cx, cy, r0, r1, a0, a1) {
  const n = (a, r) => `${r2(cx + r * Math.cos(a))} ${r2(cy + r * Math.sin(a))}`;
  const s = a1 - a0 > Math.PI ? 1 : 0;
  return `M${n(a0, r1)}A${r2(r1)} ${r2(r1)} 0 ${s} 1 ${n(a1, r1)}L${n(a1, r0)}A${r2(r0)} ${r2(r0)} 0 ${s} 0 ${n(a0, r0)}Z`;
}

/** Tegning nesnesi. `sagt`: ekran okuyucunun duyacağı en çok üç değer. */
export function ferdig(d, { bredde = 400, H, deler, punkter, modus = 'element', kolonner, rader, sagt = [], ...rest }) {
  const beskrivelse = [d.tittel, d.under, sagt.slice(0, 3).join(', ')].filter(Boolean).map((s) => `${s}.`).join(' ');
  return { svg: svgKabuk(bredde, H, beskrivelse, deler.join('')), bredde, hoyde: H, modus, punkter, tabell: { kolonner, rader }, beskrivelse, ...rest };
}

/** Tek serinin tablo ve ses metni. */
export function enSerie(d, des, enh, rekke = d.serier[0].punkter) {
  return {
    kolonner: ['', d.serier[0].navn],
    rader: rekke.map((q) => [String(q.x), celle(q.y, des)]),
    sagt: rekke.filter((q) => !tom(q.y)).slice(-3).map((q) => `${q.x} ${verdiTekst(q.y, des, enh)}`),
  };
}
/** Aynı x'leri taşıyan serilerin tablo ve ses metni. */
export function flere(d, des, enh) {
  const x = d.serier[0].punkter;
  return {
    kolonner: ['', ...d.serier.map((s) => s.navn)],
    rader: x.map((q, i) => [String(q.x), ...d.serier.map((s) => celle(s.punkter[i].y, des))]),
    sagt: d.serier.map((s) => `${s.navn} ${celle(s.punkter.at(-1).y, des)}${enh}`),
  };
}
/** Çok serili ipucu. */
export const flereTips = (d, i, des, enh) => `${d.serier[0].punkter[i].x}\n${d.serier.map((s) => `${s.navn}: ${tom(s.punkter[i].y) ? '–' : verdiTekst(s.punkter[i].y, des, enh)}`).join('\n')}`;

/** Birimli değer `maks` karaktere sığmıyorsa birimsiz (birim alt başlıkta ve ipucunda durur). */
export function kortVerdi(v, des, enh, maks) {
  const t = verdiTekst(v, des, enh);
  return t.length <= maks ? t : tall(v, des);
}
/** Sol eksen payı: en uzun eksen değerine göre, en az 40. */
export const akseV = (tikker) => Math.max(40, Math.max(...tikker.map((t) => tall(t, tikkDesimaler(tikker)).length)) * 6.8 + 10);
/** Sütun üstü değerler sığmıyorsa yalnız vurgulu olan yazılır. */
export const faarPlass = (p, des, bw) => Math.max(...p.map((q) => celle(q.y, des).length)) * 7 <= bw;

/** Uç etiketlerini en az `luft` aralıkla dizer. */
export function spredt(ys, topp, bunn, luft) {
  const o = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  o.forEach((q, j) => { q.y = Math.max(q.y, j ? o[j - 1].y + luft : topp); });
  for (let j = o.length - 1, maks = bunn; j >= 0; j--) { o[j].y = Math.min(o[j].y, maks); maks = o[j].y - luft; }
  return o.sort((a, b) => a.i - b.i).map((q) => q.y);
}
