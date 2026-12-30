// Resmî haber kaynakları bozuk ya da biçimi değişmiş yanıtta "haber yok" demez, hata verir; yoksa kaynak sessizce kurur.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';

const asil = globalThis.fetch;
after(() => { globalThis.fetch = asil; });

const YANITLAR = { 'HTML sayfası': '<html>vedlikehold</html>', 'boş nesne': '{}', 'boş gövde': '' };
for (const ad of ['nve', 'norgesbank', 'stortinget', 'regjeringen']) {
  for (const [durum, govde] of Object.entries(YANITLAR)) {
    test(`${ad}: ${durum} → hata`, async () => {
      globalThis.fetch = async () => new Response(govde);
      const { default: kilde } = await import(`./kilder/${ad}.mjs`);
      await assert.rejects(kilde.hent());
    });
  }
}

test('stortinget ve nve: geçerli ama boş liste hata değildir', async () => {
  globalThis.fetch = async (url) => new Response(String(url).includes('stortinget') ? '{"saker_liste":[]}' : '[]');
  for (const ad of ['stortinget', 'nve']) assert.deepEqual(await (await import(`./kilder/${ad}.mjs`)).default.hent(), []);
});

test('nve: tek uyarı türü düşerse ötekiler yine okunur', async () => {
  globalThis.fetch = async (url) => (String(url).includes('flood') ? new Response('x', { status: 500 }) : new Response('[]'));
  assert.deepEqual(await (await import('./kilder/nve.mjs')).default.hent(), []);
});
