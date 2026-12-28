import test from 'node:test';
import assert from 'node:assert/strict';
import { solKenar } from './ipucu.mjs';

test('ipucu kutusu ekranın dışına çıkmaz', () => {
  assert.equal(solKenar(200, 100, 400), 150);
  assert.equal(solKenar(5, 100, 400), 8);
  assert.equal(solKenar(395, 100, 400), 292);
  assert.equal(solKenar(100, 500, 390), 8);
});
