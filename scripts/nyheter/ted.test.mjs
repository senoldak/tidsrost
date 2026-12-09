import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CPV_GRUPPER, cpvOmrade } from './kilder/cpv-nb.mjs';

test('CPV: alle 45 hovedgrupper har navn', () => {
  assert.equal(Object.keys(CPV_GRUPPER).length, 45);
  for (const v of Object.values(CPV_GRUPPER)) assert.ok(v.trim().length > 2);
});

test('CPV: kode slås opp på de to første sifrene', () => {
  assert.equal(cpvOmrade('45233120'), CPV_GRUPPER['45']);
  assert.equal(cpvOmrade('99999999'), 'Annet');
  assert.equal(cpvOmrade(undefined), 'Annet');
});
