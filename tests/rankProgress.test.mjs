import assert from 'node:assert/strict';
import test from 'node:test';
import { pointValue, pointsCurve, pointsReferenceDate, rankProgress } from '../lib/rankProgress.ts';

test('les paliers ne sont atteints que lorsque leur seuil est renseigné et franchi', () => {
  const path = ['P10', 'D9', 'D8', 'D7'];
  assert.deepEqual(
    rankProgress(path, { D9: 889, D7: 1347 }, 889).map(stage => stage.reached),
    [true, true, false, false],
  );
  assert.deepEqual(
    rankProgress(path, { D9: 889, D7: 1347 }, 888).map(stage => stage.reached),
    [true, false, false, false],
  );
  assert.deepEqual(
    rankProgress(path, { D9: 889, D7: 1347 }, 1347).map(stage => stage.reached),
    [true, true, true, true],
  );
});

test('la courbe additionne les variations après la date de référence', () => {
  const result = pointsCurve(880, '2026-12-01', '2026-12-10', [
    { date: '2026-12-01', points_delta: 20 },
    { date: '2026-12-03', points_delta: 15 },
    { date: '2026-12-03', points_delta: -6 },
    { date: '2026-12-04', points_delta: null },
  ]);
  assert.equal(result.estimated, 889);
  assert.deepEqual(result.curve.map(point => point.value), [880, 889, 889]);
  assert.equal(result.hasDeltas, true);
});

test('reconstitue l’historique avant et le jour de la référence sans recompter les points', () => {
  const result = pointsCurve(530, '2026-12-18', '2026-12-20', [
    { date: '2026-12-18', points_delta: 24 },
    { date: '2026-12-16', points_delta: -10 },
    { date: '2026-12-19', points_delta: 5 },
  ], true);
  assert.deepEqual(result.curve, [
    { date: '2026-12-16', value: 516 },
    { date: '2026-12-16', value: 506 },
    { date: '2026-12-18', value: 530 },
    { date: '2026-12-19', value: 535 },
    { date: '2026-12-20', value: 535 },
  ]);
  assert.equal(result.estimated, 535);
});

test('un match le jour de référence affiche une courbe sans changer la cote actuelle', () => {
  const result = pointsCurve(530, '2026-12-18', '2026-12-18', [{ date: '2026-12-18', points_delta: 24 }], true);
  assert.deepEqual(result.curve.map(point => point.value), [506, 530]);
  assert.equal(result.estimated, 530);
  assert.equal(result.hasDeltas, true);
});

test('les nombres décimaux et les valeurs manquantes sont distingués', () => {
  assert.equal(pointValue(' 889,5 '), 889.5);
  assert.equal(pointValue(0), 0);
  assert.equal(pointValue(''), null);
  assert.equal(pointValue('invalide'), null);
});

test('modifier les paliers conserve la date de référence, modifier la cote la réinitialise', () => {
  assert.equal(pointsReferenceDate(880, 880, '2026-01-01', '2026-02-01', '2026-12-16'), '2026-01-01');
  assert.equal(pointsReferenceDate(880, 880, null, '2026-02-01', '2026-12-16'), '2026-02-01');
  assert.equal(pointsReferenceDate(900, 880, '2026-01-01', '2026-02-01', '2026-12-16'), '2026-12-16');
  assert.equal(pointsReferenceDate(null, 880, '2026-01-01', '2026-02-01', '2026-12-16'), undefined);
});
