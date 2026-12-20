import { Chess } from 'chess.js';

export const MAX_PGN_LENGTH = 100_000;

export function readChessGame(pgn: string): Chess {
  if (!pgn.trim() || pgn.length > MAX_PGN_LENGTH) {
    throw new Error('Le PGN doit contenir une partie de moins de 100 000 caractères.');
  }
  const game = new Chess();
  try {
    game.loadPgn(pgn);
  } catch {
    throw new Error('PGN invalide : vérifiez la notation et les coups.');
  }
  if (!game.history().length) throw new Error('La partie ne contient aucun coup.');
  return game;
}

export function positionAt(game: Chess, ply: number): Chess {
  const moves = game.history({ verbose: true });
  if (!Number.isInteger(ply) || ply < 0 || ply > moves.length) throw new Error('Position invalide.');
  return new Chess(ply === 0 ? moves[0]?.before ?? game.fen() : moves[ply - 1].after);
}
