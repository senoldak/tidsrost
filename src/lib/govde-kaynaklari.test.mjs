import test from 'node:test';
import assert from 'node:assert/strict';
import { govdeKaynaklari } from './govde-kaynaklari.mjs';

test('govdeKaynaklari: son kaynak bölümündeki bağlantılar, kurum adı iki noktadan önce', () => {
  const govde = [
    'Giriş paragrafı [bir bağlantı](https://ornek.org/metin) içeriyor.',
    '',
    '## Nasıl hesapladık',
    '',
    'Yöntem.',
    '',
    '## Kaynaklar',
    '',
    '- [BLS: Revizyon tablosu](https://www.bls.gov/a.htm)',
    '- [Fed: Monetary Policy](https://www.federalreserve.gov/b.htm)',
    '- [Fed: Monetary Policy](https://www.federalreserve.gov/b.htm)',
    '- [Yalın ad](https://ornek.gov/c)',
  ].join('\r\n');
  assert.deepEqual(govdeKaynaklari(govde), [
    { ad: 'BLS', metin: 'BLS: Revizyon tablosu', url: 'https://www.bls.gov/a.htm' },
    { ad: 'Fed', metin: 'Fed: Monetary Policy', url: 'https://www.federalreserve.gov/b.htm' },
    { ad: 'Yalın ad', metin: 'Yalın ad', url: 'https://ornek.gov/c' },
  ]);
});

test('govdeKaynaklari: bölüm sonraki başlıkta biter; Sources ve Kilder de tanınır', () => {
  assert.deepEqual(govdeKaynaklari('## Sources\n- [OECD: Data](https://data.oecd.org/x)\n## Notes\n- [Dış](https://x.org)').map((k) => k.url), ['https://data.oecd.org/x']);
  assert.deepEqual(govdeKaynaklari('## Kilder\n\n- [SSB: Tabell 06752](https://www.ssb.no/statbank/table/06752)').map((k) => k.ad), ['SSB']);
});

test('govdeKaynaklari: bölüm yoksa, gövde boşsa ya da bağlantı http değilse boş', () => {
  assert.deepEqual(govdeKaynaklari('## Kaynağın kendisi\n- [a](https://a.org)'), []);
  assert.deepEqual(govdeKaynaklari(undefined), []);
  assert.deepEqual(govdeKaynaklari('## Kaynaklar\n- [iç](/haber/x/)\n- [posta](mailto:a@b.c)'), []);
});
