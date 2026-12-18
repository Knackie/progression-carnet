import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCopiedThresholds, parseMyffbadThresholds } from '../lib/myffbadThresholds.ts';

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

test('extrait les trois seuils du tableau copié sans confondre les nombres de joueurs', () => {
  const table = `Classement Pourcentage Nombre de classés Seuil simple actuel Seuil double actuel Seuil mixte actuel
P10\t45.0%\t20000\t\n600.00\n19999\t\n620.00\n20001\t\n640.00\n19000
P11\t70.0%\t30000\t\n500.00\n29999\t\n520.00\n30001\t\n540.00\n29000
P12\t100.0%\t40000\t\n400.00\n-\t\n400.00\n-\t\n400.00\n-`;
  assert.deepEqual(parseCopiedThresholds(table, ranks), {
    simple: { P12: 400, P11: 500, P10: 600 },
    double: { P12: 400, P11: 520, P10: 620 },
    mixte: { P12: 400, P11: 540, P10: 640 },
  });
  assert.throws(() => parseCopiedThresholds(table.replace('P11', 'Manquant'), ranks));
  assert.throws(() => parseCopiedThresholds(`${table}\n${table}`, ranks));
  assert.throws(() => parseCopiedThresholds(table.replace('600.00', '450.00'), ranks));
});
