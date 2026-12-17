// Veri adımlarının sonucunu mecmua-saat'e bildirir: hata veren adım için Redaksjon alarm grubuna alarm açılır, sonraki
// hatasız turda "Düzeldi" gider (saat/src/motor-uc.js POST veri). finfolis'teki aynı adlı betiğin kopyası; site adı
// ilk argümandır: node scripts/veri-durumu-bildir.mjs <site>.
//
// Girdi (scripts/veri-calistir.sh yazar): VERI_BETIKLER (her satır bir adım adı), VERI_HATALAR (klasör; hata veren her
// adımın bütün stderr'i <ad>.err dosyasında). Alarm metni stderr'in son satırı değil, `anlamliHata` ile
// seçilen hata satırıdır: Node'un yakalanmamış hata dökümü "}" ya da "Node.js v22…" ile bittiği için son satır
// 17 Aralık 2026'da finfolis alarmlarında hiçbir şey söylemiyordu. İşi hiçbir zaman düşürmez.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AZAMI = 300;
// Dökümün anlam taşımayan satırları: yığın çerçevesi, Node sürümü, yalnız ayraç ya da işaret, nesne alanı, uyarı.
const GURULTU = [
  /^\s*at\s/,
  /^Node\.js v\d/,
  /^[\s{}[\]()^,]*$/,
  /^\s+(\[Symbol\([^)]*\)\]|[\w$]+):\s/,
  /^\(node:\d+\)/,
  /^\(Use `node --trace/,
];
const KONUM = /^file:\/\/\S+:\d+$/;
const HATA = /(^|\s)([A-Z]\w*(Error|Exception)|Error|Hata)\b[^:\s(]*:/;
const NEDEN = /^\s*\[cause\]:\s*/;
const BASARISIZLIK = /alınamadı|başarısız|hata|fail|error|timeout|ECONN|ENOTFOUND|\b[45]\d\d\b/i;

const sade = (s) => s.replace(/\s*\{$/, '').replace(/\s+/g, ' ').trim();

// stderr'den alarmda gösterilecek tek satır: son üst düzey hata satırı, varsa [cause] satırıyla; nedeni yoksa hemen
// önündeki başarısızlık satırı eklenir ("Hiçbir yıl listesi alınamadı" ← "Liste alınamadı (2026): fetch failed").
// Hata satırı yoksa son anlamlı satır; o da yoksa '' (saat 'çıkış kodu 0 değil' yazar).
export function anlamliHata(stderr) {
  const satirlar = String(stderr ?? '').split(/\r?\n/);
  const anlamli = [];
  for (let i = 0; i < satirlar.length; i++) {
    const s = satirlar[i];
    if (KONUM.test(s.trim())) {
      i++; // konumdan sonraki satır kaynak kodun yankısıdır
      continue;
    }
    if (NEDEN.test(s)) anlamli.push({ s, neden: true });
    else if (!GURULTU.some((r) => r.test(s))) anlamli.push({ s, ust: !/^\s/.test(s) });
  }
  let h = -1;
  for (let i = anlamli.length - 1; i >= 0; i--) {
    if (anlamli[i].ust && HATA.test(anlamli[i].s)) {
      h = i;
      break;
    }
  }
  if (h < 0) return sade(anlamli.at(-1)?.s ?? '').slice(0, AZAMI);
  let metin = sade(anlamli[h].s);
  const neden = anlamli.slice(h + 1).find((x) => x.neden);
  const once = anlamli[h - 1];
  if (neden) metin += ` — ${sade(neden.s.replace(NEDEN, ''))}`;
  else if (once && !once.neden && BASARISIZLIK.test(once.s) && sade(once.s) !== metin) metin += ` ← ${sade(once.s)}`;
  return metin.slice(0, AZAMI);
}

// hataMetinleri: { betik: stderr } (yalnız hata veren betikler). Listede olmayan betiğin hatası atılır.
export function veriDurumu(betiklerMetni, hataMetinleri = {}) {
  const betikler = [...new Set(String(betiklerMetni ?? '').split('\n').map((s) => s.trim()).filter(Boolean))];
  const hatalar = betikler.filter((b) => Object.hasOwn(hataMetinleri, b)).map((b) => ({ betik: b, mesaj: anlamliHata(hataMetinleri[b]) }));
  return { betikler, hatalar };
}

async function main(site) {
  const { MOTOR_URL, MOTOR_ANAHTARI, VERI_BETIKLER, VERI_HATALAR } = process.env;
  if (!/^[a-z]+$/.test(site ?? '')) return console.log('veri durumu: site adı yok, bildirilmedi');
  if (!MOTOR_URL || !MOTOR_ANAHTARI || !VERI_BETIKLER) return console.log('veri durumu: ayar ya da betik listesi yok, bildirilmedi');
  const oku = (f) => readFile(f, 'utf8');
  const betiklerMetni = await oku(VERI_BETIKLER).catch(() => '');
  const hataMetinleri = {};
  if (VERI_HATALAR) {
    for (const b of veriDurumu(betiklerMetni).betikler) {
      const m = await oku(join(VERI_HATALAR, `${b}.err`)).catch(() => null);
      if (m !== null) hataMetinleri[b] = m;
    }
  }
  const govde = veriDurumu(betiklerMetni, hataMetinleri);
  if (!govde.betikler.length) return console.log('veri durumu: çalışan betik yok');
  for (const h of govde.hatalar) console.log(`veri hatası: ${h.betik}: ${h.mesaj}`);
  const r = await fetch(`${MOTOR_URL.replace(/\/$/, '')}/motor/${site}/veri`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${MOTOR_ANAHTARI}`, 'content-type': 'application/json' },
    body: JSON.stringify(govde),
    signal: AbortSignal.timeout(60000),
  });
  const j = await r.json().catch(() => ({}));
  console.log(`veri durumu: ${govde.betikler.length} betik, ${govde.hatalar.length} hata → saat ${r.status} ${JSON.stringify(j)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv[2]).catch((e) => console.log(`veri durumu bildirilemedi: ${e.message}`));
}
