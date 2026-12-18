import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMyffbadThresholds } from '../lib/myffbadThresholds.ts';

const ranks = ['P12', 'P11', 'P10'];
const row = (rank, base) => ({
  SubLevel: rank,
  MenSingleRate: String(base),
  WomenSingleRate: String(base + 1),
  MenDoubleRate: String(base + 2),
  WomenDoubleRate: String(base + 3),
  MenMixteRate: String(base + 4),
  WomenMixteRate: String(base + 4),
});
const htmlFor = levels => JSON.stringify(`"rankingLevels":${JSON.stringify(levels)}`);

test('extrait les seuils des trois disciplines pour la catégorie choisie', () => {
  const html = htmlFor([row('P10', 600), row('P12', 400), row('P11', 500)]);
  assert.deepEqual(parseMyffbadThresholds(html, 'women', ranks), {
    simple: { P12: 401, P11: 501, P10: 601 },
    double: { P12: 403, P11: 503, P10: 603 },
    mixte: { P12: 404, P11: 504, P10: 604 },
  });
  assert.equal(parseMyffbadThresholds(html, 'men', ranks).simple.P10, 600);
});

test('refuse une réponse incomplète, ambiguë ou incohérente', () => {
  assert.throws(() => parseMyffbadThresholds('indisponible', 'men', ranks));
  assert.throws(() => parseMyffbadThresholds(htmlFor([row('P12', 400)]), 'men', ranks));
  assert.throws(() => parseMyffbadThresholds(htmlFor([row('P12', 400), row('P11', 500), row('P11', 500), row('P10', 600)]), 'men', ranks));
  assert.throws(() => parseMyffbadThresholds(htmlFor([row('P12', 400), row('P11', 500), row('P10', 450)]), 'men', ranks));
  assert.throws(() => parseMyffbadThresholds(htmlFor([row('P12', 400), { ...row('P11', 500), MenDoubleRate: null }, row('P10', 600)]), 'men', ranks));
});
