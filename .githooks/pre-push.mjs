// Kaynak: mecmua/site-ortak/kanca/.githooks/pre-push.mjs. Burada düzenleme; kaynağı düzenleyip node site-ortak/kopyala.mjs çalıştır.
// Push'tan önce npm test'i yerelde koşar; test düşerse push durur. Yalnız içerik, veri ya da belge değiştiyse koşmaz:
// yazı zinciri onaylanan yazıyı bu klasörden iter ve git push'a 120 sn tanır (yazi-isleri/onay/akis.mjs).
// Girdi (stdin): "<yerel ref> <yerel sha> <uzak ref> <uzak sha>" satırları.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SIFIR = /^0+$/;
const TESTSIZ = [/^src\/content\//, /^public\//, /^src\/data\/.*\.jsonl?$/, /\.md$/];

const git = (...args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// Değişen dosyalar; taban yerelde yoksa null (o zaman testler koşar).
function degisenler(yerel, uzak) {
  try {
    const taban = SIFIR.test(uzak) ? git('merge-base', yerel, 'origin/main') : uzak;
    return git('diff', '--name-only', '--no-renames', taban, yerel).split('\n').filter(Boolean);
  } catch {
    return null;
  }
}

const gerekli = readFileSync(0, 'utf8').split('\n').some((satir) => {
  const [, yerel, , uzak] = satir.trim().split(/\s+/);
  if (!yerel || SIFIR.test(yerel)) return false; // boş satır ya da dal silme
  return degisenler(yerel, uzak)?.some((d) => !TESTSIZ.some((r) => r.test(d))) ?? true;
});

if (!gerekli) {
  console.log('pre-push: test gerektiren değişiklik yok.');
  process.exit(0);
}

console.log('pre-push: testler koşuyor…');
// Git kancaya GIT_DIR gibi değişkenler verir; testler geçici depoda git çalıştırırsa bu deponun ayarlarını bozar.
const env = Object.fromEntries(Object.entries(process.env).filter(([ad]) => !/^GIT_/i.test(ad)));
const r = spawnSync('npm test', { stdio: ['ignore', 'inherit', 'inherit'], shell: true, env });
if (r.status !== 0) {
  console.error('pre-push: testler geçmedi, push durduruldu.');
  process.exit(1);
}
console.log('pre-push: testler geçti.');
