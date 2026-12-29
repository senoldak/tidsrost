// Karma birim: dağılımın eksenleri ve mini tablonun ölçüleri kendi birimiyle yazılır (zincirin karmaBirim grafikleri).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tegnGraf } from '../index.mjs';
import { validerGraf } from '../sema.mjs';

const K = { tittel: 'T', kilde: { navn: 'K' }, enhet: '', desimaler: 0 };
const SPRED = { ...K, form: 'spredning', serier: [{ navn: 'T', punkter: [{ x: 111.28, y: 1.25, navn: 'Fransa' }, { x: 49.62, y: 0.48, navn: 'Almanya' }, { x: 13.76, y: 0.21, navn: 'İsveç' }] }],
  valg: { akser: [{ navn: 'Net borç', desimaler: 0, prosent: true }, { navn: 'Faiz artışı', desimaler: 2, prosent: false, suffiks: 'puan' }], fremhev: ['Fransa', 'Almanya'] } };
const TABLO = { ...K, form: 'minitabell', serier: [
  { navn: 'İş sayısı', desimaler: 0, prosent: false, suffiks: 'milyon iş', punkter: [{ x: 'Yaratılan', y: 217 }, { x: 'Kalkan', y: 128 }] },
  { navn: 'Oran', desimaler: 0, prosent: true, utenTegn: true, punkter: [{ x: 'Yaratılan', y: 15 }, { x: 'Kalkan', y: 9 }] }] };
const SATIR = { ...K, form: 'minitabell', serier: [{ navn: 'Süre', punkter: [{ x: 'Yasak', y: 1, desimaler: 0, prosent: false, suffiks: 'yıl' }, { x: 'Isınma', y: 1.4, desimaler: 1, prosent: false, suffiks: '°C' }] }] };
const duz = (s) => s.replace(/\u00a0/g, ' ');

test('spredning: eksen adları, vurgu ve adlar çizilir; ipucu ve tablo birimli', () => {
  const t = tegnGraf(SPRED);
  assert.match(t.svg, />Net borç \(%\)</);
  assert.match(t.svg, />Faiz artışı \(puan\)</);
  assert.equal((t.svg.match(/g-f-su g-prikk/g) ?? []).length, 1);
  assert.match(t.svg, />Fransa</);
  assert.ok(!/>İsveç</.test(t.svg));
  assert.match(duz(t.punkter[0].tekst), /Fransa\nNet borç: (%111|111 %)\nFaiz artışı: 1,25 puan/);
  assert.equal(t.tabell.rader[1][0], 'Almanya');
});
test('spredning: üst üste binen ad yazılmaz, nokta kalır', () => {
  const d = structuredClone(SPRED);
  d.serier[0].punkter = Array.from({ length: 12 }, (_, i) => ({ x: 50 + (i % 4) * 3, y: 1 + Math.floor(i / 4) * 0.03, navn: `Uzun ülke adı ${i}` }));
  d.serier[0].punkter.push({ x: 0, y: 0, navn: 'a' }, { x: 100, y: 2, navn: 'b' });
  d.valg.fremhev = d.serier[0].punkter.slice(0, 5).map((p) => p.navn);
  const t = tegnGraf(d);
  assert.equal((t.svg.match(/<circle/g) ?? []).length, 14);
  assert.ok((t.svg.match(/>Uzun ülke adı/g) ?? []).length < 5);
});
test('minitabell: birim başlık altında, düzey sütununda + yok', () => {
  const t = tegnGraf(TABLO);
  assert.match(t.svg, />milyon iş</);
  assert.match(t.svg, />217</);
  assert.deepEqual(t.tabell.rader[0].map(duz), ['Yaratılan', '217 milyon iş', '15 %']);
});
test('minitabell tek sütun: her satır kendi birimi ve ondalığıyla', () => {
  assert.deepEqual(tegnGraf(SATIR).tabell.rader.map((r) => duz(r[1])), ['1 yıl', '1,4 °C']);
});
test('şema: eksik eksen reddedilir', () => assert.match(validerGraf({ ...SPRED, valg: { akser: [{ navn: 'a' }] } }).join(), /akser/));
