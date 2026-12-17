import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anlamliHata, veriDurumu } from './veri-durumu-bildir.mjs';

// finfolis'in 17 Aralık 2026 turundan gerçek stderr'ler (kısaltılmış): alarmlar "}" ve "Node.js v22.23.5" gösteriyordu.
const CAUSE = `Hata oluştu: TypeError: fetch failed
    at node:internal/deps/undici/undici:15456:13
    at async main (file:///home/runner/work/finfolis/finfolis/scripts/tcmb-swap-orani.mjs:153:52) {
  [cause]: ConnectTimeoutError: Connect Timeout Error (attempted address: evds3.tcmb.gov.tr:443, timeout: 10000ms)
      at onConnectTimeout (node:internal/deps/undici/undici:2825:28) {
    code: 'UND_ERR_CONNECT_TIMEOUT',
    [Symbol(undici.error.UND_ERR)]: true,
    [Symbol(undici.error.UND_ERR_CONNECT_TIMEOUT)]: true
  }
}
`;
const YAKALANMAMIS = `Liste alınamadı (2025): fetch failed
Liste alınamadı (2026): fetch failed
file:///home/runner/work/finfolis/finfolis/scripts/veri/ppk-metinler.mjs:78
  if (listeBasari === 0) throw new Error('Hiçbir yıl listesi alınamadı; var olan dosya korunuyor');
                               ^

Error: Hiçbir yıl listesi alınamadı; var olan dosya korunuyor
    at ppkMetinleriUret (file:///home/runner/work/finfolis/finfolis/scripts/veri/ppk-metinler.mjs:78:32)

Node.js v22.23.5
`;

test('anlamliHata: [cause] satırı hata satırına eklenir, nesne dökümü atılır', () => {
  assert.equal(
    anlamliHata(CAUSE),
    'Hata oluştu: TypeError: fetch failed — ConnectTimeoutError: Connect Timeout Error (attempted address: evds3.tcmb.gov.tr:443, timeout: 10000ms)',
  );
});

test('anlamliHata: yakalanmamış hata; kaynak yankısı ve Node sürümü atlanır, önceki başarısızlık neden olur', () => {
  assert.equal(anlamliHata(YAKALANMAMIS), 'Error: Hiçbir yıl listesi alınamadı; var olan dosya korunuyor ← Liste alınamadı (2026): fetch failed');
});

test('anlamliHata: hata satırı yoksa son anlamlı satır; boşsa boş', () => {
  assert.equal(anlamliHata('[tahmin-veri] alınamadı, dosyalar korunuyor: fetch failed\n'), '[tahmin-veri] alınamadı, dosyalar korunuyor: fetch failed');
  assert.equal(anlamliHata('(node:12) ExperimentalWarning: x\n}\n\nNode.js v22.23.5\n'), '');
  assert.equal(anlamliHata(undefined), '');
  assert.equal(anlamliHata(`Error: ${'x'.repeat(500)}`).length, 300);
});

test('anlamliHata: ilgisiz önceki satır nedene eklenmez', () => {
  assert.equal(anlamliHata('1. BIST 100 verisi çekiliyor...\nError: boş yanıt\n'), 'Error: boş yanıt');
});

test('veriDurumu: betikler tekilleşir; hata yalnız listedeki betik için', () => {
  const d = veriDurumu('emsal-ulkeler\nenflasyon-katkilari\nemsal-ulkeler\n\n', { 'emsal-ulkeler': 'Error: 500 Internal Server Error\n', bilinmeyen: 'x' });
  assert.deepEqual(d, { betikler: ['emsal-ulkeler', 'enflasyon-katkilari'], hatalar: [{ betik: 'emsal-ulkeler', mesaj: 'Error: 500 Internal Server Error' }] });
  assert.deepEqual(veriDurumu('', {}), { betikler: [], hatalar: [] });
  assert.deepEqual(veriDurumu('a', { a: '' }).hatalar, [{ betik: 'a', mesaj: '' }]);
});
