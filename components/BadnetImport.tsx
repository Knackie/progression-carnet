'use client';

import { useState } from 'react';
import { authFetch } from '@/lib/authFetch';
import { validateSetScores } from '@/lib/badmintonScore';
import { badnetEventId } from '@/lib/badnetUrl';
import type { BadnetMatch } from '@/lib/badnet';

interface Props {
  onClose: () => void;
  onImported: () => void;
}

interface SearchResult {
  tournament: string;
  player: string;
  matches: BadnetMatch[];
  skipped: number;
  imported: string[];
}

interface PlayerCandidate {
  id: string;
  name: string;
  club: string;
}

export default function BadnetImport({ onClose, onImported }: Props) {
  const [url, setUrl] = useState('');
  const [playerQuery, setPlayerQuery] = useState('');
  const [players, setPlayers] = useState<PlayerCandidate[] | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [imported, setImported] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadPlayersOrMatches = async (event: string, query: string, playerId?: string) => {
    setBusy(true);
    setError('');
    setMessage('');
    setResult(null);
    try {
      const identity = /^\d{8}$/.test(query) ? { licence: query } : { name: query, ...(playerId ? { playerId } : {}) };
      const badnetResponse = await authFetch('/api/badnet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, ...identity }),
      });
      const data = await badnetResponse.json();
      if (!badnetResponse.ok) throw new Error(data.error || 'Erreur de chargement BadNet.');
      if ('players' in data) {
        setPlayers(data.players);
        return;
      }
      const found: SearchResult = data;
      const ids = new Set(found.imported);
      setPlayers(null);
      setImported(ids);
      setSelected(new Set(found.matches.filter(match => !ids.has(match.id)).map(match => match.id)));
      setResult(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement.');
    } finally {
      setBusy(false);
    }
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    const event = badnetEventId(url);
    const query = playerQuery.trim();
    if (!event || (!/^\d{8}$/.test(query) && !/[\p{L}]{2}/u.test(query.normalize('NFC')))) {
      setError('Saisissez un lien de tournoi BadNet et un nom ou une licence à 8 chiffres.');
      return;
    }
    setPlayers(null);
    await loadPlayersOrMatches(event, query);
  };

  const importMatches = async () => {
    if (!result || selected.size === 0) return;
    setBusy(true);
    setError('');
    setMessage('');
    let saved = 0;
    try {
      for (const match of result.matches.filter(item => selected.has(item.id))) {
        const valid = validateSetScores(match.sets);
        const scoreText = match.sets.map(([me, opponent]) => `${me}-${opponent}`).join(' ');
        const response = await authFetch('/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sport: 'badminton', entry_type: 'match', date: match.date,
            discipline: match.discipline, match_result: match.result,
            points_delta: match.pointsDelta,
            set_scores: valid.error ? null : valid.sets,
            opponent_name: match.opponents,
            notes: `🏆 ${result.tournament} — ${match.round}\nScore : ${scoreText}`,
            badnet_match_id: match.id,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          if (response.status === 409) {
            setImported(previous => new Set(previous).add(match.id));
            setSelected(previous => { const next = new Set(previous); next.delete(match.id); return next; });
          }
          throw new Error(data.error || 'Erreur lors de l’import.');
        }
        saved++;
        setImported(previous => new Set(previous).add(match.id));
        setSelected(previous => { const next = new Set(previous); next.delete(match.id); return next; });
      }
      setMessage(`${saved} match${saved > 1 ? 's' : ''} ajouté${saved > 1 ? 's' : ''} au carnet.`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Erreur lors de l’import.';
      setError(saved ? `${saved} match(s) ajouté(s). ${reason}` : reason);
    } finally {
      if (saved) onImported();
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="badnet-title" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-800 p-5 sm:p-8 shadow-xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id="badnet-title" className="text-xl font-black text-gray-900 dark:text-white">🏸 Importer des matchs BadNet</h2>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer" className="text-gray-600 dark:text-gray-200 text-xl disabled:opacity-50">✕</button>
        </div>
        <form onSubmit={search} className="space-y-3">
          <label className="block text-sm font-bold text-gray-700 dark:text-gray-200">
            Lien ou message partagé depuis eBad
            <input value={url} onChange={e => { setUrl(e.target.value); setPlayers(null); setResult(null); }} type="text" required disabled={busy}
              placeholder="Collez le lien ou le message du tournoi"
              className="mt-1 w-full rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-gray-900" />
          </label>
          <label className="block text-sm font-bold text-gray-700 dark:text-gray-200">
            Nom et prénom ou numéro de licence
            <input value={playerQuery} onChange={e => { setPlayerQuery(e.target.value); setPlayers(null); setResult(null); }} maxLength={100} required disabled={busy}
              placeholder="Ex. Dupont Camille ou licence à 8 chiffres" className="mt-1 w-full rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-gray-900" />
          </label>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Collez le message partagé depuis eBad, ou retrouvez votre tournoi sur{' '}
            <a href="https://badnet.fr/" target="_blank" rel="noopener noreferrer" className="underline">BadNet</a>
            {' '}et copiez son lien ici. Aucun mot de passe BadNet n’est nécessaire.
          </p>
          <button type="submit" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-50">
            {busy ? 'Chargement...' : 'Charger les matchs'}
          </button>
        </form>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-800">{error}</p>}
        {message && <p role="status" className="mt-4 rounded-lg bg-green-100 p-3 text-green-800">{message}</p>}
        {players && (
          <div className="mt-5 space-y-2">
            <p className="font-bold text-gray-900 dark:text-white">Choisissez votre fiche :</p>
            {players.map(player => (
              <button key={player.id} type="button" disabled={busy}
                onClick={() => {
                  const event = badnetEventId(url);
                  if (event) void loadPlayersOrMatches(event, playerQuery.trim(), player.id);
                }}
                className="block w-full rounded-lg border border-gray-300 p-3 text-left text-gray-900 hover:bg-gray-100 disabled:opacity-50 dark:text-white dark:hover:bg-gray-700">
                <strong>{player.name}</strong>{player.club && <span> · {player.club}</span>}
              </button>
            ))}
          </div>
        )}
        {result && (
          <div className="mt-5 space-y-3">
            <p className="font-bold text-gray-900 dark:text-white">{result.tournament} · {result.player}</p>
            <p className="text-sm text-gray-600 dark:text-gray-300">Vérifiez les matchs avant de les ajouter. Les matchs déjà importés sont indiqués.</p>
            <p className="text-sm text-gray-600 dark:text-gray-300">Les points affichés sont ceux indiqués par BadNet ; vérifiez leur validation officielle.</p>
            <p className="text-sm text-gray-600 dark:text-gray-300">Les matchs déjà importés ne sont pas modifiés : éditez-les pour ajouter leurs points.</p>
            {result.skipped > 0 && <p className="text-sm text-amber-700 dark:text-amber-300">{result.skipped} match(s) non importable(s) : score ou date indisponible, forfait ou format non reconnu.</p>}
            {result.matches.length === 0 && <p className="text-gray-700 dark:text-gray-200">Aucun match terminé importable trouvé.</p>}
            {result.matches.map(match => (
              <label key={match.id} className="flex gap-3 rounded-lg border border-gray-300 p-3 text-sm text-gray-800 dark:text-gray-100">
                <input type="checkbox" checked={selected.has(match.id)} disabled={busy || imported.has(match.id)}
                  onChange={e => setSelected(previous => {
                    const next = new Set(previous);
                    if (e.target.checked) next.add(match.id); else next.delete(match.id);
                    return next;
                  })} />
                <span>
                  <strong>{match.date} · {match.discipline} · {match.result === 'win' ? 'Victoire' : 'Défaite'}</strong>
                  <br />{match.round} · contre {match.opponents}
                  <br />{match.sets.map(([me, opponent]) => `${me}-${opponent}`).join(' · ')}
                  <br />{match.pointsDelta == null ? 'Points non disponibles sur BadNet' : `${match.pointsDelta > 0 ? '+' : ''}${match.pointsDelta} points BadNet`}
                  {imported.has(match.id) && <span className="ml-2 font-semibold text-green-700 dark:text-green-300">Déjà importé</span>}
                </span>
              </label>
            ))}
            <button type="button" onClick={importMatches} disabled={busy || selected.size === 0}
              className="rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-50">
              Ajouter {selected.size} match{selected.size > 1 ? 's' : ''}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
