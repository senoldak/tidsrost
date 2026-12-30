// Paylaşım sorunlarını mecmua-saat üzerinden Redaksjon Telegram grubuna bildirir. Bildirim düşerse paylaşım sürer.
//   sahibeBildir(metin)   tek seferlik haber (yanıtı kaybolan gönderi: hesaba elle bakılmalı)
//   node scripts/sosial/bildir.mjs   sosial.yml'in son adımı: turun sonucuyla alarm açar, sorunsuz turda "Düzeldi" gider.
//     Reels turunu saat zaten izler; bu adım yayından sonra başlayan paylaşım turu içindir.
import { fileURLToPath } from 'node:url';

async function gonder(uc, govde) {
  const { MOTOR_URL, MOTOR_ANAHTARI } = process.env;
  if (!MOTOR_URL || !MOTOR_ANAHTARI) return console.log('[bildir] motor ayarı yok, bildirilmedi');
  try {
    const r = await fetch(`${MOTOR_URL.replace(/\/+$/, '')}/motor/tidsrost/${uc}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${MOTOR_ANAHTARI}`, 'content-type': 'application/json' },
      body: JSON.stringify(govde),
      signal: AbortSignal.timeout(20_000),
    });
    console.log(`[bildir] ${uc}: HTTP ${r.status}`);
  } catch (e) {
    console.log(`[bildir] ${uc} gönderilemedi: ${e.name}`);
  }
}

export const sahibeBildir = (metin) => gonder('bildirim', { metin });

/** Turun sorunu, yoksa null. sonuc: adımların GitHub sonuçları; hatalar: del.mjs'in çıktısı; bitti: betik sona vardı. */
export function turSorunu({ paylas, kayit, hatalar = '', bitti = '' }) {
  if (kayit === 'failure') return 'Paylaşım durumu kaydedilemedi; sonraki turda aynı haberler yeniden gidebilir.';
  if (hatalar) return hatalar.slice(0, 300);
  if (paylas === 'failure' && bitti !== '1') return 'Paylaşım betiği yarıda kesildi.';
  if (paylas === 'skipped') return 'Paylaşım turu başlayamadı.';
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { PAYLAS, KAYIT, HATALAR, BITTI } = process.env;
  const mesaj = turSorunu({ paylas: PAYLAS, kayit: KAYIT, hatalar: HATALAR, bitti: BITTI });
  await gonder('veri', { betikler: ['sosyal-medya'], hatalar: mesaj ? [{ betik: 'sosyal-medya', mesaj }] : [] });
}
