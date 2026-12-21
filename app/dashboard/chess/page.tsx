'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Chess, SQUARES, type PieceSymbol, type Square } from 'chess.js';
import { authFetch } from '@/lib/authFetch';
import { MAX_PGN_LENGTH, positionAt, readChessGame } from '@/lib/chessGame';
import ChessPiece from '@/components/ChessPiece';
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RotateCw } from 'lucide-react';

type SavedGame = { id: string; title: string; pgn: string; created_at: string; updated_at: string };
type Promotion = { from: Square; to: Square };

const pieceNames: Record<PieceSymbol, string> = { k: 'roi', q: 'dame', r: 'tour', b: 'fou', n: 'cavalier', p: 'pion' };
const button = 'rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed';
const navigationButton = 'flex h-11 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition hover:bg-indigo-100 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-35 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600';

function copyGame(game: Chess): Chess {
  if (!game.history().length) return new Chess(game.fen());
  const copy = new Chess();
  copy.loadPgn(game.pgn());
  return copy;
}

export default function ChessPage() {
  const [game, setGame] = useState(() => new Chess());
  const [ply, setPly] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [title, setTitle] = useState('');
  const [pgnText, setPgnText] = useState('');
  const [games, setGames] = useState<SavedGame[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const moves = useMemo(() => game.history({ verbose: true }), [game]);
  const position = useMemo(() => positionAt(game, ply), [game, ply]);
  const dirty = savedSnapshot !== JSON.stringify([title, game.pgn()]) && (moves.length > 0 || title.trim().length > 0);
  const legalMoves = selected ? position.moves({ square: selected, verbose: true }) : [];

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await authFetch('/api/chess-games');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossible de charger les parties.');
        if (active) setGames(data.games);
      } catch (err) {
        if (active) {
          setLoadFailed(true);
          setError(err instanceof Error ? err.message : 'Impossible de charger les parties.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function warnUnsaved(event: BeforeUnloadEvent) {
      if (dirty) event.preventDefault();
    }
    window.addEventListener('beforeunload', warnUnsaved);
    return () => window.removeEventListener('beforeunload', warnUnsaved);
  }, [dirty]);

  function canDiscard() {
    return !dirty || window.confirm('Les modifications non enregistrées seront perdues. Continuer ?');
  }

  function openGame(next: Chess, nextTitle: string, saved?: SavedGame) {
    setGame(next);
    setPly(next.history().length);
    setTitle(nextTitle);
    setId(saved?.id ?? null);
    setSavedSnapshot(saved ? JSON.stringify([nextTitle, next.pgn()]) : '');
    setSelected(null);
    setPromotion(null);
    setError('');
    setMessage('');
  }

  function play(from: Square, to: Square, promotionPiece?: PieceSymbol) {
    const next = copyGame(game);
    try {
      next.move({ from, to, ...(promotionPiece ? { promotion: promotionPiece } : {}) });
      if (next.getHeaders().Result) next.setHeader('Result', '*');
      setGame(next);
      setPly(next.history().length);
      setSelected(null);
      setPromotion(null);
      setError('');
      setMessage('');
    } catch {
      setError('Ce coup n’est pas autorisé.');
    }
  }

  function selectSquare(square: Square) {
    if (busy || promotion) return;
    if (ply !== moves.length) {
      setError('Revenez à la fin de la partie pour ajouter un coup.');
      return;
    }
    const piece = position.get(square);
    if (selected === square) { setSelected(null); return; }
    const candidates = legalMoves.filter(move => move.to === square);
    if (selected && candidates.length) {
      if (candidates.some(move => move.promotion)) setPromotion({ from: selected, to: square });
      else play(selected, square);
    } else {
      setSelected(piece?.color === position.turn() ? square : null);
    }
  }

  function navigate(next: number) {
    setPly(next);
    setSelected(null);
    setPromotion(null);
    setError('');
  }

  function importPgn() {
    try {
      const imported = readChessGame(pgnText);
      if (!canDiscard()) return;
      openGame(imported, 'Partie importée');
      setPgnText('');
      setMessage('Partie importée. Enregistrez-la pour la retrouver.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PGN invalide.');
    }
  }

  async function saveGame() {
    setError('');
    setMessage('');
    if (!title.trim() || title.trim().length > 120) { setError('Indiquez un titre de 1 à 120 caractères.'); return; }
    if (!moves.length) { setError('Ajoutez au moins un coup avant d’enregistrer.'); return; }
    setBusy(true);
    try {
      const response = await authFetch('/api/chess-games', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, title: title.trim(), pgn: game.pgn() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossible d’enregistrer la partie.');
      const saved: SavedGame = data.game;
      setGames(current => [saved, ...current.filter(item => item.id !== saved.id)]);
      setId(saved.id);
      setTitle(saved.title);
      setSavedSnapshot(JSON.stringify([saved.title, game.pgn()]));
      setMessage('Partie enregistrée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer la partie.');
    } finally { setBusy(false); }
  }

  async function deleteGame(saved: SavedGame) {
    if (!window.confirm(`Supprimer « ${saved.title} » ?`)) return;
    if (saved.id === id && dirty && !canDiscard()) return;
    setBusy(true);
    setError('');
    try {
      const response = await authFetch(`/api/chess-games?id=${encodeURIComponent(saved.id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossible de supprimer la partie.');
      setGames(current => current.filter(item => item.id !== saved.id));
      if (saved.id === id) openGame(new Chess(), '');
      setMessage('Partie supprimée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer la partie.');
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 dark:from-gray-950 dark:to-blue-950 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard" onClick={event => { if (!canDiscard()) event.preventDefault(); }} className="font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">← Tableau de bord</Link>
        <h1 className="mt-5 text-3xl font-black text-gray-900 dark:text-white">♟️ Mes parties d’échecs</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">Rejouez vos parties, saisissez les coups ou importez un PGN.</p>
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <section aria-label="Échiquier" className="min-w-0 rounded-2xl bg-white p-3 shadow-lg dark:bg-gray-800 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div aria-live="polite">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Coup {ply} / {moves.length}</p>
                <p className="mt-1 flex items-center gap-2 font-semibold text-gray-800 dark:text-gray-100">
                  <span aria-hidden="true" className={`h-3 w-3 rounded-full border ${position.turn() === 'w' ? 'border-slate-400 bg-white' : 'border-slate-500 bg-slate-800'}`} />
                  {position.turn() === 'w' ? 'Aux blancs' : 'Aux noirs'}{position.isCheck() ? ' · Échec' : ''}
                </p>
              </div>
              <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700" onClick={() => setFlipped(!flipped)}>
                <RotateCw aria-hidden="true" size={16} /> Retourner
              </button>
            </div>
            <div className="rounded-xl bg-[#344d47] p-1.5 shadow-[0_8px_20px_rgba(23,45,38,0.22)] sm:p-2">
            <div className="grid aspect-square w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-md" role="group" aria-label="Échiquier">
              {(flipped ? [...SQUARES].reverse() : SQUARES).map((square, index) => {
                const piece = position.get(square);
                const dark = (square.charCodeAt(0) - 97 + Number(square[1])) % 2 === 1;
                const isLegal = legalMoves.some(move => move.to === square);
                const lastMove = ply > 0 ? moves[ply - 1] : null;
                const isLastMove = lastMove?.from === square || lastMove?.to === square;
                return (
                  <button key={square} type="button" onClick={() => selectSquare(square)} disabled={busy}
                    aria-label={`${square}, ${piece ? `${pieceNames[piece.type]} ${piece.color === 'w' ? 'blanc' : 'noir'}` : 'case vide'}${isLegal ? ', coup possible' : ''}`}
                    aria-pressed={selected === square}
                    className={`relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-700 ${dark ? 'bg-[#76968a]' : 'bg-[#eceddb]'} ${selected === square ? 'ring-4 ring-inset ring-amber-400' : ''}`}>
                    {isLastMove && <span aria-hidden="true" className="absolute inset-0 bg-amber-300/35" />}
                    {isLegal && (piece
                      ? <span aria-hidden="true" className="absolute inset-0 rounded-full border-[5px] border-slate-800/25" />
                      : <span aria-hidden="true" className="absolute h-[25%] w-[25%] rounded-full bg-slate-800/30" />)}
                    {piece && <ChessPiece color={piece.color} type={piece.type} />}
                    {index % 8 === 0 && <span aria-hidden="true" className={`absolute left-1 top-0.5 text-[10px] font-bold leading-none sm:text-xs ${dark ? 'text-[#eef2df]' : 'text-[#527367]'}`}>{square[1]}</span>}
                    {index >= 56 && <span aria-hidden="true" className={`absolute bottom-0.5 right-1 text-[10px] font-bold leading-none sm:text-xs ${dark ? 'text-[#eef2df]' : 'text-[#527367]'}`}>{square[0]}</span>}
                  </button>
                );
              })}
            </div>
            </div>
            {promotion && (
              <div role="group" aria-label="Choisir la promotion" className="mt-3 flex flex-wrap items-center gap-2 dark:text-white">
                <span>Promotion :</span>
                {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map(piece => (
                  <button key={piece} type="button" className={button} onClick={() => play(promotion.from, promotion.to, piece)}>{pieceNames[piece]}</button>
                ))}
                <button type="button" className="underline" onClick={() => setPromotion(null)}>Annuler</button>
              </div>
            )}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className={navigationButton} onClick={() => navigate(0)} disabled={ply === 0} aria-label="Début"><ChevronsLeft aria-hidden="true" size={20} /></button>
              <button type="button" className={navigationButton} onClick={() => navigate(ply - 1)} disabled={ply === 0} aria-label="Coup précédent"><ChevronLeft aria-hidden="true" size={20} /></button>
              <button type="button" className={navigationButton} onClick={() => navigate(ply + 1)} disabled={ply === moves.length} aria-label="Coup suivant"><ChevronRight aria-hidden="true" size={20} /></button>
              <button type="button" className={navigationButton} onClick={() => navigate(moves.length)} disabled={ply === moves.length} aria-label="Fin"><ChevronsRight aria-hidden="true" size={20} /></button>
            </div>
            <p className="mt-3 text-center text-sm text-gray-600 dark:text-gray-300">Touchez une pièce puis sa destination. Pour ajouter un coup, placez-vous à la fin.</p>
            {moves.length > 0 && <div className="mt-3 max-h-32 overflow-auto text-sm text-gray-700 dark:text-gray-200" aria-label="Coups">
              {moves.map((move, index) => <button key={index} type="button" className={`mr-1 rounded px-1.5 py-1 ${ply === index + 1 ? 'bg-indigo-600 text-white' : 'hover:bg-indigo-100 dark:hover:bg-gray-700'}`} onClick={() => navigate(index + 1)}>{move.color === 'w' ? `${move.before.split(' ')[5]}. ` : index === 0 ? `${move.before.split(' ')[5]}... ` : ''}{move.san}</button>)}
            </div>}
            <button type="button" className="mt-3 text-sm font-semibold text-indigo-700 underline dark:text-indigo-300" disabled={!moves.length || busy}
              onClick={() => { const next = copyGame(game); next.undo(); if (next.getHeaders().Result) next.setHeader('Result', '*'); setGame(next); setPly(next.history().length); setSelected(null); setPromotion(null); }}>
              Supprimer le dernier coup
            </button>
          </section>

          <div className="space-y-5">
            {(error || message) && <p role={error ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm font-semibold ${error ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>{error || message}</p>}
            <section className="rounded-2xl bg-white p-5 shadow-lg dark:bg-gray-800">
              <label htmlFor="chess-title" className="font-bold text-gray-800 dark:text-white">Nom de la partie</label>
              <input id="chess-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} disabled={busy} placeholder="Ex. Tournoi du dimanche" className="mt-2 w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-900" />
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={button} onClick={saveGame} disabled={busy || loading}>💾 Enregistrer</button>
                <button type="button" className="rounded-lg border px-4 py-2 font-semibold dark:text-white" disabled={busy} onClick={() => { if (canDiscard()) openGame(new Chess(), ''); }}>Nouvelle partie</button>
              </div>
              {dirty && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Modifications non enregistrées.</p>}
            </section>
            <section className="rounded-2xl bg-white p-5 shadow-lg dark:bg-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Importer un PGN</h2>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Collez une partie ou choisissez un fichier PGN. Seule la ligne principale est rejouée.</p>
              <textarea aria-label="Texte PGN" value={pgnText} maxLength={MAX_PGN_LENGTH} onChange={event => setPgnText(event.target.value)} rows={4} className="mt-3 w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-900" placeholder="1. e4 e5 2. Nf3 ..." />
              <input aria-label="Fichier PGN" type="file" accept=".pgn,text/plain" className="mt-2 block w-full text-sm dark:text-gray-200" onChange={async event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                if (file.size > MAX_PGN_LENGTH) { setError('Le fichier PGN est trop volumineux (100 Ko maximum).'); return; }
                try { setPgnText(await file.text()); setError(''); } catch { setError('Impossible de lire le fichier PGN.'); }
              }} />
              <button type="button" className={`${button} mt-3`} disabled={busy || !pgnText.trim()} onClick={importPgn}>Importer la partie</button>
            </section>
            <section className="rounded-2xl bg-white p-5 shadow-lg dark:bg-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Parties enregistrées</h2>
              {loading ? <p className="mt-3 dark:text-gray-300">Chargement…</p> : loadFailed ? <p className="mt-3 text-sm text-red-700 dark:text-red-300">Chargement impossible. Actualisez la page pour réessayer.</p> : games.length === 0 ? <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">Aucune partie enregistrée.</p> : (
                <ul className="mt-3 space-y-3">{games.map(saved => <li key={saved.id} className="flex items-center justify-between gap-2">
                  <button type="button" disabled={busy} className="min-w-0 truncate text-left font-semibold text-indigo-700 underline dark:text-indigo-300" onClick={() => {
                    if (!canDiscard()) return;
                    try { openGame(readChessGame(saved.pgn), saved.title, saved); } catch (err) { setError(err instanceof Error ? err.message : 'Partie invalide.'); }
                  }}>{saved.title}</button>
                  <button type="button" disabled={busy} className="text-sm font-semibold text-red-700 dark:text-red-300" onClick={() => deleteGame(saved)}>Supprimer</button>
                </li>)}</ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
