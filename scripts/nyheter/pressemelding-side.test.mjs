import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { lagKilde } from './kilder/pressemelding.mjs';

const ekteFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = ekteFetch;
});

const LENKE = 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:22026A02323';
const KORT = 'Agreement between the European Union and the Kingdom of Norway on participation in GOVSATCOM signed today.';

function oppsett(ekstra) {
  const kall = [];
  globalThis.fetch = async (url) => {
    kall.push(String(url));
    return new Response(`<html><body><p>${KORT}</p></body></html>`, { headers: { 'content-type': 'text/html' } });
  };
  const kilde = lagKilde({
    navn: 'prove',
    avsender: 'EU (EUR-Lex)',
    kortnavn: 'EUR-Lex',
    sjanger: 'rettsakten (på engelsk; skriv saken på norsk bokmål)',
    kategorihint: 'utenriks',
    underlinje: 'Rettsakt',
    liste: async () => [{ guid: '22026A02323', title: 'Agreement EU–Norway GOVSATCOM', link: LENKE, description: 'Agreement', pubDate: new Date().toUTCString() }],
    les: () => ({ ingress: '', body: KORT }),
    ...ekstra,
  });
  return { kall, kilde };
}

test('side(): sidetekst fra kroken, lenken hentes aldri', async () => {
  let sideKall = 0;
  const { kall, kilde } = oppsett({
    side: async (item) => {
      sideKall++;
      assert.equal(item.link, LENKE);
      return { ingress: '', body: KORT };
    },
  });
  const [sak] = await kilde.hent();
  const r = await sak.lag();
  assert.ok(r.hopp, `ventet hopp, fikk ${JSON.stringify(r)}`);
  assert.equal(sideKall, 1);
  assert.ok(!kall.includes(LENKE), 'lenken skal ikke hentes');
});

test('uten side(): lenken hentes som før', async () => {
  const { kall, kilde } = oppsett({});
  const [sak] = await kilde.hent();
  const r = await sak.lag();
  assert.ok(r.hopp);
  assert.deepEqual(kall, [LENKE]);
});
