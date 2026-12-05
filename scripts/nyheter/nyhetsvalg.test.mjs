import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uavhengigeKilder, likhet } from './uavhengighet.mjs';
import { vurder, velg, puanTemizle, PUAN_VERSJON, PUAN_GECERLI_MS, BANTLAR, PUAN_YONERGESI, PUAN_SORUSU } from './viktighet.mjs';

const ntb = 'Regjeringen foreslår å øke barnetrygden med 500 kroner i måneden fra neste år, opplyser finansministeren til pressen.';

test('samme byråtekst på to nettsteder teller som én kilde', () => {
  const saker = [
    { medie: 'Avis A', tittel: 'Barnetrygden økes', ingress: ntb },
    { medie: 'Avis B', tittel: 'Økt barnetrygd neste år', ingress: ntb + ' Mer om saken kommer.' },
  ];
  assert.ok(likhet(saker[0].ingress, saker[1].ingress) >= 0.5);
  assert.equal(uavhengigeKilder(saker), 1);
});

test('NTB-signatur i begge tekster teller som én kilde', () => {
  const saker = [
    { medie: 'Avis A', tittel: 'Brann i Bergen', ingress: 'Et lager brant natt til tirsdag. (NTB)' },
    { medie: 'Avis C', tittel: 'Lagerbrann', ingress: 'Brannvesenet rykket ut til et stort lager i sentrum. ©NTB' },
  ];
  assert.equal(uavhengigeKilder(saker), 1);
});

test('to selvstendig skrevne saker teller som to kilder', () => {
  const saker = [
    { medie: 'Avis D', tittel: 'Barnetrygden økes', ingress: ntb },
    { medie: 'Avis B', tittel: 'Familier får mer', ingress: 'Statsbudsjettet gir småbarnsforeldre et løft, og økningen kommer etter press fra Senterpartiet.' },
  ];
  assert.equal(uavhengigeKilder(saker), 2);
});

test('NTB-ord inne i en ellers egen sak slår ikke sammen med en uten signatur', () => {
  const saker = [
    { medie: 'Avis D', tittel: 'A', ingress: 'Han sa til NTB at han ikke stiller til gjenvalg som leder av partiet.' },
    { medie: 'Avis A', tittel: 'B', ingress: 'Partilederen trekker seg etter et turbulent landsmøte i Trondheim.' },
  ];
  assert.equal(uavhengigeKilder(saker), 2);
});

const k = (id, tittel = id) => ({ id, tittel });

test('velg: lav verdi forkastes, høy verdi først, dataskilder slipper vurdering', async () => {
  const kandidater = { norfund: [k('n1'), k('n2')], stortinget: [k('s1')], met: [k('m1')] };
  const poeng = await vurder(kandidater, {
    env: {},
    kall: async ({ prompt }) => {
      assert.ok(!prompt.includes('m1'));
      return { poeng: [{ nr: 0, poeng: 65 }, { nr: 1, poeng: 70 }, { nr: 2, poeng: 95 }] };
    },
  });
  const { valgt, forkastet } = velg(kandidater, poeng, 12);
  assert.deepEqual(valgt.map((x) => x.id), ['s1', 'm1', 'n2']);
  assert.deepEqual(forkastet.map((x) => x.id), ['n1']);
});

test('velg uten poeng (puanlama çöktü): yalnız veri kaynakları seçilir, diğerleri havuzda kalır, hiçbiri forkastet değil', () => {
  const kandidater = { a: [k('a1'), k('a2')], b: [k('b1')], met: [k('m1')] };
  const { valgt, forkastet } = velg(kandidater, null, 5);
  assert.deepEqual(valgt.map((x) => x.id), ['m1']);
  assert.equal(forkastet.length, 0);
});

test('velg: puanı dönmeyen aday seçilmez ve forkastet sayılmaz', () => {
  const kandidater = { a: [k('a1'), k('a2')] };
  const poeng = new Map([[kandidater.a[0], 80]]);
  const { valgt, forkastet } = velg(kandidater, poeng, 5);
  assert.deepEqual(valgt.map((x) => x.id), ['a1']);
  assert.equal(forkastet.length, 0);
});

test('vurder: tomt svar gir null', async () => {
  assert.equal(await vurder({ ssb: [k('x')] }, { kall: async () => null, env: {} }), null);
});

test('medier-tittel vises uten parentes', async () => {
  await vurder({ medier: [k('x', 'Stor sak (2 medier)')] }, {
    env: {},
    kall: async ({ prompt }) => {
      assert.ok(prompt.includes('Stor sak') && !prompt.includes('medier)'));
      return { poeng: [] };
    },
  });
});

test('puanbuffer: kjent sak spørres ikke på nytt, ny sak får puan og lagres', async () => {
  const hukommelse = {};
  const na = Date.parse('2026-10-18T10:00:00Z');
  const sporsmal = [];
  const kall = async ({ prompt }) => {
    sporsmal.push(prompt);
    return { poeng: [{ nr: 0, poeng: 88 }, { nr: 1, poeng: 40 }] };
  };
  const a = await vurder({ ssb: [k('a'), k('b')] }, { kall, hukommelse, na, env: {} });
  assert.deepEqual([...a.values()], [88, 40]);
  assert.equal(hukommelse.a.v, PUAN_VERSJON);
  // Neste tur: a og b kjent, bare ny sak c spørres (nummerert fra 0).
  const c = await vurder({ ssb: [k('a'), k('b'), k('c')] }, { kall: async ({ prompt }) => { sporsmal.push(prompt); return { poeng: [{ nr: 0, poeng: 75 }] }; }, hukommelse, na: na + 864e5, env: {} });
  assert.equal(sporsmal.length, 2);
  assert.ok(!sporsmal[1].includes('1. [ssb]') && sporsmal[1].includes('0. [ssb] c'));
  assert.deepEqual([...c.values()], [88, 40, 75]);
  // Alt kjent: ingen KI-kall.
  const d = await vurder({ ssb: [k('a'), k('c')] }, { kall: async () => assert.fail('skal ikke kalles'), hukommelse, na: na + 2 * 864e5, env: {} });
  assert.deepEqual([...d.values()], [88, 75]);
});

test('puanbuffer: utløper etter tre dager og ugyldiggjøres av ny versjon', async () => {
  const na = Date.parse('2026-10-18T10:00:00Z');
  const hukommelse = {
    gammel: { p: 90, v: PUAN_VERSJON, t: new Date(na - PUAN_GECERLI_MS - 1).toISOString() },
    annen: { p: 90, v: 'annen-versjon', t: new Date(na).toISOString() },
    fersk: { p: 90, v: PUAN_VERSJON, t: new Date(na - 1000).toISOString() },
  };
  let spurt = '';
  const p = await vurder({ ssb: [k('gammel'), k('annen'), k('fersk')] }, {
    kall: async ({ prompt }) => { spurt = prompt; return { poeng: [{ nr: 0, poeng: 50 }, { nr: 1, poeng: 60 }] }; },
    hukommelse,
    na,
    env: {},
  });
  assert.ok(spurt.includes('0. [ssb] gammel') && spurt.includes('1. [ssb] annen') && !spurt.includes('fersk'));
  assert.deepEqual([...p.values()].sort((x, y) => x - y), [50, 60, 90]);
  puanTemizle(hukommelse, na + 4 * 864e5);
  assert.deepEqual(Object.keys(hukommelse), []);
});

test('puanbuffer: svikt i KI-kallet gir null og skriver ingenting', async () => {
  const hukommelse = {};
  assert.equal(await vurder({ ssb: [k('x')] }, { kall: async () => null, hukommelse, env: {} }), null);
  assert.deepEqual(hukommelse, {});
});

// --- Decisions API (karar) birincil yol, Flash-Lite yedek. Ağa çıkılmaz: karar ve kall sahtedir.
const ACIK = { GEMINI_API_KEY: 'K' };
const flashYok = async () => assert.fail('Flash çağrılmamalı');
const NA = Date.parse('2026-12-05T10:00:00Z');

test('vurder karar: açık → Flash çağrılmaz, puanlar dolu, kayıt k=karar', async () => {
  const hukommelse = {};
  let girdi;
  const karar = async (a) => ((girdi = a), [88, 0]);
  const p = await vurder({ ssb: [k('a', 'Stor sak (2 medier)'), k('b')] }, { kall: flashYok, karar, env: ACIK, hukommelse, na: NA });
  assert.deepEqual([...p.values()], [88, 1]); // tidsrost ölçeği 1'den başlar
  assert.deepEqual(hukommelse.a, { p: 88, v: PUAN_VERSJON, t: new Date(NA).toISOString(), k: 'karar' });
  assert.equal(hukommelse.b.p, 1);
  assert.equal(girdi.amac, 'viktighet/puan');
  assert.equal(girdi.bantlar, BANTLAR);
  assert.equal(girdi.yonerge, PUAN_YONERGESI);
  assert.deepEqual(girdi.metinler, ['Stor sak', 'b']); // rentTittel
  assert.equal(girdi.soru('Stor sak'), PUAN_SORUSU('Stor sak'));
});

test('vurder karar: başarısız parça yalnız o adaylarla Flash yoluna (numaralar sıfırdan)', async () => {
  const hukommelse = {};
  let flashPrompt;
  const p = await vurder({ ssb: [k('a'), k('b')] }, {
    karar: async () => [75, undefined],
    kall: async ({ prompt }) => ((flashPrompt = prompt), { poeng: [{ nr: 0, poeng: 33 }] }),
    env: ACIK, hukommelse, na: NA,
  });
  assert.deepEqual([...p.values()], [75, 33]);
  assert.ok(flashPrompt.includes('0. [ssb] b') && !flashPrompt.includes('[ssb] a'));
  assert.equal(hukommelse.a.k, 'karar');
  assert.equal(hukommelse.b.k, 'flash');
});

test('vurder karar: null cevap Map te yok ve kaydedilmez', async () => {
  const hukommelse = {};
  const kandidater = { ssb: [k('a'), k('b')] };
  const p = await vurder(kandidater, { karar: async () => [75, null], kall: flashYok, env: ACIK, hukommelse, na: NA });
  assert.equal(p.size, 1);
  assert.equal(p.get(kandidater.ssb[0]), 75);
  assert.deepEqual(Object.keys(hukommelse), ['a']);
});

test('vurder karar: anahtar yok ya da GEMINI_KARAR=0 → bugünkü Flash yolu', async () => {
  for (const env of [{}, { GEMINI_API_KEY: 'K', GEMINI_KARAR: '0' }]) {
    const hukommelse = {};
    const p = await vurder({ ssb: [k('a')] }, {
      karar: async () => assert.fail('karar çağrılmamalı'),
      kall: async () => ({ poeng: [{ nr: 0, poeng: 61 }] }),
      env, hukommelse, na: NA,
    });
    assert.deepEqual([...p.values()], [61]);
    assert.equal(hukommelse.a.k, 'flash');
  }
});

test('vurder karar: eski sürüm kaydı (v farklı) geçersiz, sürüm girdisinde karar1 var', async () => {
  const hukommelse = { a: { p: 90, v: 'eski', t: new Date(NA).toISOString() } };
  let metinler;
  await vurder({ ssb: [k('a')] }, { karar: async (a) => ((metinler = a.metinler), [50]), kall: flashYok, env: ACIK, hukommelse, na: NA });
  assert.deepEqual(metinler, ['a']);
  assert.equal(hukommelse.a.v, PUAN_VERSJON);
});

test('BANTLAR ve PUAN_YONERGESI brifteki değerlerde', () => {
  assert.deepEqual(BANTLAR.map((b) => b.temsil), [15, 40, 60, 80, 95]);
  assert.ok(PUAN_YONERGESI.includes('Vurder bare nyhetsverdien, ikke kilden'));
  assert.ok(!PUAN_YONERGESI.includes('1 til 100') && !PUAN_YONERGESI.includes('Svar med ett poeng'));
});

test('velg: bir turda en çok 3 farevarsel (met+nve) seçilir, kalanı havuzda kalır; öteki haberler etkilenmez', () => {
  const v = (n) => Array.from({ length: n }, (_, i) => ({ id: `v${i}` }));
  const kandidater = { met: v(6), nve: [{ id: 'n0' }, { id: 'n1' }], norgesbank: [{ id: 'nb' }], diger: [{ id: 'x' }] };
  const poeng = new Map([[kandidater.diger[0], 90]]);
  const { valgt } = velg(kandidater, poeng, 20);
  const varsel = valgt.filter((k) => /^(v|n[01])/.test(k.id));
  assert.equal(varsel.length, 3);
  assert.ok(valgt.includes(kandidater.diger[0]) && valgt.includes(kandidater.norgesbank[0]));
});

test('velg: varselTavan seçeneği ve tavan altında kayıp yok', () => {
  const kandidater = { met: [{ id: 'a' }, { id: 'b' }] };
  assert.equal(velg(kandidater, null, 10).valgt.length, 2);
  assert.equal(velg(kandidater, null, 10, { varselTavan: 1 }).valgt.length, 1);
});
