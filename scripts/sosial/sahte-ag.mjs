// Paylaşım testlerinin sahte ağı ve saati (node --import ile yüklenir). SAHTE_AG dosyasından kurallar okunur:
// { kurallar: [{ yol, hata?: 'zaman-asimi' | 'baglanti' | 'html', durum?, govde?, kez?, cik? }] }. Her istek IZ dosyasına
// yazılır; gerçek ağa istek çıkmaz, beklemeler anında biter. cik: istek Meta'ya ulaştıktan sonra süreç ölür.
import { appendFileSync, readFileSync } from 'node:fs';

const AN = Date.parse('2026-12-30T11:00:00Z'); // Oslo 12:00: gece kuralı devrede değil
const Gercek = Date;
globalThis.Date = class extends Gercek {
  constructor(...a) { if (a.length) super(...a); else super(AN); }
  static now() { return AN; }
};
const bekleme = globalThis.setTimeout;
globalThis.setTimeout = (f, _ms, ...a) => bekleme(f, 0, ...a);

const { kurallar } = JSON.parse(readFileSync(process.env.SAHTE_AG, 'utf8'));
const yanit = (govde, status = 200) => new Response(typeof govde === 'string' ? govde : JSON.stringify(govde), { status });
let no = 0;
globalThis.fetch = async (url, secenek = {}) => {
  const alanlar = secenek.body instanceof URLSearchParams ? Object.fromEntries(secenek.body) : typeof secenek.body === 'string' ? JSON.parse(secenek.body) : {};
  const yol = new URL(url).pathname.replace('/v25.0/', '');
  if (secenek.method === 'HEAD') return new Response(null, { status: 200 });
  const { access_token: _, ...acik } = alanlar;
  const im = `${secenek.method ?? 'GET'} ${yol} ${JSON.stringify(acik)}`;
  const k = kurallar.find((x) => im.includes(x.yol) && (x.kez ?? Infinity) > 0);
  if (k) k.kez = (k.kez ?? Infinity) - 1;
  if (k?.hata === 'baglanti') throw Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('connect'), { code: 'UND_ERR_CONNECT_TIMEOUT' }) });
  appendFileSync(process.env.IZ, `${im}\n`);
  if (k?.cik) process.exit(9);
  if (k?.hata === 'zaman-asimi') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  if (k?.hata === 'html') return yanit('<html>502</html>', 502);
  if (k) return yanit(k.govde, k.durum);
  if (new URL(url).searchParams.get('fields') === 'status_code') return yanit({ status_code: 'FINISHED' });
  if (new URL(url).searchParams.get('fields') === 'access_token') return yanit({ access_token: 'SAYFA-GIZLI' });
  return yanit({ id: `id-${++no}` });
};
