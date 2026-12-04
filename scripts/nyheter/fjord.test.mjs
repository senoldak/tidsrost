import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { bol, fjordKart, fontIzi, fontlariDenetle, FONT_IZI } from './fjord.mjs';
import { desenSec, desenSvg } from './desen.mjs';
import { kapakCiz } from './bilde.mjs';

test('bol: tireli kuyruk alt başlık olur; iki noktalı başlık bölünmez', () => {
  assert.deepEqual(bol('Vannskuter veltet i Bodø: Kvinne svømte 200 meter til land, mann savnet'),
    { ana: 'Vannskuter veltet i Bodø: Kvinne svømte 200 meter til land, mann savnet', alt: null });
  assert.deepEqual(bol('Hver fjerde budsjettkrone hentes fra oljefondet – 608,4 milliarder i 2027-forslaget'),
    { ana: 'Hver fjerde budsjettkrone hentes fra oljefondet', alt: '608,4 milliarder i 2027-forslaget' });
  assert.deepEqual(bol('Togstreiken er over etter nesten en måned'), { ana: 'Togstreiken er over etter nesten en måned', alt: null });
});

test('yazı tipleri yüklü: her kesimin parmak izi beklenenle aynı (sessiz yedek yazı tipine düşme yok)', async () => {
  await fontlariDenetle();
  for (const font of Object.keys(FONT_IZI)) {
    const iz = await fontIzi(font);
    assert.ok(Math.abs(iz.w - FONT_IZI[font].w) / FONT_IZI[font].w <= 0.04, `${font} genişlik ${iz.w}`);
  }
});

for (const [bicim, w, h] of [['kapak', 1200, 675], ['post', 1080, 1350], ['story', 1080, 1920], ['reels', 1080, 1920]]) {
  test(`fjordKart ${bicim}: ${w}×${h} PNG, Norveççe karakterler`, async () => {
    const png = await kapakCiz(fjordKart({ tittel: '«Et historisk løft for bøndene», sier næringsministeren – avtalen gir 1,8 milliarder', ingress: 'Avtalen sikrer bøndene økt inntekt over to år.' }, bicim));
    const meta = await sharp(png).metadata();
    assert.equal(meta.width, w);
    assert.equal(meta.height, h);
  });
}

test('fjordKart: harita kapağı post ve story\'de üstte durur, site kapağında kullanılmaz', async () => {
  const omslag = await sharp({ create: { width: 1200, height: 675, channels: 3, background: '#ffaa00' } }).png().toBuffer();
  const post = await fjordKart({ tittel: 'Gult farevarsel for kraftige vindkast i Finnmark', omslag }, 'post');
  assert.equal(post.katmanlar[0].top, 80);
  const kapak = await fjordKart({ tittel: 'Gult farevarsel for kraftige vindkast i Finnmark', omslag }, 'kapak');
  assert.equal(kapak.katmanlar.length, 2);
});

test('fjordKart: haber ve imzalı yazı aynı kâğıt zeminde; imzalıda tür etiketi ve yazar adı', async () => {
  const imzali = await fjordKart({ tittel: 'Hver fjerde budsjettkrone hentes fra oljefondet', forfatter: 'Şenol Dak', sjanger: 'forklart' }, 'kapak');
  assert.match(imzali.svg, /^<svg[^>]*><rect width="1200" height="675" fill="#f4f3ee"\/>/);
  assert.deepEqual(imzali.canli.parcalar.map((p) => p.rol), ['etiket', 'logo', 'ana', 'imza']);
  const haber = await fjordKart({ tittel: 'Hver fjerde budsjettkrone hentes fra oljefondet' }, 'kapak');
  assert.match(haber.svg, /^<svg[^>]*><rect width="1200" height="675" fill="#f4f3ee"\/>/);
  assert.equal(haber.katmanlar.length, 2);
  const png = await kapakCiz(fjordKart({ tittel: 'Styringsrenten – kjøpekraften øker', forfatter: 'Şenol Dak', sjanger: 'forklart' }, 'story'));
  assert.equal((await sharp(png).metadata()).height, 1920);
});

test('kursgraf ve tallkort kâğıt dili: 1200×675 PNG, yazılar katman (denetimli yazı tipi), ▲ üçgen olarak çizilir', async () => {
  const { kursgraf, tallkort } = await import('./bilde.mjs');
  const punkter = [['2026-10-01', 10.8], ['2026-10-02', 10.9], ['2026-10-03', 10.7]].map(([dato, verdi]) => ({ dato, verdi }));
  const graf = await kursgraf({ tittel: 'Euro i norske kroner', serier: [{ navn: '1 euro', punkter }] });
  assert.ok(graf.katmanlar.length > 5);
  assert.doesNotMatch(graf.svg, /<text/);
  assert.equal((await sharp(await kapakCiz(graf)).metadata()).width, 1200);
  const kart = await tallkort({ overlinje: 'Styringsrenten', tall: '4,50 %', underlinje: '▲ opp fra 4,25 prosent' });
  assert.match(kart.svg, /<polygon points="[^"]+" fill="#c8281e"\/>/);
  assert.doesNotMatch(kart.svg, /<text/);
  assert.equal((await sharp(await kapakCiz(kart)).metadata()).height, 675);
});

test('fjordKart: yalnız kategori, başlık ve logo; tarih, yönlendirme ve ingress (post, reels) yok', async () => {
  const roller = (k) => k.canli.parcalar.map((p) => p.rol).sort();
  const m = { tittel: 'Togstreiken er over', ingress: 'Partene ble enige natt til fredag.', kategori: 'Økonomi', dato: '2026-12-04T10:00:00+01:00' };
  for (const bicim of ['kapak', 'post', 'reels']) assert.deepEqual(roller(await fjordKart(m, bicim)), ['ana', 'kategori', 'logo'], bicim);
  assert.deepEqual(roller(await fjordKart(m, 'story')), ['ana', 'ing', 'kategori', 'logo']);
  assert.ok(!roller(await fjordKart({ ...m, forfatter: 'Şenol Dak', sjanger: 'forklart' }, 'kapak')).includes('kategori'));
  // Reels: metin sağdaki beğen/yorum sütununa (son ~150 px) girmez.
  const reels = await fjordKart({ ...m, tittel: 'Regjeringen legger fram ny plan for kraftnettet i hele landet' }, 'reels');
  for (const p of reels.canli.parcalar) assert.ok(p.left + (await sharp(p.input).metadata()).width <= 1080 - 150, p.rol);
});

test('desen: kategoriye göre seçilir, aynı tohumla aynıdır, kartın içinde çizilir', () => {
  assert.equal(desenSec('Innenriks'), 'fiyort');
  assert.equal(desenSec('økonomi'), 'fiyort');
  assert.equal(desenSec('Utenriks'), 'gelgit');
  assert.equal(desenSec('Teknologi'), 'nordlys');
  assert.equal(desenSec('forklart'), 'nordlys');
  assert.equal(desenSec('Sport'), 'kofte');
  assert.equal(desenSec('Kultur'), 'kofte');
  assert.equal(desenSec(undefined), 'fiyort');
  const alan = { sag: 60, ust: 30, rx: 740, ry: 500, adet: 22, sol: 470, alt: 640 };
  for (const ad of ['fiyort', 'gelgit', 'nordlys', 'kofte']) {
    const o = { W: 1200, H: 675, ad, tohum: 'Togstreiken', kagit: '#f4f3ee', g: 12, ara: 19, soluk: [0.3, 0.5], alan };
    const svg = desenSvg(o);
    assert.equal(svg, desenSvg(o), ad);
    assert.ok((svg.match(/<use /g) ?? []).length > 100, ad);
    for (const [, x, y] of svg.matchAll(/translate\((-?[\d.]+) (-?[\d.]+)\)/g)) assert.ok(x > -40 && x < 1240 && y > -40 && y < 715, `${ad} ${x},${y}`);
  }
});
