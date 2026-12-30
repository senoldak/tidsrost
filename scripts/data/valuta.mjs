// /valutakurser/ için Norges Bank döviz kurları (EXR, günlük orta kur). Ağ işi hent-data.mjs'te; burası saf ve test
// edilebilir (valuta.test.mjs). Hiçbir değer tahmin edilmez: beklenen sütun ya da para birimi yoksa hata fırlatılır ve
// çağıran eski dosyayı olduğu gibi bırakır.

export const VALUTA_KILDE = {
  navn: 'Norges Bank',
  url: 'https://www.norges-bank.no/tema/Statistikk/Valutakurser/',
  data: 'https://data.norges-bank.no/',
  lisens: 'NLOD',
  lisensUrl: 'https://data.norge.no/nlod/no/2.0',
};

export const VALUTAER = ['EUR', 'USD', 'SEK', 'DKK', 'GBP'];

/** Son 13 ayın günlük kurları (ayın ilk gününden): bir yıllık değişim için bir yıl öncesinin gözlemi de gelsin. */
export function valutaUrl(naa = new Date()) {
  const fra = new Date(Date.UTC(naa.getUTCFullYear() - 1, naa.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  return `https://data.norges-bank.no/api/data/EXR/B.${VALUTAER.join('+')}.NOK.SP?startPeriod=${fra}&format=csv&locale=en`;
}

// Kur için makul aralık; dışındaki değer bozuk veri sayılır.
const rimelig = (n) => Number.isFinite(n) && n > 0 && n < 10_000;
const DAG_MS = 86_400_000;

/**
 * Norges Bank SDMX CSV (noktalı virgülle ayrılmış) → her para biriminin son kuru, önceki gözleme göre değişimi,
 * bir yıllık değişimi ve günlük serisi. `enhet` 10^UNIT_MULT'tur (SEK ve DKK 100 birim üzerinden verilir).
 * @param {string} csv
 * @param {string[]} [valutaer] beklenen para birimleri; biri hiç gelmezse hata
 */
export function valutakurser(csv, valutaer = VALUTAER) {
  const [hode, ...rader] = String(csv ?? '').trim().split(/\r?\n/);
  const kol = (hode ?? '').split(';');
  const i = Object.fromEntries(['BASE_CUR', 'UNIT_MULT', 'TIME_PERIOD', 'OBS_VALUE'].map((k) => [k, kol.indexOf(k)]));
  if (Object.values(i).some((n) => n < 0)) throw new Error('Uventet CSV-format fra Norges Bank (mangler BASE_CUR/UNIT_MULT/TIME_PERIOD/OBS_VALUE)');

  const serie = {};
  const enheter = {};
  for (const r of rader) {
    const c = r.split(';');
    const kode = c[i.BASE_CUR];
    const dato = c[i.TIME_PERIOD];
    const kurs = Number(c[i.OBS_VALUE]);
    const mult = Number(c[i.UNIT_MULT]);
    if (!valutaer.includes(kode) || !/^\d{4}-\d{2}-\d{2}$/.test(dato) || !rimelig(kurs) || !Number.isInteger(mult)) continue;
    (serie[kode] ??= []).push({ dato, kurs });
    enheter[kode] = 10 ** mult;
  }

  const mangler = valutaer.filter((k) => !serie[k]?.length);
  if (mangler.length) throw new Error(`Ingen observasjoner fra Norges Bank for ${mangler.join(', ')}`);

  const kurser = valutaer.map((kode) => {
    const s = serie[kode].sort((a, b) => a.dato.localeCompare(b.dato));
    const siste = s.at(-1);
    const forrige = s.at(-2) ?? null;
    const aarFør = Date.parse(`${siste.dato}T00:00:00Z`) - 365 * DAG_MS;
    const ifjor = [...s].reverse().find((o) => Date.parse(`${o.dato}T00:00:00Z`) <= aarFør) ?? null;
    return {
      kode,
      enhet: enheter[kode],
      kurs: siste.kurs,
      dato: siste.dato,
      forrigeDato: forrige?.dato ?? null,
      forrigeKurs: forrige?.kurs ?? null,
      endringAarProsent: ifjor ? (siste.kurs / ifjor.kurs - 1) * 100 : null,
    };
  });

  return {
    sisteDato: kurser.map((k) => k.dato).sort().at(-1),
    kurser,
    serie: Object.fromEntries(valutaer.map((k) => [k, serie[k]])),
  };
}

// Haftanın pazartesi günü (UTC), 'YYYY-MM-DD'.
const ukeStart = (dato) => {
  const t = new Date(`${dato}T00:00:00Z`);
  return new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * DAG_MS).toISOString().slice(0, 10);
};

/**
 * Grafik için haftalık seri: her haftanın (pazartesi–pazar) son gözlemi, eskiden yeniye.
 * @template {{ dato: string }} T
 * @param {T[]} serie
 * @returns {T[]}
 */
export function ukeSlutt(serie) {
  return serie.filter((o, i) => i === serie.length - 1 || ukeStart(serie[i + 1].dato) !== ukeStart(o.dato));
}
