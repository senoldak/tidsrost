// Boş liste, okunamayan akış ve bozuk durum dosyası sessizce geçilmez.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { lagKilde } from './kilder/pressemelding.mjs';
import { eukommisjonen, helsedirektoratet } from './kilder/etater.mjs';
import { lesJsonFil } from './lib.mjs';

const ekte = globalThis.fetch;
after(() => { globalThis.fetch = ekte; });
const svar = (t, status = 200) => new Response(t, { status });

test('ham liste boşsa kaynak hata verir; tomOk kaynağında boş liste olağandır', async () => {
  await assert.rejects(lagKilde({ navn: 'x', liste: async () => [] }).hent({}), /liste boş/);
  assert.deepEqual(await lagKilde({ navn: 'x', tomOk: true, liste: async () => [] }).hent({}), []);
  const gammel = { guid: '1', link: 'https://x.no/1', title: 't', pubDate: '2020-01-01' };
  assert.deepEqual(await lagKilde({ navn: 'x', liste: async () => [gammel] }).hent({}), []);
});

test('AB Komisyonu: metin alınamazsa haber hata verir (yeniden denenir), kısa özetle elenmez', async () => {
  const link = 'https://ec.europa.eu/commission/presscorner/detail/en/ip_26_1';
  globalThis.fetch = async (u) => {
    const url = String(u);
    if (url.includes('/api/rss')) return svar(`<rss><item><guid>${link}</guid><title>T</title><link>${link}</link><description>D</description><pubDate>${new Date(Date.now() - 36e5).toUTCString()}</pubDate></item></rss>`);
    if (url.includes('/api/documents')) return svar('nede', 500);
    return svar(`<meta property="og:url" content="${link}">`);
  };
  const [sak] = await eukommisjonen.hent({});
  await assert.rejects(sak.lag(), /presscorner metni alınamadı/);
});

test('lesJsonFil: dosya yoksa yedek, bozuksa hata', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'les-json-'));
  try {
    assert.equal(await lesJsonFil(path.join(dir, 'yok.json'), null), null);
    await writeFile(path.join(dir, 'bozuk.json'), '{"a":');
    await assert.rejects(lesJsonFil(path.join(dir, 'bozuk.json'), {}), SyntaxError);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Helsedirektoratet: søketjenestens liste gir adresse og dato; tom liste er feil', async () => {
  const naa = new Date();
  const dato = `${naa.getDate()}. ${new Intl.DateTimeFormat('nb-NO', { month: 'long' }).format(naa)} ${naa.getFullYear()}`;
  let list = [{ link: '/nyheter/ny-sak', title: 'Ny sak', preface: 'Ingress', date: dato }, { link: '/nyheter/uten-dato', title: 'x', date: '' }];
  globalThis.fetch = async (u) => (String(u).includes('getSearchResultsListSearch') ? svar(JSON.stringify({ list })) : svar('<html></html>'));
  const saker = await helsedirektoratet.hent({});
  assert.equal(saker.length, 1);
  assert.match(JSON.stringify(saker[0]), /https:\/\/www\.helsedirektoratet\.no\/nyheter\/ny-sak/);
  list = [];
  await assert.rejects(helsedirektoratet.hent({}), /liste boş/);
});
