import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMyffbadThresholds } from '../lib/myffbadThresholds.ts';
import { parseBadmaniaThresholds } from '../lib/badmaniaThresholds.ts';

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

const badmaniaTable = `<table><thead><tr>
  <th>Série</th><th>Simple hommes</th><th>Double hommes</th>
  <th>Simple dames</th><th>Double dames</th><th>Double mixte</th>
  </tr></thead><tbody>
  <tr><td>P10</td><td>600</td><td>620</td><td>610</td><td>630</td><td>640</td></tr>
  <tr><td>P11</td><td>500</td><td>520</td><td>510</td><td>530</td><td>540</td></tr>
  <tr><td>P12</td><td>400</td><td>400</td><td>400</td><td>400</td><td>400</td></tr>
  </tbody></table>`;

test('extrait les seuils Badmania pour chaque catégorie et le mixte commun', () => {
  assert.deepEqual(parseBadmaniaThresholds(badmaniaTable, 'men', ranks), {
    simple: { P12: 400, P11: 500, P10: 600 },
    double: { P12: 400, P11: 520, P10: 620 },
    mixte: { P12: 400, P11: 540, P10: 640 },
  });
  assert.deepEqual(parseBadmaniaThresholds(badmaniaTable, 'women', ranks), {
    simple: { P12: 400, P11: 510, P10: 610 },
    double: { P12: 400, P11: 530, P10: 630 },
    mixte: { P12: 400, P11: 540, P10: 640 },
  });
});

test('refuse un tableau Badmania incomplet, ambigu ou incohérent', () => {
  assert.throws(() => parseBadmaniaThresholds(badmaniaTable.replace('<td>P11</td>', '<td>inconnu</td>'), 'men', ranks));
  assert.throws(() => parseBadmaniaThresholds(badmaniaTable + badmaniaTable, 'men', ranks));
  assert.throws(() => parseBadmaniaThresholds(badmaniaTable.replace('<td>600</td>', '<td>450</td>'), 'men', ranks));
  assert.throws(() => parseBadmaniaThresholds(badmaniaTable.replace('<td>630</td>', '<td>?</td>'), 'women', ranks));
  assert.throws(() => parseBadmaniaThresholds(badmaniaTable.replace('Simple hommes', 'Simple dames'), 'men', ranks));
  assert.throws(() => parseBadmaniaThresholds(badmaniaTable.replace('<td>P10</td>', '<td>P11</td>'), 'men', ranks));
});
