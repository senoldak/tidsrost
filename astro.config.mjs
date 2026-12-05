// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { koyuMediaSil } from './scripts/svg-lys.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apenForSok } from './src/lib/sok-synlighet.mjs';
import { googleTestIder } from './src/lib/google-test.mjs';
import { osloDag } from './src/lib/apenhet.mjs';
import { ARKIV_TERSKEL } from './src/lib/arkiv.mjs';
import { veriTarihi } from './src/lib/veri-tarihi.mjs';
import ordbok from './src/data/ordbok.json' with { type: 'json' };
import { satteri } from '@astrojs/markdown-satteri';
import { satteriOrd } from './src/lib/rehype-ord.mjs';
import { satteriGraf } from './src/lib/graf/forklart.mjs';
import { grafEtkilesimDenetle } from './src/lib/graf/etkilesim-denetim.mjs';

// Grafiği olan her sayfa etkileşim betiğini yüklemeli; eksikse grafik sessizce statik kalır, o yüzden derleme durur.
const grafEtkilesim = () => ({
  name: 'graf-etkilesim',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const { sayfa, grafik, hatalar } = await grafEtkilesimDenetle(fileURLToPath(dir));
      if (hatalar.length) throw new Error(`Grafer uten interaktivitet (${hatalar.length}):\n${hatalar.slice(0, 20).join('\n')}`);
      logger.info(`${grafik} grafer på ${sayfa} sider: alle interaktive.`);
    },
  },
});

// Astro kapakların orijinal PNG'sini de dist/_astro'ya yazar, oysa sayfalar yalnızca türetilmiş dosyaları kullanır.
// Derleme sonunda hiçbir çıktı dosyasında adı geçmeyen görselleri sileriz. Kaynaktaki kapaklar (src/content) silinmez.
//
// Dosya bütçesi (Cloudflare Workers static assets: sürüm başına en fazla 20.000 dosya; yayinla.yml 15.000'de uyarır):
//   her haber: index.html + OG/JSON-LD görseli (1200 px JPEG) = 2 dosya, grafikli yazılarda + graf-N.svg;
//   son GORSEL_GUN (14) gündeki haberler: + sayfa kapağı (1200 px WebP); kategori sayfası: 30 haberde 1 sayfa.
//   Sabit kısım (site sayfaları, yazı tipleri, CSS/JS, public/) ~100 dosya. ~250 haberde dist ≈ 750 dosya;
//   15.000'lik uyarıya ~7.000 haberde varılır. O zaman eski OG görselleri ortak bir görsele çevrilebilir.
// Açık tema varsayılan: grafik SVG'lerinden cihazın koyu ayarına bakan blok silinir (scripts/svg-lys.mjs).
const svgLys = () => ({
  name: 'svg-lys',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const kok = fileURLToPath(dir);
      let n = 0;
      for (const f of await readdir(kok, { recursive: true })) {
        if (!f.toLowerCase().endsWith('.svg')) continue;
        const yol = path.join(kok, f);
        const eski = await readFile(yol, 'utf8');
        const ny = koyuMediaSil(eski);
        if (ny !== eski) {
          await writeFile(yol, ny, 'utf8');
          n++;
        }
      }
      logger.info(`${n} SVG: mørk @media fjernet (lyst tema er standard).`);
    },
  },
});

const kullanilmayanGorseller = () => ({
  name: 'kullanilmayan-gorseller',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const kok = fileURLToPath(dir);
      const dosyalar = await readdir(kok, { recursive: true });
      const gorsel = /\.(png|jpe?g|webp|avif|gif)$/i;
      const adaylar = dosyalar.filter((f) => f.startsWith(`_astro${path.sep}`) && gorsel.test(f));
      // Çıktı dosyalarında geçen görsel adları tek geçişte toplanır (O(N)); eskiden bütün metin tek dizede birleştirilip
      // her aday için includes() çalıştırılıyordu (O(N²): 2.000 haberde 30–40 sn, 5.000'de dakikalar).
      const kullanilan = new Set();
      const ad = /[\w.-]+\.(?:png|jpe?g|webp|avif|gif)\b/gi;
      for (const f of dosyalar) {
        if (!/\.(html|xml|css|js|json|txt)$/i.test(f)) continue;
        for (const m of (await readFile(path.join(kok, f), 'utf8')).matchAll(ad)) kullanilan.add(m[0].toLowerCase());
      }
      const silinecek = adaylar.filter((f) => !kullanilan.has(path.basename(f).toLowerCase()));
      for (const f of silinecek) await rm(path.join(kok, f));
      logger.info(`${silinecek.length} kullanılmayan görsel silindi.`);
    },
  },
});

// Site haritası için haber tarihleri: frontmatter'dan okunur (lastmod). Taslaklar ve
// içeriksiz kategoriler site haritasına girmez. Arama motorlarına kapalı haberler (kısa, medya yeniden yazımı,
// farevarsel; bkz. src/lib/sok-synlighet.mjs) de girmez; ölçü haber sayfasının robots etiketiyle aynı yardımcıdan gelir.
// Google denemesi (1.11.2026): kaynaklı ve kendi katkılı ki-medier haberleri açılır (src/lib/google-test.mjs).
const googleApne = googleTestIder();
const haberDizini = fileURLToPath(new URL('./src/content/haberler/', import.meta.url));
const haberTarihleri = new Map();
const doluKategoriler = new Set();
const kisaHaberler = new Set();
// Arkivdag (Oslo) → antall artikler; dagssider under ARKIV_TERSKEL er noindex og står ikke i kartet.
const arkivDager = new Map();
// Forklart og Analyse (signerte saker) får eget kart, se `chunks` nedenfor.
const forklartSaker = new Set();
for (const f of await readdir(haberDizini, { recursive: true })) {
  if (!f.endsWith('.md')) continue;
  const metin = await readFile(path.join(haberDizini, f), 'utf8');
  const fm = metin.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const alan = (ad) => fm.match(new RegExp(`^${ad}:\\s*["']?([^"'\\r\\n]+)`, 'm'))?.[1]?.trim();
  if (alan('draft') === 'true') continue;
  // Tarihi gelmemiş (planlanmış) haberler derlemeye girmez (src/lib/news.ts yayinda).
  if (new Date(alan('date') ?? '').getTime() > Date.now()) continue;
  const id = path.dirname(f) === '.' ? path.basename(f, '.md') : path.dirname(f).split(path.sep).join('/');
  const tarih = new Date(alan('date') ?? '');
  // Düzeltme/güncelleme tarihi varsa lastmod odur.
  const oppdatert = new Date(alan('oppdatert') ?? '');
  const sist = !Number.isNaN(oppdatert.getTime()) && oppdatert > tarih ? oppdatert : tarih;
  if (!Number.isNaN(tarih.getTime())) haberTarihleri.set(`/artikkel/${id}/`, sist);
  if (!apenForSok({ body: metin, produksjon: alan('produksjon'), id, title: alan('title'), apnet: googleApne.has(id) })) kisaHaberler.add(`/artikkel/${id}/`);
  if (['forklart', 'analyse'].includes(alan('sjanger') ?? '')) forklartSaker.add(`/artikkel/${id}/`);
  const kategori = alan('category');
  if (kategori) doluKategoriler.add(kategori);
  if (!Number.isNaN(tarih.getTime())) {
    const dag = osloDag(tarih);
    const a = arkivDager.get(dag) ?? { antall: 0, sist: tarih };
    arkivDager.set(dag, { antall: a.antall + 1, sist: a.sist > tarih ? a.sist : tarih });
  }
}

// Veri sayfalarının lastmod'u: ilgili JSON'un alındığı zaman (scripts/data/hent-data.mjs). /tall/ en yenisini alır.
const veriTarihleri = new Map();
for (const [yol, fil, alan] of [
  ['/styringsrenten/', 'styringsrente.json'],
  ['/valutakurser/', 'valutakurser.json'],
  ['/boliglansrente/', 'boliglansrente.json'],
  ['/strompris/', 'strompris.json'],
  ['/kunstig-intelligens-i-norge/', 'kunstig-intelligens.json'],
  ['/prisstigning/', 'prisstigning.json'],
  ['/boligpriser/', 'boligpriser.json'],
  ['/arbeidsledighet/', 'arbeidsledighet.json'],
  ['/prisomregner/', 'kpi-historisk.json'],
  ['/navn/', 'navn.json'],
  ['/lonn/', 'lonn.json'],
  ['/kommune/', 'kommuner.json'],
  ['/idrett/', 'idrett-barn.json'],
  ['/farevarsler/', 'varselarkiv.json', 'lopende'],
  ['/snoskredvarsel/', 'snoskred.json'],
  ['/flomvarsel/', 'flom.json'],
]) {
  try {
    const j = JSON.parse(await readFile(fileURLToPath(new URL(`./src/data/${fil}`, import.meta.url)), 'utf8'));
    const t = veriTarihi(j, alan);
    if (t) veriTarihleri.set(yol, t);
  } catch {}
}
if (veriTarihleri.size) veriTarihleri.set('/tall/', new Date(Math.max(...[...veriTarihleri.values()].map(Number))));
// Rehber sayfaları (veri sayfası değil): lastmod elle tutulan JSON'un `endret`'inden; /tall/ tarihine ve veri haritasına girmez.
const rehberTarihleri = new Map();
for (const [yol, fil] of [['/ki-loven/', 'ki-loven.json']]) {
  try {
    const t = veriTarihi(JSON.parse(await readFile(fileURLToPath(new URL(`./src/data/${fil}`, import.meta.url)), 'utf8')));
    if (t) rehberTarihleri.set(yol, t);
  } catch {}
}
// Datasider (eget kart): sidene over, /tall/ og undersidene til navn, lønn, kommune og røde dager.
const veriSayfasi = (yol) => veriTarihleri.has(yol) || /^\/(navn|lonn|kommune|rode-dager)\//.test(yol);

const siteHaritasi = sitemap({
  filter: (sayfa) => {
    const yol = new URL(sayfa).pathname;
    // Søkesiden er noindex (resultatene lages i nettleseren); søkeindeksen (JSON) er ingen side.
    if (yol.startsWith('/sok') || yol.endsWith('.json')) return false;
    // Ukesider er summen av dagssidene (noindex).
    if (yol.startsWith('/arkiv/uke/')) return false;
    // Nyhetsoversikter (/oversikt/<dato>/<periode>/) er lister over saker med egne sider (noindex).
    if (yol.startsWith('/oversikt/')) return false;
    if (yol.startsWith('/404') || kisaHaberler.has(yol)) return false;
    // Utrulling: KOMMUNE_SIDER_INDEKS=0 holder /kommune/<kommune>/ utenfor kartet (sidene får googlebot noindex); /kommune/ selv står.
    if (process.env.KOMMUNE_SIDER_INDEKS === '0' && /^\/kommune\/[^/]+\/$/.test(yol)) return false;
    const arkiv = yol.match(/^\/arkiv\/(\d{4}-\d{2}-\d{2})\/$/)?.[1];
    if (arkiv && (arkivDager.get(arkiv)?.antall ?? 0) < ARKIV_TERSKEL) return false;
    // Kategorinin 2. ve sonraki sayfaları (/kategori/<slug>/2/) yalnız haber varsa üretilir; haritaya girer.
    const kategori = yol.match(/^\/kategori\/([^/]+)\/$/)?.[1];
    return !kategori || doluKategoriler.has(kategori);
  },
  serialize: (oge) => {
    const yol = new URL(oge.url).pathname;
    const arkiv = yol.match(/^\/arkiv\/(\d{4}-\d{2}-\d{2})\/$/)?.[1];
    // /navn/ola/, /lonn/<yrke>/, /kommune/<slug>/: alt sayfa merkez sayfanın veri tarihini alır.
    const merkez = yol.match(/^\/(navn|lonn|kommune)\/[^/]+\/$/)?.[1];
    const tarih = arkiv
      ? arkivDager.get(arkiv)?.sist
      : (haberTarihleri.get(yol) ?? veriTarihleri.get(yol) ?? rehberTarihleri.get(yol) ?? (merkez ? veriTarihleri.get(`/${merkez}/`) : undefined));
    return tarih ? { ...oge, lastmod: tarih.toISOString() } : oge;
  },
  // Site haritası türe göre bölünür (sitemap-<tür>-0.xml; geri kalan sitemap-pages-0.xml). Search Console'da her
  // harita ayrı gönderilir; "Sayfa dizine ekleme" raporu böylece her türün dizin oranını ayrı gösterir.
  chunks: {
    forklart: (oge) => (forklartSaker.has(new URL(oge.url).pathname) ? oge : undefined),
    // Eklenti parçaları birbirinden ayırmaz; Forklart saker burada tekrar sayılmasın.
    nyheter: (oge) => {
      const yol = new URL(oge.url).pathname;
      return yol.startsWith('/artikkel/') && !forklartSaker.has(yol) ? oge : undefined;
    },
    data: (oge) => (veriSayfasi(new URL(oge.url).pathname) ? oge : undefined),
  },
});

// https://astro.build/config
export default defineConfig({
  // Astro 7 varsayılanı "jsx": satır sonundaki boşluğu etiket kenarında siler (ör. "</a>" + yeni satır + "kelime" bitişik çıkar). true: tek boşluğa indirir.
  compressHTML: true,
  site: 'https://tidsrost.com',
  integrations: [siteHaritasi, kullanilmayanGorseller(), svgLys(), grafEtkilesim()],
  // CSP (public/_headers) satır içi stile izin vermez; tüm CSS ayrı dosya olarak yüklenir.
  build: { inlineStylesheets: 'never' },
  // CSP satır içi script'e de izin vermez: Astro küçük script'leri (ör. DelSaken'deki "Kopier lenke") satır içine
  // gömmesin, her zaman ayrı dosya (/_astro/*.js) olsun.
  vite: { build: { assetsInlineLimit: 0 } },
  // Ordforklaringer (Bokmålsordboka): første forekomst av høyst tre ord i hver sak blir en knapp (src/lib/rehype-ord.mjs).
  // Astro 7 bruker Sätteri; markdown.rehypePlugins krever @astrojs/markdown-remark, så pluginen settes inn som hast-plugin.
  // Forklart-grafer: ./graf-N.svg med graf-N.json ved siden av blir et interaktivt kort (src/lib/graf/forklart.mjs).
  markdown: { processor: satteri({ hastPlugins: [satteriOrd(ordbok), satteriGraf()] }) },
});
