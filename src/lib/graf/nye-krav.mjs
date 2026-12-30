// Kaynak: mecmua/site-ortak/graf/nye-krav.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Yeni biçimlerin veri koşulları (28 Aralık 2026). sema.mjs okur; çizim former/ altındadır.
// serier/punkter: [en az, en çok]; pos: eksi değer olmaz; tett: boş değer olmaz; like: seriler aynı x'leri taşır;
// maks: valg.maks zorunlu; sum: toplam 0'dan büyük.
export const KRAV = {
  sylinder: { serier: [1, 1], punkter: [2, 12], pos: true },
  prisme: { serier: [1, 1], punkter: [2, 10], pos: true },
  piksel: { serier: [1, 3], punkter: [2, 48], pos: true, tett: true, like: true },
  bikube: { serier: [1, 1], punkter: [2, 6], pos: true, tett: true, sum: true },
  segmentmaler: { serier: [1, 1], punkter: [1, 1], pos: true, tett: true, maks: true },
  segmentlinje: { serier: [1, 1], punkter: [1, 8], pos: true, tett: true, maks: true },
  strekkode: { serier: [1, 1], punkter: [2, 6], pos: true, tett: true, sum: true },
  trakt: { serier: [1, 4], punkter: [2, 6], pos: true, tett: true, like: true },
  koblestablet: { serier: [2, 6], punkter: [2, 6], pos: true, tett: true, like: true },
  lys: { serier: [1, 1], punkter: [2, 60], tett: true },
  speil: { serier: [2, 2], punkter: [2, 48], pos: true, like: true },
  vifte: { serier: [2, 4], punkter: [2, 60], tett: true, like: true },
  trendpanel: { serier: [2, 5], punkter: [3, 40], pos: true },
  vindu: { serier: [1, 1], punkter: [12, 120], pos: true },
  nestet: { serier: [2, 2], punkter: [2, 24], pos: true, like: true },
  sidefordeling: { serier: [1, 1], punkter: [12, 400] },
  punktflate: { serier: [1, 1], punkter: [2, 200], tett: true },
  etikettsoyle: { serier: [1, 1], punkter: [2, 14], pos: true },
  radialspor: { serier: [1, 1], punkter: [3, 24], pos: true },
  trappering: { serier: [1, 1], punkter: [2, 6], pos: true, tett: true, sum: true },
};

/** @param {import('./sema.mjs').GrafData} d @returns {string[]} */
export function validerNye(d) {
  const k = KRAV[d?.form];
  if (!k || !Array.isArray(d.serier)) return [];
  const h = [];
  const feil = (t) => h.push(`${d.form}: ${t}`);
  const n = d.serier.length;
  if (n < k.serier[0] || n > k.serier[1]) feil(`seri sayısı ${k.serier.join('–')} olmalı (${n})`);
  const xs = (s) => (s?.punkter ?? []).map((p) => String(p.x)).join('|');
  for (const s of d.serier) {
    const p = s.punkter ?? [];
    if (p.length < k.punkter[0] || p.length > k.punkter[1]) feil(`"${s.navn}" nokta sayısı ${k.punkter.join('–')} olmalı (${p.length})`);
    if (k.pos && p.some((q) => q.y < 0)) feil(`"${s.navn}" eksi değer taşıyamaz`);
    if (k.tett && p.some((q) => !Number.isFinite(q.y))) feil(`"${s.navn}" boş değer taşıyamaz`);
    if (k.like && xs(s) !== xs(d.serier[0])) feil(`"${s.navn}" öteki serilerle aynı etiketleri taşımalı`);
    if (k.sum && !(p.reduce((a, q) => a + (q.y ?? 0), 0) > 0)) feil('toplam 0');
  }
  if (k.maks && !(d.valg?.maks > 0)) feil('valg.maks eksik');
  if (k.maks && d.valg?.maks > 0) for (const q of d.serier[0]?.punkter ?? []) if (q.y > d.valg.maks) feil(`"${q.x}" valg.maks'ı aşıyor`);
  if (d.form === 'lys') {
    if (d.valg?.gruppenavn?.length !== 2) feil('valg.gruppenavn [yükselen, düşen] eksik');
    if (d.valg?.kolonnenavn?.length !== 4) feil('valg.kolonnenavn [açılış, en yüksek, en düşük, kapanış] eksik');
    for (const q of d.serier[0]?.punkter ?? []) {
      if (![q.start, q.hoy, q.lav].every(Number.isFinite)) feil(`"${q.x}" start, hoy, lav eksik`);
      else if (q.lav > Math.min(q.start, q.y) || q.hoy < Math.max(q.start, q.y)) feil(`"${q.x}" açılış ve kapanış, en düşük ile en yüksek arasında olmalı`);
    }
  }
  if (d.form === 'vindu') {
    const p = (d.merknader ?? []).find((m) => m.type === 'periode');
    const l = (d.serier[0]?.punkter ?? []).map((q) => String(q.x));
    const [a, b] = p ? [l.indexOf(String(p.fra)), l.indexOf(String(p.til))] : [-1, -1];
    if (a < 0 || b < a) feil('merknader: verideki iki uç arasında bir periode gerekir');
  }
  return h;
}
