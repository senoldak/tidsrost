// Kâğıt görsel dili (sahibin kararı, 4 Aralık 2026; finfolis ve kifobu çizgisinde): açık kâğıt zemin, büyük mürekkep
// başlık, kırmızı kategori etiketi, sol altta fiyort mavisi logo. Arka planda kategoriyi işaret eden çok soluk ø deseni
// (desen.mjs) kartın üstünden ve sağından taşar. Kartta tarih, saat, yönlendirme yazısı ve kırmızı çizgi yoktur.
// Önceki dil (18 Ekim 2026): koyu fjord zemin, beyaz başlık, eş yükselti dokusu.
// Dört biçim: site kapağı 1200×675, Instagram/Facebook postu 1080×1350, story ve reels 1080×1920.
// Dönüş { svg, katmanlar, canli } → bilde.mjs kapakCiz ile PNG olur; canli reels.mjs canlandırması içindir.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { desenSec, desenSvg, tohumla } from './desen.mjs';

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');
const LOGO_SVG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'brand', 'logo', 'tidsrost-ordmerke-hvit.svg');

// kagit: kart zemini, murekkep: başlık, murekkep2: alt başlık ve ingress, gri: ikincil yazı, cizgi: ince ayraç.
const R = { fjord: '#0d3557', rod: '#c8281e', hvit: '#ffffff', kagit: '#f4f3ee', murekkep: '#16191c', murekkep2: '#3b4148', gri: '#5d6168', cizgi: '#d9dcde' };

// Archivo'dan türetilmiş sabit kesimler (fonts/README.md, OFL):
// TidsrostBred 700/110 (kart başlığı, logonun geniş Archivo'suyla akraba), TidsrostTittel 900/78, TidsrostTung 800/100,
// TidsrostSemi 600/100, TidsrostBrod 450/100.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// iz: harf aralığı, punto oranı (ör. 0.1 = puntonun %10'u).
async function tekst(s, { font, boy, renk, gen, aralik = 0, iz = 0 }) {
  const { default: sharp } = await import('sharp');
  // Dar kesimde boşluk çok ince kalıyor; kelime arasına kıl boşluğu eklenir (satır sonu düz boşlukta kırılır).
  const ic = font === 'TidsrostTittel' ? esc(s).replace(/ /g, '  ') : esc(s);
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${renk}"${iz ? ` letter_spacing="${Math.round(iz * boy * 1024)}"` : ''}>${ic}</span>`,
      font: `${font} ${boy}`,
      fontfile: path.join(FONT_DIR, `${font}.ttf`),
      rgba: true,
      dpi: 72,
      ...(gen ? { width: Math.round(gen), wrap: 'word' } : {}),
      ...(aralik ? { spacing: aralik } : {}),
    },
  }).png().toBuffer({ resolveWithObject: true });
  return { input: data, w: info.width, h: info.height };
}

// Logo: brand/logo ordmerke (Archivo 800, wdth 112; glif yolu, yazı tipi gerekmez), tek renk. Eskiden "tidsrøst" kapakta
// TidsrostTung ile metin olarak yazılıyordu; diğer sitelerin kartları gibi gerçek logo kullanılır (4 Aralık 2026).
// boy: eski metin logosunun puntosu; kırpılmış yazı kutusunun yüksekliği ≈ 0,74 × boy (aynı görünen büyüklük).
// Dönüş tekst() ile aynı biçim: { input, w, h }.
const logoOnbellek = new Map();
async function logo(renk, boy) {
  const anahtar = `${renk}-${boy}`;
  if (!logoOnbellek.has(anahtar)) {
    logoOnbellek.set(anahtar, (async () => {
      const { default: sharp } = await import('sharp');
      const svg = readFileSync(LOGO_SVG, 'utf8').replace(/fill="#ffffff"/gi, `fill="${renk}"`);
      const kirpik = await sharp(Buffer.from(svg), { density: 288 }).trim({ threshold: 1 }).png().toBuffer();
      const { data, info } = await sharp(kirpik).resize({ height: Math.round(boy * 0.74) }).png().toBuffer({ resolveWithObject: true });
      return { input: data, w: info.width, h: info.height };
    })());
  }
  return logoOnbellek.get(anahtar);
}

// Yazı tipi bekçisi: sharp/Pango yazı tipi dosyasını yükleyemezse hata vermeden başka bir yazı tipine düşer ve kapak
// sessizce bozulur. Her kesimle bilinen bir metin çizilir; genişlik, yükseklik ve mürekkep (alfa toplamı) beklenen
// parmak iziyle karşılaştırılır. Örnek: yedek yazı tipi 950×100 / 12.859, TidsrostTittel 972×115 / 40.217.
export const FONT_IZI = {
  TidsrostBred: { w: 1200, h: 112, murekkep: 38518 },
  TidsrostTittel: { w: 972, h: 115, murekkep: 40217 },
  TidsrostTung: { w: 1138, h: 114, murekkep: 40174 },
  TidsrostSemi: { w: 1054, h: 112, murekkep: 31796 },
  TidsrostBrod: { w: 1031, h: 110, murekkep: 26192 },
};
export async function fontIzi(font) {
  const { default: sharp } = await import('sharp');
  const { data, info } = await sharp({ text: { text: 'Hamburgefonstiv ÆØÅ', font: `${font} 100`, fontfile: path.join(FONT_DIR, `${font}.ttf`), rgba: true, dpi: 72 } })
    .raw().toBuffer({ resolveWithObject: true });
  let a = 0;
  for (let i = 3; i < data.length; i += 4) a += data[i];
  return { w: info.width, h: info.height, murekkep: Math.round(a / 255) };
}
let fontlarTamam = null;
export function fontlariDenetle() {
  fontlarTamam ??= (async () => {
    for (const [font, bek] of Object.entries(FONT_IZI)) {
      const iz = await fontIzi(font);
      const uyar = Math.abs(iz.w - bek.w) / bek.w > 0.04 || Math.abs(iz.h - bek.h) > 8 || Math.abs(iz.murekkep - bek.murekkep) / bek.murekkep > 0.15;
      if (uyar) throw new Error(`::error::Yazı tipi ${font} yüklenmedi ya da başka yazı tipine düşüldü (ölçülen ${JSON.stringify(iz)}, beklenen ${JSON.stringify(bek)})`);
    }
  })();
  return fontlarTamam;
}

// Tohumlu kapalı eş yükselti eğrileri: önceki Fjord dilinden; yalnız profil kapakları (scripts/sosyal-kapak.mjs) kullanır.
export function konturlar({ cx, cy, rx, ry, adet, tohum, kalin = 1, renk = '#24557f' }) {
  const r = tohumla(tohum);
  const faz = Array.from({ length: 4 }, () => r() * 6.283);
  const g = [0.16, 0.1, 0.06, 0.04].map((x) => x * (0.7 + r() * 0.6));
  let o = '';
  for (let i = 0; i < adet; i++) {
    const k = 1 - i / adet;
    const p = [];
    for (let a = 0; a <= 120; a++) {
      const t = (a / 120) * 6.283;
      const d = 1 + g[0] * Math.sin(2 * t + faz[0] + i * 0.15) + g[1] * Math.sin(3 * t + faz[1]) + g[2] * Math.sin(5 * t + faz[2] - i * 0.2) + g[3] * Math.sin(7 * t + faz[3]);
      p.push(`${(cx + Math.cos(t) * rx * k * d).toFixed(1)},${(cy + Math.sin(t) * ry * k * d).toFixed(1)}`);
    }
    o += `<polygon points="${p.join(' ')}" fill="none" stroke="${renk}" stroke-width="${(i % 5 === 0 ? 3 : 1.4) * kalin}"/>`;
  }
  return o;
}

// "… – …" → ana başlık + alt başlık (alt başlık ikinci satırda, daha küçük).
export function bol(tittel) {
  const ana = String(tittel ?? '').trim();
  const d = ana.match(/^(.{12,}?)\s+[–—-]\s+(.{8,})$/);
  if (!d) return { ana, alt: null };
  return { ana: d[1], alt: d[2][0].toUpperCase() + d[2].slice(1) };
}

// metin: dikey kartta metin bloğunun üst sınırı (desen bunun üstünde yoğunlaşır).
// cikartma: story'de başlık bloğu ile logo arasında link çıkartmasına ayrılan boşluk.
// desen.alan: sag/ust fiyort halkalarının merkezi (sağ üst köşeye göre), sol/alt diğer desenlerin kapladığı bölge.
export const BICIM = {
  kapak: { W: 1200, H: 675, pad: 64, ust: 64, alt: 611, gen: 620, ana: [80, 48], kat: 28, altB: 32, ing: 0, logo: 44,
    desen: { g: 12, ara: 19, soluk: [0.3, 0.5], alan: { sag: 60, ust: 30, rx: 740, ry: 500, adet: 22, sol: 470, alt: 640 } } },
  post: { W: 1080, H: 1350, pad: 80, ust: 80, alt: 1270, metin: 600, gen: 920, ana: [112, 64], kat: 34, altB: 44, ing: 0, logo: 54,
    desen: { g: 16, ara: 25, soluk: [0.05, 0.25], alan: { sag: 70, ust: 110, rx: 860, ry: 720, adet: 24, sol: 0, alt: 700 } } },
  // Story'de üstte ~270, altta ~340 px Instagram arayüzünün altında kalır; içerik aradaki güvenli alanda.
  story: { W: 1080, H: 1920, pad: 80, ust: 270, alt: 1580, metin: 660, cikartma: 160, gen: 920, ana: [112, 68], kat: 36, altB: 46, ing: 44, logo: 58,
    desen: { g: 16, ara: 25, soluk: [0.05, 0.25], alan: { sag: 70, ust: 240, rx: 860, ry: 920, adet: 26, sol: 0, alt: 760 } } },
  // Reels: altta açıklama (~420 px), sağda beğen/yorum sütunu (~150 px) arayüzün altında kalır; metin bu alanlara girmez.
  // Ingress yok: videonun açıklaması metni taşır.
  reels: { W: 1080, H: 1920, pad: 80, ust: 250, alt: 1480, metin: 640, gen: 850, ana: [112, 68], kat: 36, altB: 46, ing: 0, logo: 58,
    desen: { g: 16, ara: 25, soluk: [0.05, 0.25], alan: { sag: 70, ust: 240, rx: 860, ry: 920, adet: 26, sol: 0, alt: 760 } } },
};

const TUR = { forklart: 'Forklart', analyse: 'Analyse', kommentar: 'Kommentar' };

/**
 * @param {{ tittel: string, ingress?: string, tohum?: string, omslag?: Buffer, forfatter?: string, sjanger?: string, kategori?: string }} m
 *   kategori: görünen ad (ör. "Økonomi"); kırmızı etiket ve desen seçimi. İmzalı yazıda etiket yerine tür (Forklart…).
 *   omslag: haberin harita/grafik kapağı (1200×675); post, story ve reels'te desenin yerine üstte durur.
 *   forfatter: imzalı yazı; yazar adı başlığın altında kırmızı. tohum: desen tohumu (yoksa başlık).
 *   Eski çağrılardaki dato yok sayılır: kartta tarih yok (sahibin kararı, 4 Aralık 2026).
 * @param {'kapak'|'post'|'story'|'reels'} bicim
 */
export async function fjordKart(m, bicim = 'kapak') {
  await fontlariDenetle();
  const b = BICIM[bicim];
  const { W, H, pad, alt } = b;
  const yatay = W > H;
  const imzali = Boolean(m.forfatter);
  const tur = imzali ? (TUR[m.sjanger] ?? 'Forklart') : null;
  const etiketAd = tur ?? m.kategori;
  const katmanlar = [];
  const parcalar = [];
  const katman = (rol, k) => { katmanlar.push(k); parcalar.push({ rol, ...k }); };

  let zemin = `<rect width="${W}" height="${H}" fill="${R.kagit}"/>`;
  const omslag = Boolean(m.omslag) && !yatay;
  if (!omslag) zemin += desenSvg({ W, H, ad: desenSec(tur ?? m.kategori), tohum: m.tohum ?? m.tittel, kagit: R.kagit, ...b.desen });

  let y = yatay ? b.ust : b.metin;
  if (omslag) {
    const { default: sharp } = await import('sharp');
    const ic = W - 2 * pad;
    const oh = Math.round((ic * 675) / 1200);
    katman('omslag', { input: await sharp(m.omslag).resize(ic, oh).png().toBuffer(), left: pad, top: b.ust });
    y = b.ust + oh + 56;
  }
  if (etiketAd) {
    const e = await tekst(etiketAd.toLocaleUpperCase('nb-NO'), { font: 'TidsrostTung', boy: b.kat, renk: R.rod, iz: 0.1 });
    katman(imzali ? 'etiket' : 'kategori', { input: e.input, left: pad, top: y });
    y += e.h + Math.round(b.kat * 1.1);
  }

  const lg = await logo(R.fjord, b.logo);
  katman('logo', { input: lg.input, left: pad, top: alt - lg.h });
  const sinir = alt - lg.h - (yatay ? 64 : 72 + (b.cikartma ?? 0));

  const { ana, alt: altBaslik } = bol(m.tittel);
  const ek = [];
  if (altBaslik) ek.push(['alt', await tekst(altBaslik, { font: 'TidsrostSemi', boy: b.altB, renk: R.murekkep2, gen: b.gen, aralik: 4 }), Math.round(b.altB * 0.75)]);
  else if (b.ing && m.ingress) ek.push(['ing', await tekst(m.ingress, { font: 'TidsrostBrod', boy: b.ing, renk: R.murekkep2, gen: b.gen, aralik: 8 }), Math.round(b.ing * 0.75)]);
  if (imzali) ek.push(['imza', await tekst(m.forfatter, { font: 'TidsrostTung', boy: Math.round(b.altB * 0.9), renk: R.rod }), 20]);
  const ekH = ek.reduce((t, [, e, ara]) => t + ara + e.h, 0);

  // Metin sığmazsa başlık puntosu küçülür (alt sınır b.ana[1]); uzun tek kelime de satıra sığmalı.
  let punto = b.ana[0];
  let anaT;
  for (;;) {
    anaT = await tekst(ana, { font: 'TidsrostBred', boy: punto, renk: R.murekkep, gen: b.gen, aralik: -Math.round(punto * 0.07), iz: -0.02 });
    if ((y + anaT.h + ekH <= sinir && anaT.w <= b.gen + 4) || punto <= b.ana[1]) break;
    punto -= 4;
  }
  katman('ana', { input: anaT.input, left: pad, top: y });
  y += anaT.h;
  for (const [rol, e, ara] of ek) { y += ara; katman(rol, { input: e.input, left: pad, top: y }); y += e.h; }

  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${zemin}</svg>`,
    katmanlar,
    canli: { W, H, zemin, parcalar },
  };
}

// Veri kapakları (bilde.mjs kursgraf, tallkort) aynı renkleri, yazı tiplerini ve deseni kullanır.
export const fjordAraclari = { R, tekst, logo, desenSvg };

// Liste kartları (oversikt-kapak.mjs) aynı metin çizimini, renkleri ve deseni kullanır.
export { tekst, R, logo, desenSvg };
