// Sürekli güncel veri sayfalarının verisini resmi, anahtarsız açık API'lerden çeker ve src/data/*.json'a yazar.
//   - Styringsrenten: Norges Bank SDMX API (data.norges-bank.no), lisans NLOD.
//   - Valutakurser: Norges Bank SDMX API, EXR (günlük orta kur, EUR/USD/SEK/DKK/GBP), lisans NLOD.
//   - Prisstigning, boligpriser, arbeidsledighet, boliglånsrente, strømpris, barn og idrett: SSB PxWebApi v2 (tablo 14700, 07221, 13760, 10748, 09387, 14412/14416/14430), lisans NLOD.
//   - Snøskredvarsel (snoskred.json) og flom-/jordskredvarsel (flom.json): NVE Varsom API (api01.nve.no), lisens NLOD.
//   - Farevarsler ve arşivi (varselarkiv.json, 2019'dan beri): MET Norway MetAlerts 2.0 (api.met.no), lisans CC BY 4.0. MET'in kullanım şartı gereği istekte
//     siteyi ve iletişim adresini tanıtan bir User-Agent gönderilir; Nyhetsbot ile ~2 saatte bir, tek istek.
// Bir kaynak başarısız olursa o dosyaya dokunulmaz: sayfa son bilinen değeri ve alındığı zamanı göstermeye devam eder.
// Faiz ya da turuncu/kırmızı uyarı değiştiyse GITHUB_OUTPUT'a "endret=1" yazar; iş akışı siteyi yeniden derletir.
// Yalnız sarı uyarılar değiştiyse dosya yine yazılır, siteye bir sonraki gerçek yayınla çıkar (hasterPublisering).
// Her kaynak veri alarmına ayrı adım olarak yazılır (VERI_BETIKLER ve VERI_HATALAR verilmişse; scripts/veri-calistir.sh ve
// scripts/veri-durumu-bildir.mjs): hata veren kaynak Redaksjon'a alarm açar, sonraki başarılı turda "Düzeldi" gider.
// Aralık nedeniyle atlanan kaynak yazılmaz, açık alarmı da etkilenmez.
// Kullanım: node scripts/data/hent-data.mjs
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acilDurdurma } from '../nyheter/kapi.mjs';
import { lesJsonFil } from '../nyheter/lib.mjs';
import { RENTE_KILDE, VARSEL_KILDE, endretTidspunkt, farevarsler, hasterPublisering, lesSdmxCsv, sammeInnhold, styringsrente } from './data.mjs';
import { NVE_KILDE, fareKommuner, nveFareUrl, nveSnoskredUrl, snoskred } from './nve.mjs';
import { SSB_KILDE, ssbUrl } from './ssb.mjs';
import { EUROSTAT_KILDE, eurostatUrl, hentEuropa, kiBefolkning, kiForetak } from './ki.mjs';
import { VALUTA_KILDE, valutaUrl, valutakurser } from './valuta.mjs';
import { arbeidsledighet, barnIdrett, boligpriser, boliglansrente, kpiHistorisk, prisstigning, strompris } from './ssb-sider.mjs';
import { komprimer, navnData } from './ssb-navn.mjs';
import { komprimer as komprimerLonn, lonnData } from './ssb-lonn.mjs';
import { kommuneData } from './ssb-kommune.mjs';
import { birlestirMaaned, dagsTall, erVarselarkivEndret, hendelser, nesteArkivmaaned, oppdaterLopende } from './varselarkiv.mjs';

// Standartlar: acil durdurma açıksa veri sayfaları da güncellenmez.
if (await acilDurdurma()) process.exit();

const ROT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROT, 'src/data');
const USER_AGENT = 'tidsrost.com/1.0 (+https://tidsrost.com/om-oss/; redaksjon@tidsrost.com)';

async function hent(url, accept) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: accept }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return res.text();
}

const lesJson = (fil) => lesJsonFil(fil, null);

// Son 10 yılın günlük serisi: güncel düzeyin başladığı gün ve son değişiklikler için yeterli.
function renteUrl(naa = new Date()) {
  const fra = `${naa.getUTCFullYear() - 10}-01-01`;
  return `https://data.norges-bank.no/api/data/IR/B.KPRA.SD.R?startPeriod=${fra}&format=csv&locale=en`;
}

// Oslo tarihi (NVE varsel günleri yerel tarihe göre); gun=1 → yarın.
const osloDato = (gun = 0) => new Date(Date.now() + gun * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });

const JOBBER = [
  {
    fil: 'styringsrente.json',
    async lag() {
      const serie = lesSdmxCsv(await hent(renteUrl(), 'text/csv'));
      return { kilde: RENTE_KILDE, ...styringsrente(serie) };
    },
  },
  {
    // Yeni konut kredilerinin faizi: aylık, ayın sonunda yayımlanır; günde en çok bir kez denenir.
    fil: 'boliglansrente.json',
    aralikSaat: 24,
    async lag() {
      const url = ssbUrl('10748', { Utlanstype: '04', Sektor: '04b', Rentebinding: ['99', '08', '12'], ContentsCode: 'RenterNyeBolig', Tid: 'top(36)' });
      return { kilde: SSB_KILDE, tabell: '10748', ...boliglansrente(JSON.parse(await hent(url, 'application/json'))) };
    },
  },
  {
    // Hanelerin elektrik fiyatı (SSB 09387, veri NVE'den): çeyreklik; günde en çok bir kez denenir.
    fil: 'strompris.json',
    aralikSaat: 24,
    async lag() {
      const url = ssbUrl('09387', { ContentsCode: ['KraftprisIA', 'NettleieIA', 'KraftOgNettIA', 'StoetteMyndighet', 'KraftOgNettIUStrSt'], Tid: 'top(12)' });
      return { kilde: SSB_KILDE, tabell: '09387', ...strompris(JSON.parse(await hent(url, 'application/json'))) };
    },
  },
  {
    // Yapay zekâ kullanımı (SSB 14365 kişiler, 14942 şirketler; Eurostat isoc_eb_ai Avrupa): yıllık; haftada en çok bir kez.
    // Eurostat ikincil kaynak: hata verirse önceki europa korunur, SSB verisi bekletilmez. SSB hatası işi düşürür (eski dosya kalır).
    fil: 'kunstig-intelligens.json',
    aralikSaat: 168,
    async lag(gammel) {
      const befolkning = kiBefolkning(JSON.parse(await hent(ssbUrl('14365', { Kjonn: ['0', '1', '2'], Alder: '*', ContentsCode: '*', Tid: '*' }), 'application/json')));
      const foretak = kiForetak(JSON.parse(await hent(ssbUrl('14942', { NACE2025: '*', SyssGrpIKT: '*', ContentsCode: '*', Tid: 'top(1)' }), 'application/json')));
      const europa = await hentEuropa(async () => JSON.parse(await hent(eurostatUrl(), 'application/json')), gammel, (e) => alarmKaydet('kunstig-intelligens-eurostat', e));
      return { kilde: { ssb: SSB_KILDE, eurostat: EUROSTAT_KILDE }, tabeller: '14365, 14942', befolkning, foretak, europa };
    },
  },
  {
    // Norges Bank kurları iş günlerinde bir kez çıkar; dosya içerik değişmedikçe yalnız alma zamanı güncellenir.
    fil: 'valutakurser.json',
    kompakt: true,
    async lag() {
      return { kilde: VALUTA_KILDE, ...valutakurser(await hent(valutaUrl(), 'text/csv')) };
    },
  },
  {
    fil: 'farevarsler.json',
    async lag() {
      const json = JSON.parse(await hent('https://api.met.no/weatherapi/metalerts/2.0/current.json', 'application/json'));
      return { kilde: VARSEL_KILDE, sistEndretHosMet: json.lastChange ?? null, varsler: farevarsler(json) };
    },
  },
  {
    // MET'in arşivi (ay ay, yılda bir güncellenir) + her turda son 30 günün akışı (all.json) kendi kaydımıza.
    // Arşivin yeni ayı en çok günde bir denenir. Bir parça alınamazsa o parça eskisi gibi kalır.
    // İlk doldurma: node scripts/data/varselarkiv-fyll.mjs --fra 2019-01
    fil: 'varselarkiv.json',
    kompakt: true,
    async lag(gammel) {
      let arkiv = gammel ?? { fra: '2019-01', maaneder: {} };
      const naa = new Date();
      try {
        const json = JSON.parse(await hent('https://api.met.no/weatherapi/metalerts/2.0/all.json', 'application/json'));
        arkiv = oppdaterLopende(arkiv, json.features, naa);
      } catch (e) {
        console.error(`varselarkiv.json: all.json FEIL ${e.message}. Beholder egne dager.`);
        // Kaynak yalnız son 30 günü verir: uzun süren kesinti arşivde delik açar, bu yüzden alarm verilir.
        await alarmKaydet('varselarkiv.json', e);
      }
      for (let i = 0, m = nesteArkivmaaned(arkiv, naa); i < 3 && m; i++, m = nesteArkivmaaned(arkiv, naa)) {
        try {
          const json = JSON.parse(await hent(`https://api.met.no/weatherapi/metalerts/2.0/archive.json?period=${m}`, 'application/json'));
          arkiv = birlestirMaaned(arkiv, m, dagsTall(hendelser(json.features, m)), naa.toISOString());
        } catch (e) {
          // 400: ay henüz arşivde değil (yılda bir güncellenir). Yarın yeniden denenir.
          arkiv = { ...arkiv, arkivForsok: naa.toISOString() };
          console.log(`varselarkiv.json: ${m} ikke i MET-arkivet ennå (${e.message.slice(0, 40)})`);
          break;
        }
      }
      return { kilde: VARSEL_KILDE, fra: arkiv.fra ?? '2019-01', arkivForsok: arkiv.arkivForsok ?? null, maaneder: arkiv.maaneder, lopende: arkiv.lopende ?? null };
    },
  },
  {
    fil: 'prisstigning.json',
    async lag() {
      const grupper = ['00', '01', '01.1', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13'];
      const url = ssbUrl('14700', { VareTjenesteGrp: grupper, ContentsCode: ['Tolvmanedersendring', 'KpiVektMnd'], Tid: 'top(24)' });
      return { kilde: SSB_KILDE, tabell: '14700', ...prisstigning(JSON.parse(await hent(url, 'application/json'))) };
    },
  },
  {
    fil: 'boligpriser.json',
    async lag() {
      const url = ssbUrl('07221', { Region: '*', Boligtype: '00', ContentsCode: 'Boligindeks', Tid: 'top(13)' });
      return { kilde: SSB_KILDE, tabell: '07221', ...boligpriser(JSON.parse(await hent(url, 'application/json'))) };
    },
  },
  {
    fil: 'arbeidsledighet.json',
    async lag() {
      const url = ssbUrl('13760', { Kjonn: ['0', '1', '2'], Alder: ['15-74', '15-24', '25-74'], Justering: 'S', ContentsCode: 'ArbledProsArbstyrk', Tid: 'top(24)' });
      return { kilde: SSB_KILDE, tabell: '13760', ...arbeidsledighet(JSON.parse(await hent(url, 'application/json'))) };
    },
  },
  {
    // Tarihsel KPI (yıllık 1865–, aylık 1920M03–): yılda birkaç kez değişir, günde en çok bir kez denenir.
    fil: 'kpi-historisk.json',
    kompakt: true,
    aralikSaat: 24,
    async lag() {
      const aar = JSON.parse(await hent(ssbUrl('14711', { ContentsCode: 'KpiAar', Tid: '*' }), 'application/json'));
      const mnd = JSON.parse(await hent(ssbUrl('14710', { ContentsCode: 'KpiIndMnd', Tid: '*' }), 'application/json'));
      return { kilde: SSB_KILDE, tabell: '14711, 14710', ...kpiHistorisk(aar, mnd) };
    },
  },
  {
    // Fornavn (10501: 2013–, 10467: 1880–) og etternavn (12891): her bir tablo tek istekte gelir. Yılda bir değişir, günde en çok bir kez denenir.
    // Dosya küçültülür: tam seriler yalnız kendi sayfası olan adlarda kalır (komprimer).
    fil: 'navn.json',
    kompakt: true,
    aralikSaat: 24,
    async lag() {
      const p = JSON.parse(await hent(ssbUrl('10501', { Fornavn: '*', ContentsCode: 'Personer', Tid: '*' }), 'application/json'));
      const f = JSON.parse(await hent(ssbUrl('10467', { Fornavn: '*', ContentsCode: 'Personer', Tid: '*' }), 'application/json'));
      const e = JSON.parse(await hent(ssbUrl('12891', { Etternavn: '*', ContentsCode: 'Personer', Tid: 'top(1)' }), 'application/json'));
      return { kilde: SSB_KILDE, tabell: '10501, 10467, 12891', ...komprimer(navnData(p, f, e)) };
    },
  },
  {
    // Barn og idrett (/idrett/): SSB-undersøkelsen om barns fritid (14412, 14416, 14430). Tek seferlik anket; yeni tur
    // gelirse top(1) onu alır. Günde en çok bir kez denenir.
    fil: 'idrett-barn.json',
    aralikSaat: 24,
    async lag() {
      const json = async (t, valg) => JSON.parse(await hent(ssbUrl(t, { ...valg, ContentsCode: 'PersonerProsent', Tid: 'top(1)' }), 'application/json'));
      const aktiv = await json('14412', { OrganisertTrening: '*', Alder: '06-15', Kjonn: '*' });
      const inntekt = await json('14416', { OrganisertTrening: '00', ForeldrSamlaInnt: '*' });
      const hindre = await json('14430', { TreningHindre: '*', EinigUeinig: ['10', '20'], Kjonn: '0', Alder: '06-15' });
      return { kilde: SSB_KILDE, tabell: '14412, 14416, 14430', ...barnIdrett(aktiv, inntekt, hindre) };
    },
  },
  {
    // Lønn etter yrke (SSB 11418): son yıl tam kırılım (median, snitt, heltidsekv, kvartiller; sektör ve cinsiyet) + median serisi
    // (yalnız alle sektorer / begge kjønn, tüm yıllar). Yılda bir değişir, günde en çok bir kez denenir. Dosya küçültülür (komprimer).
    fil: 'lonn.json',
    kompakt: true,
    aralikSaat: 24,
    async lag() {
      const basis = { Yrke: '*', AvtaltVanlig: '0', ContentsCode: 'Manedslonn' };
      const siste = JSON.parse(await hent(ssbUrl('11418', { ...basis, MaaleMetode: ['01', '02', '11', '051', '061'], Sektor: '*', Kjonn: '*', Tid: 'top(1)' }), 'application/json'));
      const serie = JSON.parse(await hent(ssbUrl('11418', { ...basis, MaaleMetode: '01', Sektor: 'ALLE', Kjonn: '0', Tid: '*' }), 'application/json'));
      return { kilde: SSB_KILDE, tabell: '11418', ...komprimerLonn(lonnData(siste, serie)) };
    },
  },
  {
    // Kommunene i tall (/kommune/): 07459 (alder, son yıl), 06913 (folketall + endringer, son 11 yıl), 11342 (areal), 06944 (inntekt, son yıl).
    // Birleşen kommunelerin eski yılları yalnız codelist agg_KommSummerHist ile gelir (06913 ikinci istek, yalnız folketall).
    // Yılda bir değişir, günde en çok bir kez denenir.
    fil: 'kommuner.json',
    kompakt: true,
    aralikSaat: 24,
    async lag() {
      const json = async (url) => JSON.parse(await hent(url, 'application/json'));
      const alder = await json(ssbUrl('07459', { Region: '*', Kjonn: '*', Alder: '*', ContentsCode: '*', Tid: 'top(1)' }));
      const bef = await json(ssbUrl('06913', { Region: '*', ContentsCode: '*', Tid: 'top(11)' }));
      const areal = await json(ssbUrl('11342', { Region: '*', ContentsCode: '*', Tid: 'top(1)' }));
      const inntekt = await json(ssbUrl('06944', { Region: '*', HusholdType: '0000', ContentsCode: 'InntSkatt', Tid: 'top(1)' }));
      const hist = await json(ssbUrl('06913', { Region: '*', ContentsCode: 'Folkemengde', Tid: 'top(11)' }) + '&codelist[Region]=agg_KommSummerHist');
      return { kilde: SSB_KILDE, tabell: '07459, 06913, 11342, 06944', ...kommuneData(alder, bef, areal, inntekt, hist) };
    },
  },
  {
    // NVE snøskredvarsel: A-bölgeleri, bugün ve yarın. Sezon dışında hepsi seviye 0 (Ikke vurdert).
    fil: 'snoskred.json',
    async lag() {
      const json = JSON.parse(await hent(nveSnoskredUrl(osloDato(), osloDato(1)), 'application/json'));
      return { kilde: NVE_KILDE, ...snoskred(json) };
    },
  },
  {
    // NVE flom- og jordskredvarsel: fylke → kommune, yalnız şu an ya da bugün geçerli seviye ≥2 uyarılar (iki ayrı API, ~400 KB'lık yanıtlar).
    fil: 'flom.json',
    async lag() {
      const dag = osloDato();
      const naa = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).replace(' ', 'T');
      const flom = fareKommuner(JSON.parse(await hent(nveFareUrl('flom', osloDato(-1), dag), 'application/json')), 'flom', naa);
      const jord = fareKommuner(JSON.parse(await hent(nveFareUrl('jordskred', osloDato(-1), dag), 'application/json')), 'jordskred', naa);
      return { kilde: NVE_KILDE, dato: dag, flom: flom.fylker, jordskred: jord.fylker };
    },
  },
];

// Veri alarmı: kaynak adı ve hatası (yalnız iş akışında; yerelde ortam değişkenleri yoktur).
const { VERI_BETIKLER, VERI_HATALAR } = process.env;
const alarmAdi = (fil) => fil.replace(/\.json$/, '');
async function alarmKaydet(fil, hata) {
  if (!VERI_BETIKLER || !VERI_HATALAR) return;
  await appendFile(VERI_BETIKLER, `${alarmAdi(fil)}\n`);
  if (!hata) return;
  await mkdir(VERI_HATALAR, { recursive: true });
  const neden = hata.cause?.message ? ` — ${hata.cause.message}` : '';
  await writeFile(path.join(VERI_HATALAR, `${alarmAdi(fil)}.err`), `${hata.message}${neden}\n`);
}

await mkdir(DIR, { recursive: true });
let endret = false;
for (const jobb of JOBBER) {
  const fil = path.join(DIR, jobb.fil);
  try {
    const gammel = await lesJson(fil);
    // Yıllık tablolar: aralikSaat içinde alınmışsa dosyaya hiç dokunulmaz.
    if (jobb.aralikSaat && gammel?.hentet && Date.now() - Date.parse(gammel.hentet) < jobb.aralikSaat * 3_600_000) {
      console.log(`${jobb.fil}: atlandı (aralık)`);
      continue;
    }
    const lagret = await jobb.lag(gammel);
    await alarmKaydet(jobb.fil);
    let ny;
    let ulik;
    if (jobb.fil === 'varselarkiv.json') {
      const ulikVarsel = erVarselarkivEndret(gammel, lagret);
      // Sayım değişmese de alma zamanı 12 saatte bir yazılır (oppdaterLopende): sayfa onu "son başarılı alma" sayar.
      const nyttTidspunkt = gammel?.lopende?.hentet !== lagret.lopende?.hentet;
      if (!ulikVarsel && !nyttTidspunkt) {
        console.log(`${jobb.fil}: uendret innhold (hoppet over skriving)`);
        continue;
      }
      ny = { hentet: new Date().toISOString(), ...lagret };
      ulik = ulikVarsel;
    } else {
      ny = { hentet: new Date().toISOString(), ...lagret };
      ulik = !sammeInnhold(gammel, ny);
    }
    // lastmod içeriğin değiştiği anı izler; içerik aynıysa eski tarih korunur.
    ny.endret = endretTidspunkt(gammel, ulik, ny.hentet);
    await writeFile(fil, (jobb.kompakt ? JSON.stringify(ny) : JSON.stringify(ny, null, 2)) + '\n', 'utf8');
    const haster = hasterPublisering(jobb.fil, gammel, ny);
    if (haster) endret = true;
    console.log(
      `${jobb.fil}: ${!ulik ? 'uendret innhold, tidspunkt oppdatert' : haster ? 'oppdatert (nytt innhold)' : jobb.fil === 'farevarsler.json' ? 'oppdatert (bare gule varsler, venter på neste publisering)' : 'oppdatert (venter på neste publisering)'}`,
    );
  } catch (e) {
    // Eski dosya kalır; veri uydurulmaz.
    console.error(`${jobb.fil}: FEIL ${e.message}. Beholder siste kjente data.`);
    await alarmKaydet(jobb.fil, e);
  }
}
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `endret=${endret ? 1 : 0}\n`);
