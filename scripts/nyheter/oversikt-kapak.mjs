// Liste kapağı: Morgen-/Ettermiddags-/Kveldsoversikt ve Dagens oppsummering. Haber kartlarıyla aynı kâğıt dili
// (fjord.mjs, 4 Aralık 2026): kâğıt zemin, sağ üstten taşan soluk ø deseni, büyük mürekkep başlık, altında haber
// başlıkları; maddeler arasında ince çizgi, kırmızı imleç, sol altta fiyort mavisi logo. Tarih, kaynak ve kategori
// çizilmez (dato parametresi eski çağrılar için kabul edilir, kullanılmaz).
// Başlık kesilmez ("…" yok): sığmayan madde kapağa girmez, "+N saker til" satırına eklenir.
// İki biçim: kapak 1200×675 (site, Telegram) ve dikey 1080×1350 (LinkedIn akışında daha çok yer kaplar).
import { fontlariDenetle, tekst, logo as logoCiz, R, desenSvg, BICIM } from './fjord.mjs';

export const BICIMLER = {
  kapak: { W: 1200, H: 675, pad: 64, ust: 56, baslik: 72, madde: 30, maddeH: 90, ara: 15, logo: 44, logoAlt: 611, daha: 26, desen: BICIM.kapak.desen },
  dikey: { W: 1080, H: 1350, pad: 80, ust: 110, baslik: 92, madde: 40, maddeH: 160, ara: 24, logo: 54, logoAlt: 1270, daha: 32, desen: BICIM.post.desen },
};

/** @returns {Promise<{ png: Buffer, ogeler: string[], kalan: number }>} */
export async function listeKart({ tittel, basliklar, toplam = basliklar.length, tohum = tittel, bicim = 'kapak' }) {
  const b = BICIMLER[bicim];
  const { W, H, pad: PAD } = b;
  await fontlariDenetle();
  const { default: sharp } = await import('sharp');
  const katmanlar = [];
  let svg = `<rect width="${W}" height="${H}" fill="${R.kagit}"/>`;
  svg += desenSvg({ W, H, ad: 'fiyort', tohum, kagit: R.kagit, ...b.desen });

  const baslik = await tekst(tittel, { font: 'TidsrostBred', boy: b.baslik, renk: R.murekkep, aralik: -Math.round(b.baslik * 0.07), iz: -0.02, gen: W - 2 * PAD });
  katmanlar.push({ input: baslik.input, left: PAD, top: b.ust });

  const logo = await logoCiz(R.fjord, b.logo);
  const logoY = b.logoAlt - logo.h;
  katmanlar.push({ input: logo.input, left: PAD, top: logoY });

  const listeUst = b.ust + baslik.h + 30;
  const listeAlt = logoY - 40;
  const genislik = W - 2 * PAD - 30;
  const ara = b.ara;
  const daha = (n) => tekst(`+${n} ${n === 1 ? 'sak' : 'saker'} til`, { font: 'TidsrostSemi', boy: b.daha, renk: R.gri });
  const imlec = Math.round(b.madde * 0.3);

  // Maddeler sırayla denenir; sonraki madde (ve gerekirse "+N" satırı) sığmıyorsa liste orada biter.
  const ogeler = [];
  let y = listeUst;
  for (const m of basliklar) {
    const t = await tekst(m, { font: 'TidsrostSemi', boy: b.madde, renk: R.murekkep, gen: genislik, aralik: 4 });
    if (t.h > b.maddeH) continue; // çok satıra taşan başlık kapağa girmez
    const kalanSonra = toplam - ogeler.length - 1;
    const dahaH = kalanSonra > 0 ? 14 + (await daha(kalanSonra)).h : 0;
    if (y + ara + t.h + ara + dahaH > listeAlt) break;
    svg += `<rect x="${PAD}" y="${y}" width="${W - 2 * PAD}" height="1.5" fill="${R.cizgi}"/>`;
    svg += `<rect x="${PAD}" y="${y + ara + Math.round(b.madde * 0.38)}" width="${imlec}" height="${imlec}" fill="${R.rod}"/>`;
    katmanlar.push({ input: t.input, left: PAD + 30, top: y + ara });
    y += ara + t.h + ara;
    ogeler.push(m);
  }
  if (ogeler.length) svg += `<rect x="${PAD}" y="${y}" width="${W - 2 * PAD}" height="1.5" fill="${R.cizgi}"/>`;
  const kalan = toplam - ogeler.length;
  if (kalan > 0) {
    const d = await daha(kalan);
    katmanlar.push({ input: d.input, left: PAD + 30, top: y + 14 });
  }

  const png = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg}</svg>`))
    .composite(katmanlar)
    .png()
    .toBuffer();
  return { png, ogeler, kalan };
}
