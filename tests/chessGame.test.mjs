import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess } from 'chess.js';
import { positionAt, readChessGame } from '../lib/chessGame.ts';

test('importe et rejoue les coups sans modifier la partie', () => {
  const game = readChessGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *');
  const before = game.fen();
  assert.equal(positionAt(game, 0).get('e2')?.type, 'p');
  assert.equal(positionAt(game, 1).get('e4')?.type, 'p');
  assert.equal(positionAt(game, 4).get('c6')?.type, 'n');
  assert.equal(positionAt(game, 6).fen(), before);
  assert.equal(game.fen(), before);
  assert.throws(() => positionAt(game, 7), /Position invalide/);
});

test('respecte la position initiale FEN dans le PGN', () => {
  const game = readChessGame('[SetUp "1"]\n[FEN "4k3/P7/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. a8=N+ Kf7 *');
  assert.equal(positionAt(game, 0).get('a7')?.type, 'p');
  assert.equal(positionAt(game, 1).get('a8')?.type, 'n');
  assert.equal(positionAt(game, 2).get('f7')?.type, 'k');
  game.undo();
  game.undo();
  assert.equal(positionAt(game, 0).get('a7')?.type, 'p');
  assert.equal(positionAt(game, 0).get('e8')?.type, 'k');
});

test('refuse les parties vides ou les coups illégaux', () => {
  assert.throws(() => readChessGame(''), /PGN/);
  assert.throws(() => readChessGame('[Event "Test"]\n\n*'), /aucun coup/);
  assert.throws(() => readChessGame('1. e4 e5 2. e5'), /PGN invalide/);
  assert.equal(positionAt(new Chess(), 0).fen(), new Chess().fen());
});
