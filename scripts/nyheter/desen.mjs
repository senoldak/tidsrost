// Kâğıt kartların ø desenleri (sahibin kararı, 4 Aralık 2026). Desen binlerce minik ø'den çizilir; yalnız mavi ve gri
// tonlarında, çok soluk; kartın üst ve sağ kenarından taşar, başlık üstüne binebilir. Desen kategoriyi işaret eder:
//   fiyort (eş yükselti halkaları): Innenriks, Økonomi
//   gelgit (tidevann, yatay dalgalar): Utenriks
//   nordlys (üstten sarkan perdeler): Teknologi ve imzalı yazılar (Forklart, Analyse, Kommentar)
//   kofte (lusekofte örgüsü): Sport, Kultur
// Her desen başlıktan (ya da verilen tohumdan) üretilir: aynı haber hep aynı deseni alır, haberden habere değişir.

// ø simgesi (brand/logo/tidsrost-merke): halka ve eğik çizgi; birim kutu 512.
const HALKA = 'M352 -12Q255 -12 185 18Q115 48 77 110Q39 172 39 264Q39 357 77 418.5Q115 480 185 509.5Q255 539 352 539Q449 539 519 509.5Q589 480 627.5 418.5Q666 357 666 264Q666 172 627.5 110Q589 48 519 18Q449 -12 352 -12ZM352 110Q398 110 428.5 127Q459 144 473.5 174.5Q488 205 488 249L488 278Q488 322 473.5 353.5Q459 385 428.5 401Q398 417 352 417Q307 417 276.5 401Q246 385 231.5 353.5Q217 322 217 278L217 249Q217 205 231.5 174.5Q246 144 276.5 127Q307 110 352 110Z';
const CIZGI = 'M42 -42L567 570L663 570L138 -42Z';

const TONLAR = ['#d9e1ea', '#dcdee0', '#d4dde8', '#e0e1e1', '#d7dfe6'];
const BELIRGIN = ['#c6d2df', '#cbcfd3', '#c3cfdd', '#cdd0d2', '#c8d2db'];

const karis = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

export function tohumla(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
}

// Sık örneklenmiş eğriyi eşit aralıkla seyreltir.
function seyrelt(noktalar, ara) {
  const out = [];
  let onceki = noktalar[0];
  let yol = ara;
  for (const p of noktalar) {
    yol += Math.hypot(p[0] - onceki[0], p[1] - onceki[1]);
    onceki = p;
    if (yol >= ara) { out.push(p); yol = 0; }
  }
  return out;
}

// Her üretici çizgi listesi döndürür: { k: sıra no, p: [[x, y], ...] } (p: ø merkezleri).

function fiyort({ W, ara, tohum, alan }) {
  const r = tohumla(tohum);
  const faz = Array.from({ length: 4 }, () => r() * 6.283);
  const dal = [0.16, 0.1, 0.06, 0.04].map((x) => x * (0.7 + r() * 0.6));
  const { rx, ry, adet } = alan;
  const cx = W - alan.sag;
  const cy = alan.ust;
  const cizgiler = [];
  for (let i = 0; i < adet; i++) {
    const k = 1 - i / adet;
    const ham = [];
    for (let a = 0; a <= 1440; a++) {
      const t = (a / 1440) * 6.283;
      const d = 1 + dal[0] * Math.sin(2 * t + faz[0] + i * 0.15) + dal[1] * Math.sin(3 * t + faz[1]) + dal[2] * Math.sin(5 * t + faz[2] - i * 0.2) + dal[3] * Math.sin(7 * t + faz[3]);
      ham.push([cx + Math.cos(t) * rx * k * d, cy + Math.sin(t) * ry * k * d]);
    }
    cizgiler.push({ k: i, p: seyrelt(ham, ara) });
  }
  return cizgiler;
}

function gelgit({ W, ara, tohum, alan }) {
  const r = tohumla(tohum);
  const faz = Array.from({ length: 3 }, () => r() * 6.283);
  const { alt, sol } = alan;
  const cizgiler = [];
  let y = -ara * 0.5;
  let adim = ara * 1.35;
  for (let i = 0; y < alt; i++) {
    // Yukarıda uzun, aşağı indikçe sağa çekilen kısa çizgiler.
    const bas = sol + (W - sol) * Math.min(0.85, (y / alt) ** 1.6) * 0.9 + Math.sin(i * 1.7 + faz[2]) * ara * 2;
    const ham = [];
    for (let x = bas; x <= W + ara; x += 2) {
      const genlik = ara * (1.1 + 0.6 * Math.sin(i * 0.35 + faz[0])) * (W < 1100 ? 1.5 : 1);
      ham.push([x, y + genlik * Math.sin(x / (W * 0.13) + faz[0] + i * 0.28) + genlik * 0.45 * Math.sin(x / (W * 0.055) + faz[1] - i * 0.17)]);
    }
    if (ham.length > 1) cizgiler.push({ k: i, p: seyrelt(ham, ara) });
    y += adim;
    adim *= 1.045;
  }
  return cizgiler;
}

function nordlys({ W, ara, tohum, alan }) {
  const r = tohumla(tohum);
  const faz = Array.from({ length: 4 }, () => r() * 6.283);
  const { alt, sol } = alan;
  const cizgiler = [];
  let i = 0;
  for (let x0 = sol; x0 <= W + ara; x0 += ara * 0.95, i++) {
    const u = (x0 - sol) / (W - sol);
    const boy = alt * (0.7 + 0.2 * Math.sin(u * 7 + faz[0]) + 0.1 * Math.sin(u * 17 + faz[1])) * (0.75 + 0.25 * u);
    const tepe = -ara + alt * 0.06 * Math.sin(u * 5 + faz[2]);
    const ham = [];
    for (let y = tepe; y <= tepe + boy; y += 2) ham.push([x0 + ara * 1.6 * Math.sin(y / (alt * 0.35) + u * 9 + faz[3]), y]);
    if (ham.length > 1) cizgiler.push({ k: i, p: seyrelt(ham, ara * 1.05) });
  }
  return cizgiler;
}

// Lusekofte: zikzak bordürler, sekiz köşeli gül (åttebladsrose) bandı, bit (lus) noktaları. k = 0 belirgin, k = 1 soluk.
const GUL = [
  '....X....',
  '.X..X..X.',
  '..X.X.X..',
  '...XXX...',
  'XXXX.XXXX',
  '...XXX...',
  '..X.X.X..',
  '.X..X..X.',
  '....X....',
];
function kofte({ W, ara, alan }) {
  const { alt, sol } = alan;
  const sutun0 = Math.floor(sol / ara);
  const sutun1 = Math.ceil(W / ara) + 1;
  const satirlar = Math.ceil(alt / ara);
  const nokta = [[], []];
  const koy = (c, s, k) => nokta[k].push([c * ara + ara / 2, s * ara - ara * 0.3]);
  for (let s = 0; s <= satirlar; s++) {
    const b = s % 26;
    for (let c = sutun0; c <= sutun1; c++) {
      const m4 = ((c % 4) + 4) % 4;
      if (b <= 2 || (b >= 14 && b <= 16)) {
        const r = b <= 2 ? b : b - 14;
        if (m4 === r || m4 === 4 - r) koy(c, s, 0);
      } else if (b >= 4 && b <= 12) {
        if (GUL[b - 4][((c % 10) + 10) % 10] === 'X') koy(c, s, 0);
      } else if (b >= 18 && b <= 24 && b % 2 === 0 && m4 === ((b / 2) % 2) * 2) koy(c, s, 1);
    }
  }
  return [{ k: 0, p: nokta[0] }, { k: 1, p: nokta[1] }];
}

const URETICI = { fiyort, gelgit, nordlys, kofte };

export const DESEN_ESLE = {
  innenriks: 'fiyort', økonomi: 'fiyort', okonomi: 'fiyort',
  utenriks: 'gelgit',
  teknologi: 'nordlys', forklart: 'nordlys', analyse: 'nordlys', kommentar: 'nordlys',
  sport: 'kofte', kultur: 'kofte',
};

/** Kategori adı ya da imzalı tür (ör. "Økonomi", "forklart") → desen adı; bilinmeyende fiyort. */
export const desenSec = (anahtar) => DESEN_ESLE[String(anahtar ?? '').toLowerCase()] ?? 'fiyort';

/**
 * Deseni SVG olarak döndürür (kâğıt zeminin hemen üstüne konur).
 * @param {{ W: number, H: number, ad: string, tohum: string, kagit: string, g: number, ara: number, soluk: [number, number],
 *   alan: { sag: number, ust: number, rx: number, ry: number, adet: number, sol: number, alt: number } }} o
 *   g: ø boyu, ara: ø aralığı, soluk: [belirgin, soluk] çizgilerin kâğıda karışma oranı.
 */
export function desenSvg({ W, H, ad, tohum, kagit, g, ara, soluk, alan }) {
  const kof = ad === 'kofte' ? 1.2 : 1;
  const cizgiler = URETICI[ad]({ W, ara: ara * kof, tohum, alan });
  const boy = (g * kof) / 0.832;
  const s = (boy / 512) * 0.685933;
  const gg = g * kof;
  let o = `<defs><g id="o"><path d="${HALKA}"/><path d="${CIZGI}"/></g></defs>`;
  for (const { k, p } of cizgiler) {
    const belirgin = ad === 'kofte' ? k === 0 : k % 5 === 0;
    const renk = belirgin ? karis(BELIRGIN[Math.floor(k / 5) % 5], kagit, soluk[0]) : karis(TONLAR[k % 5], kagit, soluk[1]);
    let g1 = '';
    for (const [cx, cy] of p) {
      const x = cx - gg / 2;
      const y = cy - gg / 2;
      if (x < -gg || y < -gg || x > W || y > H) continue;
      g1 += `<use href="#o" transform="translate(${(x + (14.21 * boy) / 512 - 0.084 * boy).toFixed(1)} ${(y + (437.09 * boy) / 512 - 0.09 * boy).toFixed(1)}) scale(${s.toFixed(4)} ${(-s).toFixed(4)})"/>`;
    }
    if (g1) o += `<g fill="${renk}">${g1}</g>`;
  }
  return o;
}
