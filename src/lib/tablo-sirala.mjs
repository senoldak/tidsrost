// Tablolarda başlığa basınca sıralama: ilk basış (sayıda büyükten, metinde A'dan), ikinci ters, üçüncü özgün sıra.
// Sayfadaki uygun tablolara kendiliğinden eklenir; betik çalışmazsa tablo olduğu gibi okunur. Uygun: en az 4 satır,
// gövdede birleşik hücre yok; iki katlı başlıkta düğme en alttaki, tek sütunluk hücreye gelir. Takvim, ızgara, kendi sıralaması olan ve data-sirasiz taşıyan tablolara dokunmaz.
const AYLAR = { oca: 1, jan: 1, şub: 2, feb: 2, mar: 3, nis: 4, apr: 4, may: 5, mai: 5, haz: 6, jun: 6, tem: 7, jul: 7, ağu: 8, aug: 8, eyl: 9, sep: 9, eki: 10, okt: 10, oct: 10, kas: 11, nov: 11, ara: 12, des: 12, dec: 12 };
const TOPLAM = /^(toplam|genel|total|totalt|sum|i alt)(?!\p{L})/iu;

const ay = (s) => AYLAR[s.toLocaleLowerCase('tr').slice(0, 3)] ?? AYLAR[s.toLowerCase().slice(0, 3)];
const gun = (y, a, g) => y * 10000 + a * 100 + g;

/** Tarih (2026-10-12, 12.10.2026, 12 Ekim 2026, 12. oktober 2026, Eki 2026, 12 Ekim, Oct 12, 2026) → sıralanabilir sayı ya da null. */
export function tarih(s) {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (m) return gun(+m[1], +m[2], +(m[3] ?? 0));
  m = t.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?!\d)/);
  if (m) return gun(+m[3], +m[2], +m[1]);
  m = t.match(/^(?:(\d{1,2})\.? )?(\p{L}+)\.? (\d{4})$/u);
  if (m && ay(m[2])) return gun(+m[3], ay(m[2]), +(m[1] ?? 0));
  m = t.match(/^(\d{1,2})\.? (\p{L}+)$/u);
  if (m && ay(m[2])) return gun(0, ay(m[2]), +m[1]);
  m = t.match(/^(\p{L}+)\.? (\d{1,2}), (\d{4})$/u);
  if (m && ay(m[1])) return gun(+m[3], ay(m[1]), +m[2]);
  return null;
}

/** Hücredeki sayı; başında yalnız işaret, para birimi ya da ≈ gibi imler olabilir. Ölçek sözcüğü (bin, milyon, mrd.) çarpan olur. */
export function sayi(s, dil = 'tr') {
  const t = s.replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[−–]/g, '-').trim();
  const m = t.match(/^[^\p{L}\d-]*(-?)[^\p{L}\d-]*(\d[\d.,]*(?: \d{3}(?!\d)[\d.,]*)*)(?:\s*(\p{L}+))?/u) ?? t.match(/^(-?)(?:TL|kr|USD|EUR|NOK)\s*(\d[\d.,]*(?: \d{3}(?!\d)[\d.,]*)*)(?:\s*(\p{L}+))?/u);
  if (!m) return null;
  const ham = m[2].replace(/[.,]+$/, '').replace(/ /g, '');
  const n = Number(dil === 'en' ? ham.replace(/,/g, '') : ham.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const birim = (m[3] ?? '').toLocaleLowerCase('tr');
  const kat = /^(bin|tusen|thousand)$/.test(birim) ? 1e3 : /^(mn|mio|mill|milyon|million|millioner)$/.test(birim) ? 1e6 : /^(mr|mrd|milyar|milliard|milliarder|billion)$/.test(birim) ? 1e9 : /^(trilyon|trillion|billioner)$/.test(birim) ? 1e12 : 1;
  return (m[1] ? -1 : 1) * n * kat;
}

const BOS = /^[-–—−·.\s]*$/;

/** Sütunun hücre metinleri → sıralama anahtarları. Dolu hücrelerin hepsi tarihse tarih, en az %80'i sayıysa sayı, yoksa metin. */
export function anahtarlar(metinler, dil) {
  const dolu = metinler.filter((s) => !BOS.test(s));
  for (const [tur, oku, esik] of [['tarih', tarih, 1], ['sayi', (s) => sayi(s, dil), 0.8]]) {
    const n = dolu.filter((s) => oku(s) !== null).length;
    if (dolu.length && n >= dolu.length * esik) return { tur, degerler: metinler.map((s) => (BOS.test(s) ? null : oku(s))) };
  }
  return { tur: 'metin', degerler: metinler.map((s) => (BOS.test(s) ? null : s.trim())) };
}

/** Satır sırası (indis listesi): yon 1 artan, -1 azalan; boşlar her yönde sonda, eşitler özgün sırada. */
export function sira(degerler, yon, dil) {
  const kars = new Intl.Collator(dil, { numeric: true, sensitivity: 'base' });
  return degerler.map((_, i) => i).sort((a, b) => {
    const x = degerler[a], y = degerler[b];
    if (x === null || y === null) return x === y ? a - b : x === null ? 1 : -1;
    return yon * (typeof x === 'string' ? kars.compare(x, y) : x - y) || a - b;
  });
}

const METIN = {
  tr: { sirala: 'sıralamak için basın' },
  nb: { sirala: 'trykk for å sortere' },
  en: { sirala: 'press to sort' },
};

/** Başlık hücreleri sütun sırasıyla: her sütunun en alttaki, tek sütun kaplayan hücresi (yoksa null). */
function basliklariBul(kafa) {
  const sutun = [];
  const dolu = [];
  [...kafa.rows].forEach((r, y) => {
    let x = 0;
    for (const h of r.cells) {
      while (dolu[y]?.[x]) x++;
      for (let a = 0; a < h.rowSpan; a++) for (let b = 0; b < h.colSpan; b++) (dolu[y + a] ??= [])[x + b] = true;
      for (let b = 0; b < h.colSpan; b++) sutun[x + b] = h.colSpan === 1 ? h : null;
      x += h.colSpan;
    }
  });
  return sutun;
}

/** Sıralanabilen tablonun başlık hücreleri; tablo uygun değilse null. */
function uygun(t) {
  if (t.closest('.g-kort, [data-sirasiz]') || /takvim|kalender|izgara|matrise/.test(t.className)) return null;
  const kafa = t.tHead;
  if (!kafa || t.tBodies.length !== 1 || t.tBodies[0].rows.length < 4) return null;
  // Kendi sıralaması olan tablo: aria-sort, başlıkta düğme ya da data-sira… / data-sort… niteliği.
  if (kafa.querySelector('button, [aria-sort]') || [...kafa.querySelectorAll('th')].some((h) => Object.keys(h.dataset).some((k) => /^(sira|sort)/.test(k)))) return null;
  const sutun = basliklariBul(kafa);
  const n = sutun.length;
  return n > 1 && [...t.tBodies[0].rows].every((r) => r.cells.length === n && [...r.cells].every((c) => c.colSpan === 1 && c.rowSpan === 1)) ? sutun : null;
}

/** Hücrenin görünen metni: gizli para birimi seçenekleri sıraya karışmaz. Satır gizliyse bütün metin. */
const gorunen = (c) => c.innerText ?? c.textContent;

function hazirla(t, sutunlar, dil) {
  const govde = t.tBodies[0];
  const basliklar = sutunlar.filter(Boolean);
  let ozgun = null;
  sutunlar.forEach((th, k) => {
    if (!th?.textContent.trim() || th.querySelector('a, input')) return;
    // Her satırda aynı yazı (indirme düğmesi gibi): sıralanacak bir şey yok.
    if (new Set([...govde.rows].map((r) => r.cells[k].textContent.trim())).size < 2) return;
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'ts-dugme';
    d.title = (METIN[dil] ?? METIN.tr).sirala;
    d.append(...th.childNodes);
    th.append(d);
    d.addEventListener('click', () => {
      // Sıra ilk basışta alınır: sayfanın kendi betiği satırları sonradan doldurmuş olabilir.
      const onceki = th.getAttribute('aria-sort');
      if (!ozgun || !basliklar.some((b) => b.hasAttribute('aria-sort'))) ozgun = [...govde.rows];
      const toplam = ozgun.filter((r) => /toplam|total|sum/.test(r.className) || TOPLAM.test(r.cells[0].textContent.trim()));
      const satirlar = ozgun.filter((r) => !toplam.includes(r));
      const { tur, degerler } = anahtarlar(satirlar.map((r) => r.cells[k].dataset.deger ?? r.cells[k].querySelector('time[datetime]')?.dateTime.slice(0, 10) ?? gorunen(r.cells[k])), dil);
      const ilk = tur === 'metin' ? 'ascending' : 'descending';
      const yeni = !onceki ? ilk : onceki === ilk ? (ilk === 'ascending' ? 'descending' : 'ascending') : null;
      for (const b of basliklar) b.removeAttribute('aria-sort');
      if (yeni) th.setAttribute('aria-sort', yeni);
      govde.append(...(yeni ? [...sira(degerler, yeni === 'ascending' ? 1 : -1, dil).map((i) => satirlar[i]), ...toplam] : ozgun));
    });
  });
}

if (typeof document !== 'undefined') {
  const dil = document.documentElement.lang.slice(0, 2).replace(/^n[on]$/, 'nb') || 'tr';
  // Ana sayfa tahtası gibi <main> dışında duran tablolar da var; yalnız alt bilgi ve menü dışarıda kalır.
  for (const t of document.querySelectorAll('table:not(footer table, nav table)')) {
    const sutunlar = uygun(t);
    if (sutunlar) hazirla(t, sutunlar, dil);
  }
}
