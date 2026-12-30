// Veri koşucusu baştan sona, sahte ağla ve geçici klasörde: kaynak düşerse, boş ya da biçimi değişmiş yanıt verirse eski
// dosya aynen kalır ve kaynağın alarmı açılır (EVDS'de sessizce değişen seriler haftalarca eski veri göstermişti).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEPO = fileURLToPath(new URL('../../', import.meta.url));
const kok = mkdtempSync(path.join(os.tmpdir(), 'hent-'));
after(() => rmSync(kok, { recursive: true, force: true }));

mkdirSync(path.join(kok, 'src/data'), { recursive: true });
cpSync(path.join(DEPO, 'scripts'), path.join(kok, 'scripts'), { recursive: true, filter: (k) => !/\.(ttf|otf|woff2?|mp3|png)$|\.test\.mjs$/.test(k) });
cpSync(path.join(DEPO, 'src/lib'), path.join(kok, 'src/lib'), { recursive: true });
cpSync(path.join(DEPO, 'package.json'), path.join(kok, 'package.json'));
symlinkSync(path.join(DEPO, 'node_modules'), path.join(kok, 'node_modules'), 'junction');
writeFileSync(path.join(kok, 'ag.mjs'), `
const Y = JSON.parse(process.env.YANIT);
const kosul = Object.entries(Y.ozel ?? {});
globalThis.fetch = async (url) => {
  const y = kosul.find(([k]) => String(url).includes(k))?.[1] ?? Y;
  return new Response(y.govde, { status: y.durum ?? 200 });
};`);

const DOSYALAR = [...readFileSync(path.join(DEPO, 'scripts/data/hent-data.mjs'), 'utf8').matchAll(/^    fil: '([^']+)'/gm)].map((m) => m[1]);
const MAANEDER = { '2019-01': { hentet: '2020-01-01T00:00:00.000Z', dager: { '2019-01-02': { land: {}, landTotal: [1, 0, 0], hav: [0, 0, 0] } } } };
const ESKI = JSON.stringify({ hentet: '2020-01-01T00:00:00.000Z', eski: true, fra: '2019-01', maaneder: MAANEDER });

function calis(yanit) {
  for (const f of DOSYALAR) writeFileSync(path.join(kok, 'src/data', f), ESKI);
  for (const f of ['betikler', 'cikti']) rmSync(path.join(kok, f), { force: true });
  rmSync(path.join(kok, 'hatalar'), { recursive: true, force: true });
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(kok, 'ag.mjs')).href, 'scripts/data/hent-data.mjs'], {
    cwd: kok, encoding: 'utf8',
    env: { ...process.env, YANIT: JSON.stringify(yanit), VERI_BETIKLER: path.join(kok, 'betikler'), VERI_HATALAR: path.join(kok, 'hatalar'), GITHUB_OUTPUT: path.join(kok, 'cikti'), MOTOR_URL: '', MOTOR_ANAHTARI: '' },
  });
  return {
    kod: r.status, gunluk: r.stdout + r.stderr,
    alarm: existsSync(path.join(kok, 'hatalar')) ? readdirSync(path.join(kok, 'hatalar')).map((f) => f.replace('.err', '.json')) : [],
    // Uyarı arşivi deneme zamanını yazar; korunması gereken, birikmiş aylardır.
    degisen: DOSYALAR.filter((f) => {
      const yeni = readFileSync(path.join(kok, 'src/data', f), 'utf8');
      return f === 'varselarkiv.json' ? JSON.stringify(JSON.parse(yeni).maaneder) !== JSON.stringify(MAANEDER) : yeni !== ESKI;
    }),
    cikti: existsSync(path.join(kok, 'cikti')) ? readFileSync(path.join(kok, 'cikti'), 'utf8') : '',
  };
}

const YANITLAR = {
  'sunucu hatası': { durum: 500, govde: 'x' },
  'HTML bakım sayfası': { govde: '<html>vedlikehold</html>' },
  'boş nesne': { govde: '{}' },
  'boş liste': { govde: '[]' },
  'boş gövde': { govde: '' },
};
for (const [ad, yanit] of Object.entries(YANITLAR)) {
  test(`bütün kaynaklar "${ad}" dönerse her eski dosya kalır, her kaynak alarm verir`, () => {
    const r = calis(yanit);
    assert.equal(r.kod, 0, r.gunluk);
    assert.deepEqual(r.degisen, [], 'eski veri ezildi');
    assert.deepEqual(DOSYALAR.filter((f) => !r.alarm.includes(f)), [], 'alarm vermeyen kaynak');
    assert.equal(r.cikti, 'endret=0\n');
  });
}
