// veri-calistir.sh: başarı, hata ve yarıda kesilme veri alarmına doğru yansır.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BETIK = fileURLToPath(new URL('./veri-calistir.sh', import.meta.url)).replace(/\\/g, '/');
const kok = mkdtempSync(path.join(os.tmpdir(), 'veri-calistir-'));
after(() => rmSync(kok, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
const env = { ...process.env, VERI_BETIKLER: path.join(kok, 'betikler.txt'), VERI_HATALAR: path.join(kok, 'hatalar') };
const hata = (ad) => path.join(kok, 'hatalar', `${ad}.err`);
const calistir = (ad, kod) => spawnSync('bash', [BETIK, ad, process.execPath, '-e', kod], { env, encoding: 'utf8' });

test('başarıda hata kaydı kalmaz, hatada stderr yazılır, çıkış kodu korunur', () => {
  assert.equal(calistir('iyi', '').status, 0);
  assert.equal(existsSync(hata('iyi')), false);
  assert.equal(calistir('kotu', 'console.error("Error: olmadı"); process.exit(3)').status, 3);
  assert.match(readFileSync(hata('kotu'), 'utf8'), /olmadı/);
  assert.deepEqual(readFileSync(env.VERI_BETIKLER, 'utf8').trim().split('\n'), ['iyi', 'kotu']);
});

test('süresi dolup öldürülen adım başarılı sayılmaz', async () => {
  const p = spawn('bash', [BETIK, 'uzun', process.execPath, '-e', 'setTimeout(() => {}, 3000)'], { env, stdio: 'ignore' });
  for (let i = 0; i < 100 && !existsSync(hata('uzun')); i++) await new Promise((r) => setTimeout(r, 50));
  p.kill('SIGKILL');
  await new Promise((r) => p.on('exit', r));
  assert.match(readFileSync(hata('uzun'), 'utf8'), /yarıda kesildi/);
});
