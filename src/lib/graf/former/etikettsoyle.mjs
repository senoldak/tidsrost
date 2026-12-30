// Kaynak: mecmua/site-ortak/graf/former/etikettsoyle.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Etiketli sütun: tek sütun renkli, tepesinden geçen kesik çizgi ve etiket ötekilerle farkı gösterir.
import { kortEnhet, kortNavn, r2, tekst, tom, verdiTekst } from '../felles.mjs';
import { enSerie, ferdig, fremhevet, tips } from './kort.mjs';

/** @param {import('../sema.mjs').GrafData} d */
export function tegn(d) {
  const bredde = 400, H = 230, U = 30, A = 26;
  const des = d.desimaler ?? 1, enh = kortEnhet(d.enhet), p = d.serier[0].punkter, n = p.length;
  const funn = p.findIndex((q) => !tom(q.y) && fremhevet(d, p).includes(String(q.x))), vi = funn < 0 ? p.findLastIndex((q) => !tom(q.y)) : funn;
  const maks = Math.max(...p.map((q) => q.y ?? 0)) || 1, y = (v) => H - A - (v / maks) * (H - A - U), bw = bredde / n, w = Math.min(46, bw * 0.78);
  const deler = [], X = (i) => i * bw + bw / 2;
  const punkter = p.map((q, i) => {
    const h = H - A - y(q.y ?? 0), r = Math.min(7, w / 4, h), x = X(i) - w / 2;
    deler.push(`<g data-i="${i}"><rect class="g-luft" x="${r2(i * bw)}" y="0" width="${r2(bw)}" height="${H}"/>${tom(q.y) ? '' : `<path class="${i === vi ? 'g-f-su' : 'g-f-bar'}" d="M${r2(x)} ${H - A}v-${r2(h - r)}q0 -${r2(r)} ${r2(r)} -${r2(r)}h${r2(w - 2 * r)}q${r2(r)} 0 ${r2(r)} ${r2(r)}v${r2(h - r)}z"/>`}${tekst(X(i), H - 8, kortNavn(String(q.x), Math.max(3, Math.floor(bw / 6.8))), `text-anchor="middle"${i === vi ? ' class="g-t-sterk"' : ''}`)}</g>`);
    return { x: X(i), y: y(q.y ?? 0), tekst: tips(q.x, q.y, des, enh) };
  });
  const v = p[vi].y, yy = y(v), t = `${p[vi].x}: ${verdiTekst(v, des, enh)}`, tb = t.length * 7 + 14;
  // Kutu çizginin boş ucunda durur; iki uçta da sütun varsa en üstte, vurgulu sütunun hizasında.
  const fri = (x) => p.every((q, i) => tom(q.y) || X(i) + w / 2 <= x || X(i) - w / 2 >= x + tb || y(q.y) > yy + 12);
  const ende = (X(vi) < bredde / 2 ? [bredde - tb, 0] : [0, bredde - tb]).find(fri);
  const bx = ende ?? Math.max(0, Math.min(bredde - tb, X(vi) - tb / 2)), by = ende === undefined ? 0 : yy - 11;
  deler.push(`<line class="g-etikettlinje" x1="0" x2="${bredde}" y1="${r2(yy)}" y2="${r2(yy)}"/><rect class="g-f-kontur" x="${r2(bx)}" y="${r2(by)}" width="${tb}" height="22" rx="4"/>`, tekst(bx + tb / 2, by + 15, t, 'text-anchor="middle" class="g-boks-t"'));
  return ferdig(d, { bredde, H, deler, punkter, ...enSerie(d, des, enh) });
}
