import test from 'node:test';
import assert from 'node:assert/strict';
import { kiNotat, erEierSak, erKjedeSak, erSerieKjede, signaturLinje, imzaForfatter, SERIE_NOTAT, BOT_NOTAT, EIER_NOTAT, EIER_RADER, METODE_RAD, ANSVAR_RAD, KJEDE_NOTAT, LENKE_TEKST } from './kinote.mjs';

const url = 'https://tidsrost.com/artikkel/en-sak/';

test('bot haberi: bot notu, mailto konusu ve gövdesi', () => {
  const n = kiNotat({ author: 'tidsrøst', sjanger: 'nyhet', tittel: 'En sak å lese', url });
  assert.equal(n.tekst, 'Saken er skrevet automatisk med KI.');
  assert.equal(n.tekst, BOT_NOTAT);
  assert.equal(n.lenkeTekst, 'Meld fra om feil →');
  assert.equal(n.lenkeTekst, LENKE_TEKST);
  assert.equal(n.href, `mailto:redaksjon@tidsrost.com?subject=${encodeURIComponent('Feil i saken: En sak å lese')}&body=${encodeURIComponent(url)}`);
  assert.equal(n.eier, false);
});

test('Forklart ve Şenol Dak yazısı: sahip notu ve "Slik er saken laget" satırları', () => {
  const n = kiNotat({ author: 'Şenol Dak', sjanger: 'forklart', tittel: 't', url });
  assert.equal(n.tekst, EIER_NOTAT);
  assert.deepEqual(n.rader.map((r) => r.etikett), ['Forfatter', 'Språk og KI', 'Tall og kilder', 'Ansvar']);
  assert.match(n.rader[1].tekst, /skrevet på tyrkisk og oversatt til norsk/);
  assert.match(n.rader[1].tekst, /lest og godkjent den norske teksten/);
  assert.match(n.rader[1].tekst, /ikke brukt til innhold, vinkling eller tall/);
  assert.equal(kiNotat({ author: 'tidsrøst', sjanger: 'forklart', tittel: 't', url }).eier, true);
  assert.equal(erEierSak({ author: 'Şenol Dak', sjanger: 'nyhet' }), true);
  assert.equal(kiNotat({ tittel: 't', url }).rader, undefined);
});

test('canlı tablo (bot=true) sahip yazarı olsa bile bot notu alır; notlar "Ansvarlig" içermez', () => {
  assert.equal(kiNotat({ bot: true, author: 'Şenol Dak', tittel: 't', url }).tekst, BOT_NOTAT);
  for (const t of [BOT_NOTAT, EIER_NOTAT, LENKE_TEKST, ...EIER_RADER.map((r) => r.tekst), METODE_RAD.tekst, ANSVAR_RAD.tekst])
    assert.doesNotMatch(t, /ansvarlig/i);
});

test('yazı işleri zinciri (produksjon ki-redigert): sahibin olmayan yazı zincir notu alır; bağlantı aynı', () => {
  const metin =
    'Saken er skrevet med KI-verktøy. Tall og sitater er kontrollert mot offisielle kilder, og redaksjonen har lest og godkjent saken før publisering.';
  assert.equal(KJEDE_NOTAT, metin);
  const n = kiNotat({ author: 'tidsrøst', sjanger: 'nyhet', produksjon: 'ki-redigert', tittel: 'En sak å lese', url });
  assert.equal(n.tekst, metin);
  assert.equal(n.kjede, true);
  assert.equal(n.eier, false);
  assert.equal(n.rader, undefined);
  assert.equal(n.lenkeTekst, 'Meld fra om feil →');
  assert.equal(n.href, kiNotat({ tittel: 'En sak å lese', url }).href);
  assert.equal(erKjedeSak({ produksjon: 'ki-redigert' }), true);
});

test('ki-redigert Forklart med Şenol Dak: sahip notu, zincir notu değil', () => {
  const n = kiNotat({ author: 'Şenol Dak', sjanger: 'forklart', produksjon: 'ki-redigert', tittel: 't', url });
  assert.equal(n.eier, true);
  assert.equal(n.kjede, false);
  assert.equal(erKjedeSak({ author: 'Şenol Dak', sjanger: 'forklart', produksjon: 'ki-redigert' }), false);
});

test('zincir değeri olmayan yazı eski kuralla; canlı tablo (bot=true) her zaman bot notu', () => {
  assert.equal(kiNotat({ author: 'Şenol Dak', sjanger: 'forklart', produksjon: 'manuell', tittel: 't', url }).tekst, EIER_NOTAT);
  assert.equal(kiNotat({ author: 'tidsrøst', sjanger: 'nyhet', produksjon: 'ki-kontrollert', tittel: 't', url }).tekst, BOT_NOTAT);
  assert.equal(kiNotat({ bot: true, produksjon: 'ki-redigert', tittel: 't', url }).tekst, BOT_NOTAT);
  assert.doesNotMatch(KJEDE_NOTAT, /ansvarlig/i);
});

test('analyse (sjanger analyse, produksjon ki-redigert): sahip notu, metode satırı Ansvar satırından önce', () => {
  const n = kiNotat({ author: 'Şenol Dak', sjanger: 'analyse', produksjon: 'ki-redigert', tittel: 'En analyse', url });
  assert.equal(n.tekst, EIER_NOTAT);
  assert.equal(n.eier, true);
  assert.equal(n.kjede, false);
  assert.deepEqual(n.rader.map((r) => r.etikett), ['Forfatter', 'Språk og KI', 'Tall og kilder', 'Metode', 'Ansvar']);
  assert.match(n.rader[3].tekst, /Slik regnet vi/);
});

const D = { kimlik: 'arbeidslivet', ad: 'Arbeidslivets fremtid', sira: 2, toplam: 5 };

test('rapportserie (dizi + ki-redigert): serienotatet, også når forfatteren er Şenol Dak; samme data uten dizi beholder kjedenotatet', () => {
  assert.equal(
    SERIE_NOTAT,
    'Saken ble laget av KI-agentene i redaksjonskjeden vår; tallene ble kontrollert mot sidene i rapporten; Şenol Dak leste den og godkjente den for publisering.'
  );
  const med = kiNotat({ author: 'Şenol Dak', sjanger: 'analyse', produksjon: 'ki-redigert', dizi: D, tittel: 't', url });
  assert.equal(med.tekst, SERIE_NOTAT);
  assert.equal(med.serie, true);
  assert.equal(med.kjede, true);
  assert.equal(med.eier, false);
  assert.equal(med.rader, undefined);
  assert.equal(med.href, kiNotat({ tittel: 't', url }).href);
  const uten = kiNotat({ author: 'Şenol Dak', sjanger: 'analyse', produksjon: 'ki-redigert', tittel: 't', url });
  assert.equal(uten.tekst, EIER_NOTAT);
  const utenSjef = kiNotat({ author: 'tidsrøst', sjanger: 'analyse', produksjon: 'ki-redigert', tittel: 't', url });
  assert.equal(utenSjef.tekst, KJEDE_NOTAT);
  assert.equal(utenSjef.serie, false);
});

test('håndskrevet sak med dizi beholder dagens kort', () => {
  for (const produksjon of ['manuell', 'ki-assistert', undefined]) {
    const n = kiNotat({ author: 'Şenol Dak', sjanger: 'forklart', produksjon, dizi: D, tittel: 't', url });
    assert.equal(n.tekst, EIER_NOTAT);
    assert.equal(n.serie, false);
  }
  assert.equal(kiNotat({ author: 'tidsrøst', sjanger: 'nyhet', produksjon: 'ki-kontrollert', dizi: D, tittel: 't', url }).tekst, BOT_NOTAT);
  assert.equal(kiNotat({ bot: true, produksjon: 'ki-redigert', dizi: D, tittel: 't', url }).tekst, BOT_NOTAT);
});

test('erSerieKjede, erEierSak, erKjedeSak og signaturLinje for rapportserie', () => {
  assert.equal(erSerieKjede({ dizi: D, produksjon: 'ki-redigert' }), true);
  assert.equal(erSerieKjede({ dizi: D, produksjon: 'manuell' }), false);
  assert.equal(erSerieKjede({ produksjon: 'ki-redigert' }), false);
  assert.equal(erSerieKjede(), false);
  assert.equal(erEierSak({ author: 'Şenol Dak', sjanger: 'analyse', dizi: D, produksjon: 'ki-redigert' }), false);
  assert.equal(erEierSak({ author: 'Şenol Dak', sjanger: 'analyse', dizi: D, produksjon: 'manuell' }), true);
  assert.equal(erKjedeSak({ produksjon: 'ki-redigert', author: 'tidsrøst', sjanger: 'analyse', dizi: D }), false);
  assert.equal(erKjedeSak({ produksjon: 'ki-redigert', author: 'tidsrøst', sjanger: 'analyse' }), true);
  assert.equal(signaturLinje({ dizi: D, produksjon: 'ki-redigert' }), 'Redaktør: Şenol Dak');
  assert.equal(signaturLinje({ dizi: D, produksjon: 'manuell', author: 'Şenol Dak' }), null);
  assert.equal(signaturLinje({}), null);
  assert.doesNotMatch(SERIE_NOTAT, /ansvarlig/i);
});

test('imzaForfatter: rapportserie-del får ingen signatur selv med author Şenol Dak; håndskrevet dizi og vanlige saker beholder forfatter', () => {
  assert.equal(imzaForfatter({ author: 'Şenol Dak', dizi: D, produksjon: 'ki-redigert', sjanger: 'analyse' }), undefined);
  assert.equal(imzaForfatter({ author: 'Şenol Dak', dizi: D, produksjon: 'manuell' }), 'Şenol Dak');
  assert.equal(imzaForfatter({ author: 'Şenol Dak', produksjon: 'ki-redigert' }), 'Şenol Dak');
  assert.equal(imzaForfatter({ author: 'tidsrøst' }), 'tidsrøst');
});
