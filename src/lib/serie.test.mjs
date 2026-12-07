import test from 'node:test';
import assert from 'node:assert/strict';
import { DIZI_KIMLIK, serieSkjema, serieSaker, serieToplam } from './serie.mjs';

const sak = (id, dizi, gun = 1, ekstra = {}) => ({ id, data: { date: new Date(`2027-01-${String(gun).padStart(2, '0')}T08:00:00Z`), draft: false, dizi, ...ekstra } });
const NA = new Date('2027-02-01T00:00:00Z');

test('serieSaker: saken uten serie gir tom liste', () => {
  assert.deepEqual(serieSaker(sak('a'), [sak('b', { kimlik: 'x', sira: 1 })], NA), []);
});

test('serieSaker: samme serie i delrekkefølge, andre serier utelatt', () => {
  const b1 = sak('b1', { kimlik: 'is', sira: 1 }, 5);
  const b3 = sak('b3', { kimlik: 'is', sira: 3 }, 2);
  const b2 = sak('b2', { kimlik: 'is', sira: 2 }, 9);
  const annen = sak('z', { kimlik: 'annen', sira: 1 });
  assert.deepEqual(serieSaker(b2, [b3, annen, b2, b1], NA).map((p) => p.id), ['b1', 'b2', 'b3']);
});

test('serieSaker: utkast og fremtidsdaterte deler vises ikke, selve saken blir stående', () => {
  const b1 = sak('b1', { kimlik: 'is', sira: 1 });
  const utkast = sak('b3', { kimlik: 'is', sira: 3 }, 2, { draft: true });
  const fremtid = sak('b4', { kimlik: 'is', sira: 4 }, 2);
  fremtid.data.date = new Date('2027-03-01T00:00:00Z');
  const b2 = sak('b2', { kimlik: 'is', sira: 2 });
  assert.deepEqual(serieSaker(b2, [b1, utkast, fremtid], NA).map((p) => p.id), ['b1', 'b2']);
});

test('serieToplam: planlagt total, men aldri færre enn kjente deler', () => {
  const tre = [1, 2, 3].map((n) => sak(`s${n}`, { kimlik: 'is', sira: n }));
  assert.equal(serieToplam({ toplam: 5 }, tre), 5);
  assert.equal(serieToplam({ toplam: 2 }, tre), 3);
  assert.equal(serieToplam({}, tre), 3);
});

test('DIZI_KIMLIK og serieSkjema: skjemaet kjeden skriver, toplam valgfri', () => {
  assert.equal(DIZI_KIMLIK.test('arbeidslivets-fremtid-2027'), true);
  assert.equal(DIZI_KIMLIK.test('Arbeid og liv'), false);
  assert.equal(DIZI_KIMLIK.test('-x'), false);
  const bra = { kimlik: 'x-1', ad: 'Tre', sira: 1, toplam: 3 };
  assert.equal(serieSkjema.safeParse(bra).success, true);
  const { toplam, ...uten } = bra;
  assert.equal(serieSkjema.safeParse(uten).success, true);
  for (const darlig of [{ kimlik: 'X 1' }, { ad: 'ab' }, { sira: 0 }, { sira: 1.5 }, { toplam: 0 }]) {
    assert.equal(serieSkjema.safeParse({ ...bra, ...darlig }).success, false);
  }
});
