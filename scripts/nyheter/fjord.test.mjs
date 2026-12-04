import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { bol, fjordKart, fontIzi, fontlariDenetle, FONT_IZI, kapakTarihi } from './fjord.mjs';
import { kapakCiz } from './bilde.mjs';

test('bol: iki noktalı ön ek üst satır, tireli kuyruk alt başlık olur', () => {
  assert.deepEqual(bol('Vannskuter veltet i Bodø: Kvinne svømte 200 meter til land, mann savnet'),
    { kicker: 'Vannskuter veltet i Bodø', ana: 'Kvinne svømte 200 meter til land, mann savnet', alt: null });
  assert.deepEqual(bol('Hver fjerde budsjettkrone hentes fra oljefondet – 608,4 milliarder i 2027-forslaget'),
    { kicker: null, ana: 'Hver fjerde budsjettkrone hentes fra oljefondet', alt: '608,4 milliarder i 2027-forslaget' });
  assert.deepEqual(bol('Togstreiken er over etter nesten en måned'), { kicker: null, ana: 'Togstreiken er over etter nesten en måned', alt: null });
});

test('yazı tipleri yüklü: her kesimin parmak izi beklenenle aynı (sessiz yedek yazı tipine düşme yok)', async () => {
  await fontlariDenetle();
  for (const font of Object.keys(FONT_IZI)) {
    const iz = await fontIzi(font);
    assert.ok(Math.abs(iz.w - FONT_IZI[font].w) / FONT_IZI[font].w <= 0.04, `${font} genişlik ${iz.w}`);
  }
});

for (const [bicim, w, h] of [['kapak', 1200, 675], ['post', 1080, 1350], ['story', 1080, 1920]]) {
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

test('fjordKart: imzalı yazı ters Fjord alır (açık zemin, etiket, yazar adı); haber koyu zeminde kalır', async () => {
  const imzali = await fjordKart({ tittel: 'Hver fjerde budsjettkrone hentes fra oljefondet', forfatter: 'Şenol Dak', sjanger: 'forklart' }, 'kapak');
  assert.match(imzali.svg, /^<svg[^>]*><rect width="1200" height="675" fill="#e6eef6"\/>/);
  assert.equal(imzali.katmanlar.length, 4); // etiket, logo, başlık, yazar adı
  const haber = await fjordKart({ tittel: 'Hver fjerde budsjettkrone hentes fra oljefondet' }, 'kapak');
  assert.match(haber.svg, /^<svg[^>]*><rect width="1200" height="675" fill="#0d3557"\/>/);
  assert.equal(haber.katmanlar.length, 2);
  const png = await kapakCiz(fjordKart({ tittel: 'Styringsrenten – kjøpekraften øker', forfatter: 'Şenol Dak', sjanger: 'forklart' }, 'story'));
  assert.equal((await sharp(png).metadata()).height, 1920);
});

test('kursgraf ve tallkort Fjord: 1200×675 PNG, yazılar katman (denetimli yazı tipi), ▲ üçgen olarak çizilir', async () => {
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

test('fjordKart kapak: kategori sol üstte, tarih sağ altta (Oslo günü); imzalıda kategori yok, sosyal kartta tarih yok', async () => {
  assert.equal(kapakTarihi('2026-12-03T23:30:00Z'), '4. DESEMBER 2026');
  assert.equal(kapakTarihi('yok'), null);
  const roller = (k) => k.canli.parcalar.filter((p) => p.input).map((p) => p.rol);
  const m = { tittel: 'Togstreiken er over', kategori: 'Økonomi', dato: '2026-12-04T10:00:00+01:00' };
  const kapak = await fjordKart(m, 'kapak');
  assert.deepEqual(roller(kapak).sort(), ['ana', 'kategori', 'logo', 'tarih']);
  const tarih = kapak.canli.parcalar.find((p) => p.rol === 'tarih');
  assert.ok(tarih.left > 600 && tarih.top > 560);
  assert.ok(!roller(await fjordKart(m, 'post')).includes('tarih'));
  assert.ok(!roller(await fjordKart({ ...m, forfatter: 'Şenol Dak', sjanger: 'forklart' }, 'kapak')).includes('kategori'));
});
