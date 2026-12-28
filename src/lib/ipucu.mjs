// Veri sayfalarındaki çizimlerin ipucu kutusu: data-ipucu taşıyan öğe, <title> çocuğu olan SVG öğesi ya da title
// niteliği. Tarayıcının geç açılan, dokunmatikte hiç açılmayan kutusunun yerine geçer. Yazı kartları (.g-kort) kendi
// ipucunu çizer. Betik çalışmazsa <title> ve title olduğu gibi kalır.
const ADAY = '[data-ipucu], svg *, [title]';

/** Kutunun sol kenarı: imlecin ortasında, ekranın içinde. */
export const solKenar = (x, en, ekran) => Math.max(8, Math.min(x - en / 2, ekran - en - 8));

/** Öğenin ipucu taşıyan en yakın atası ve metni; ilk rastlayışta yerli ipucu data-ipucu'ya taşınır (iki kutu açılmasın). */
function bul(hedef) {
  for (let e = hedef.closest?.(ADAY); e; e = e.parentElement?.closest(ADAY)) {
    if (e.closest('.g-kort, button, a, input, select, iframe')) return null;
    if (e.dataset.ipucu) return e;
    const t = e instanceof SVGElement && e.tagName !== 'svg' ? e.querySelector(':scope > title') : null;
    const metin = t?.textContent.trim() || e.getAttribute('title');
    if (!metin) continue;
    e.dataset.ipucu = metin;
    if (t) {
      t.remove();
      e.setAttribute('aria-label', metin);
    } else {
      e.removeAttribute('title');
      if (!e.textContent.trim()) e.setAttribute('aria-label', metin);
    }
    return e;
  }
  return null;
}

function baslat() {
  const kutu = document.createElement('div');
  kutu.className = 'ip-kutu';
  kutu.hidden = true;
  kutu.setAttribute('aria-hidden', 'true');
  document.body.append(kutu);
  let acik = null;
  const kapat = () => { acik = null; kutu.hidden = true; };
  const goster = (o) => {
    if (!(o.target instanceof Element) || !o.target.closest('main')) return kapat();
    const e = bul(o.target);
    if (!e) return kapat();
    if (e !== acik) {
      acik = e;
      kutu.textContent = e.dataset.ipucu;
      kutu.hidden = false;
    }
    const ust = o.clientY - kutu.offsetHeight - 14;
    kutu.style.left = `${solKenar(o.clientX, kutu.offsetWidth, document.documentElement.clientWidth)}px`;
    kutu.style.top = `${ust < 4 ? o.clientY + 18 : ust}px`;
  };
  document.addEventListener('pointermove', goster, { passive: true });
  document.addEventListener('pointerdown', goster, { passive: true });
  document.addEventListener('scroll', kapat, { passive: true, capture: true });
  document.addEventListener('keydown', (o) => { if (o.key === 'Escape') kapat(); });
  document.documentElement.addEventListener('pointerleave', kapat);
}

if (typeof document !== 'undefined') baslat();
