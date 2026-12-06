import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KI_LENKER, kiLenkerFor } from './ki-lenker.mjs';

test('KI-sak får to lenker', () =>
  assert.deepEqual(
    kiLenkerFor({ title: 'Nkom får nytt ansvar etter KI-forordningen', description: '', body: '' }).map((l) => l.url),
    ['/ki-loven/', '/kunstig-intelligens-i-norge/'],
  ));

test('KI i brødteksten to ganger holder', () =>
  assert.equal(kiLenkerFor({ title: 'Ny rapport', description: '', body: 'Om kunstig intelligens.\n\nMer om kunstig intelligens.' }).length, 2));

test('annen sak får ingen', () => assert.deepEqual(kiLenkerFor({ title: 'Styringsrenten holdes uendret', description: '', body: '' }), []));

test('manglende felt gir ingen lenker', () => assert.deepEqual(kiLenkerFor({}), []));

test('lenketekstene', () =>
  assert.deepEqual(KI_LENKER.map((l) => l.navn), ['KI-loven og KI-forordningen: dette vet vi', 'Kunstig intelligens i Norge: tall fra SSB']));
