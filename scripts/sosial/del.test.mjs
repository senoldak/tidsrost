// Paylaşım betiği baştan sona, sahte ağla: aynı gönderi iki kez çıkmamalı. Betik geçici klasörde çalışır.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { turSorunu } from './bildir.mjs';

const BETIK = fileURLToPath(new URL('./del.mjs', import.meta.url));
const AG = new URL('./sahte-ag.mjs', import.meta.url).href;
const kok = mkdtempSync(path.join(os.tmpdir(), 'del-'));
after(() => rmSync(kok, { recursive: true, force: true }));

const YAYIN = { ig_post: 'ig/media_publish', ig_story: 'ig/media_publish', fb_post: '"published":"true"', fb_story: 'side/photo_stories' };
let sayac = 0;
function ortam({ tittel = 'Regjeringen legger fram ny plan', idler = ['en-sak'] } = {}) {
  const d = path.join(kok, String(++sayac));
  mkdirSync(path.join(d, 'scripts/sosial'), { recursive: true });
  for (const id of idler) {
    mkdirSync(path.join(d, 'src/content/haberler', id), { recursive: true });
    writeFileSync(path.join(d, 'src/content/haberler', id, 'index.md'), `---\ntitle: "${tittel}"\ndescription: "Kort"\ncategory: innenriks\ndate: 2026-12-30T08:00:00+01:00\n---\n\n${'Dette er en vanlig setning i en lang nok sak. '.repeat(120)}\n`);
  }
  const durum = path.join(d, 'scripts/sosial/delt.json');
  writeFileSync(durum, '{}\n');
  const iz = path.join(d, 'iz.txt');
  const calis = (kurallar = [], ...arg) => {
    writeFileSync(path.join(d, 'ag.json'), JSON.stringify({ kurallar }));
    writeFileSync(iz, '');
    writeFileSync(path.join(d, 'cikti.txt'), '');
    const r = spawnSync(process.execPath, ['--import', AG, BETIK, ...arg], { cwd: d, encoding: 'utf8', env: { ...process.env, SAHTE_AG: path.join(d, 'ag.json'), IZ: iz, META_TOKEN: 'COK-GIZLI', MOTOR_URL: 'https://saat.example.com', MOTOR_ANAHTARI: 'MOTOR-GIZLI', GITHUB_OUTPUT: path.join(d, 'cikti.txt'), META_PAGE_ID: 'side', INSTAGRAM_USER_ID: 'ig', SOSIAL_GUNLUK_TAVAN: '', SOSIAL_IG_POST_TAVAN: '' } });
    const istekler = existsSync(iz) ? readFileSync(iz, 'utf8').split('\n').filter(Boolean) : [];
    const say = (parca) => istekler.filter((x) => x.includes(parca)).length;
    return { bildirim: istekler.filter((x) => x.includes('/motor/tidsrost/bildirim')), adim: readFileSync(path.join(d, 'cikti.txt'), 'utf8'), kod: r.status, cikti: r.stdout + r.stderr, say, yayin: { ig: say(YAYIN.ig_post), fb: say(YAYIN.fb_post), fbStory: say(YAYIN.fb_story) }, delt: JSON.parse(readFileSync(durum, 'utf8')) };
  };
  return { calis };
}
const topla = (...r) => Object.fromEntries(['ig', 'fb', 'fbStory'].map((k) => [k, r.reduce((t, x) => t + x.yayin[k], 0)]));
const BIRER = { ig: 2, fb: 1, fbStory: 1 }; // ig: post + story

test('olağan tur: dört kanala birer kez gider, ikinci tur hiçbir şey göndermez', () => {
  const o = ortam();
  const a = o.calis();
  assert.equal(a.kod, 0, a.cikti);
  assert.deepEqual(a.yayin, BIRER);
  assert.deepEqual(o.calis().yayin, { ig: 0, fb: 0, fbStory: 0 });
});

for (const [kanal, yol] of Object.entries(YAYIN)) for (const hata of ['zaman-asimi', 'html']) {
  test(`${kanal}: yayın isteğinin yanıtı kaybolursa (${hata}) gönderi bir daha gitmez, iş kırmızı biter`, () => {
    const o = ortam();
    // ig_story aynı uçtan ikinci sırada yayımlanır: ilk isteği geçir.
    const kurallar = kanal === 'ig_story' ? [{ yol, kez: 1, govde: { id: 'ilk' } }, { yol, hata }] : [{ yol, hata, kez: 1 }];
    const a = o.calis(kurallar);
    const b = o.calis();
    assert.deepEqual(topla(a, b), BIRER, a.cikti);
    assert.equal(a.kod, 1);
    assert.match(a.cikti, /belirsiz/);
    assert.equal(a.bildirim.length, 1, 'Redaksjon bir kez haber almalı');
    assert.ok(a.bildirim[0].includes(`en-sak (${kanal})`));
    assert.equal(a.adim, 'bitti=1\nhatalar=\n');
    assert.equal(b.bildirim.length, 0);
    assert.equal(b.kod, 0, b.cikti);
  });
}

test('konumlu haberde yanıt kaybolursa konumsuz ikinci deneme yapılmaz', () => {
  const o = ortam({ tittel: 'Brann i Oslo sentrum' });
  const a = o.calis([{ yol: YAYIN.fb_post, hata: 'zaman-asimi', kez: 1 }]);
  assert.equal(a.say('"place"'), 1, 'haberde konum olmalı');
  assert.equal(topla(a, o.calis()).fb, 1);
});

test('süreç kanallar arasında ölürse giden kanal sonraki turda yeniden gitmez', () => {
  const o = ortam();
  // fb_story yayınında ölür: önceki üç kanal gitmişti.
  const a = o.calis([{ yol: YAYIN.fb_story, cik: true }]);
  assert.equal(a.kod, 9);
  const b = o.calis();
  assert.deepEqual({ ig: a.yayin.ig + b.yayin.ig, fb: a.yayin.fb + b.yayin.fb }, { ig: 2, fb: 1 });
});

test('bağlantı hiç kurulamadıysa istek yinelenir ve gönderi bir kez gider', () => {
  const a = ortam().calis([{ yol: YAYIN.fb_post, hata: 'baglanti', kez: 2 }]);
  assert.equal(a.kod, 0, a.cikti);
  assert.equal(a.yayin.fb, 1);
});

test('Meta açıkça reddederse sonraki turda yalnız o kanal yeniden denenir', () => {
  const o = ortam();
  const a = o.calis([{ yol: YAYIN.fb_post, durum: 400, govde: { error: { message: 'Invalid parameter', code: 100 } } }]);
  assert.equal(a.kod, 1);
  assert.match(a.adim, /hatalar=en-sak fb_post: .*Invalid parameter/);
  assert.equal(a.bildirim.length, 0);
  assert.deepEqual(o.calis().yayin, { ig: 0, fb: 1, fbStory: 0 });
});

test('hata mesajındaki token günlüğe ve durum dosyasına yazılmaz', () => {
  const a = ortam().calis([{ yol: YAYIN.fb_post, durum: 400, govde: { error: { message: 'bad token COK-GIZLI SAYFA-GIZLI' } } }]);
  assert.match(a.cikti, /\[TOKEN\]/);
  assert.doesNotMatch(a.cikti + JSON.stringify(a.delt), /COK-GIZLI|SAYFA-GIZLI/);
});

test('--test: belirsiz kanal kendiliğinden gitmez; haber adıyla istenirse sahibi yeniden gönderebilir', () => {
  const o = ortam();
  o.calis([{ yol: YAYIN.fb_post, hata: 'zaman-asimi', kez: 1 }]);
  assert.equal(o.calis([], '--test', '--kanallar', 'fb_post').yayin.fb, 0);
  assert.equal(o.calis([], '--test', 'en-sak', '--kanallar', 'fb_post').yayin.fb, 1);
  assert.equal(o.calis([], '--test', 'en-sak', '--kanallar', 'fb_post').yayin.fb, 0);
});

test('Redaksjon bildirimi düşerse paylaşım sürer', () => {
  const a = ortam().calis([{ yol: '/motor/', hata: 'baglanti' }, { yol: YAYIN.fb_post, hata: 'zaman-asimi', kez: 1 }]);
  assert.equal(a.yayin.fbStory, 1);
  assert.match(a.adim, /bitti=1/);
});

test('turSorunu: kayıt, kanal hatası, yarıda kesilme ve başlayamama alarm verir; belirsiz ve sorunsuz tur vermez', () => {
  assert.match(turSorunu({ paylas: 'success', kayit: 'failure' }), /yeniden gidebilir/);
  assert.equal(turSorunu({ paylas: 'failure', kayit: 'success', hatalar: 'x fb_post: ret', bitti: '1' }), 'x fb_post: ret');
  assert.match(turSorunu({ paylas: 'failure', kayit: 'success' }), /yarıda/);
  assert.match(turSorunu({ paylas: 'skipped', kayit: 'success' }), /başlayamadı/);
  assert.equal(turSorunu({ paylas: 'failure', kayit: 'success', bitti: '1' }), null);
  assert.equal(turSorunu({ paylas: 'success', kayit: 'success', bitti: '1' }), null);
});
