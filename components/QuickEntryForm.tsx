'use client';

import { useState } from 'react';
import { Sport } from '@/lib/types';
import { BADMINTON_RANKING_GROUPS, CHESS_LEVELS } from '@/lib/rankings';
import { createEntry } from '@/lib/offlineEntries';
import { EMPTY_SETS, SetInput, matchWinner, parseSets } from '@/lib/badmintonScore';
import SetScoresInput, { DerivedResult } from './SetScoresInput';
import PointsDeltaInput, { parsePointsDelta } from './PointsDeltaInput';
import { exampleFor } from '@/lib/sportExamples';
import TournamentMatchesInput, { TournamentMatch, newTournamentMatch } from './TournamentMatchesInput';
import DisciplinePicker from './DisciplinePicker';
import SuggestInput from './SuggestInput';
import { useSuggestionLists } from '@/lib/suggestions';
import { Discipline } from '@/lib/disciplines';

// Envoyé seulement pour le double et le mixte : le simple reste la valeur par défaut,
// et l'enregistrement fonctionne ainsi même avant la mise à jour de la base.
const disciplineField = (discipline: Discipline) => (discipline === 'simple' ? {} : { discipline });

export interface EntryPrefill {
  sport?: Sport;
  date?: string;
  matchResult?: 'win' | 'loss' | 'draw';
  pointsDelta?: number;
  notes?: string;
}

interface QuickEntryFormProps {
  onEntryCreated?: () => void;
  prefill?: EntryPrefill | null;
}

type EntryType = 'match' | 'training' | 'tournament';

const SPORTS: { value: Sport; label: string; emoji: string }[] = [
  { value: 'badminton', label: 'Badminton', emoji: '🏸' },
  { value: 'chess', label: 'Échecs', emoji: '♟️' },
];

export default function QuickEntryForm({ onEntryCreated, prefill }: QuickEntryFormProps) {
  // A prefill (from the points calculator) opens the form directly as a badminton match
  const [isOpen, setIsOpen] = useState(!!prefill);
  const [selectedSport, setSelectedSport] = useState<Sport>(prefill?.sport ?? 'badminton');
  const [entryType, setEntryType] = useState<EntryType>('match');
  const [discipline, setDiscipline] = useState<Discipline>('simple');
  const [date, setDate] = useState(prefill?.date ?? new Date().toISOString().split('T')[0]);
  const [score, setScore] = useState('5');
  const [opponentLevel, setOpponentLevel] = useState('');
  const [matchResult, setMatchResult] = useState<'win' | 'loss' | 'draw'>(prefill?.matchResult ?? 'win');
  const [setInputs, setSetInputs] = useState<SetInput[]>(EMPTY_SETS);
  const [pointsDelta, setPointsDelta] = useState(prefill?.pointsDelta != null ? String(prefill.pointsDelta) : '');
  const [notes, setNotes] = useState(prefill?.notes ?? '');
  const [strengths, setStrengths] = useState(['', '', '']);
  const [weaknesses, setWeaknesses] = useState(['', '', '']);
  const [axes, setAxes] = useState(['', '', '']);

  const [tournamentName, setTournamentName] = useState('');
  const [tournamentNotes, setTournamentNotes] = useState('');
  const [tournamentMatches, setTournamentMatches] = useState<TournamentMatch[]>([newTournamentMatch(1)]);
  const [nextMatchId, setNextMatchId] = useState(2);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isTournament = entryType === 'tournament';
  const isBadmintonMatch = entryType === 'match' && selectedSport === 'badminton';
  // A finished badminton score decides the result; the menu is only for matches without a score
  const liveSets = parseSets(setInputs);
  const derivedResult = isBadmintonMatch && !liveSets.error ? matchWinner(liveSets.sets) : null;
  const suggestions = useSuggestionLists(selectedSport, isOpen);

  const handleSportChange = (sport: Sport) => {
    setSelectedSport(sport);
    // Les classements adverses et la "nulle" dépendent du sport
    setOpponentLevel('');
    setMatchResult(r => (sport === 'badminton' && r === 'draw' ? 'loss' : r));
    setTournamentMatches(list =>
      list.map(m => ({
        ...m,
        opponentLevel: '',
        result: sport === 'badminton' && m.result === 'draw' ? 'loss' : m.result,
      }))
    );
  };

  const updateTournamentMatch = (id: number, changes: Partial<TournamentMatch>) =>
    setTournamentMatches(list => list.map(m => (m.id === id ? { ...m, ...changes } : m)));

  const addTournamentMatch = () => {
    // Un tournoi enchaîne souvent la même discipline : on reprend celle du dernier match
    setTournamentMatches(list => [...list, newTournamentMatch(nextMatchId, list[list.length - 1]?.discipline)]);
    setNextMatchId(id => id + 1);
  };

  const removeTournamentMatch = (id: number) =>
    setTournamentMatches(list => (list.length > 1 ? list.filter(m => m.id !== id) : list));

  const submitSingleEntry = async () => {
    const parsed = isBadmintonMatch ? parseSets(setInputs) : { sets: [], error: null };
    if (parsed.error) throw new Error(parsed.error);

    const outcome = await createEntry({
      sport: selectedSport,
      date,
      entry_type: entryType,
      notes,
      score: parseInt(score),
      opponent_level: entryType === 'match' ? opponentLevel : null,
      match_result: entryType === 'match' ? derivedResult ?? matchResult : null,
      set_scores: parsed.sets.length ? parsed.sets : null,
      ...(isBadmintonMatch ? disciplineField(discipline) : {}),
      points_delta: entryType === 'match' ? parsePointsDelta(pointsDelta) : null,
      strengths: strengths.filter(s => s.trim()),
      weaknesses: weaknesses.filter(w => w.trim()),
      improvement_axes: axes.filter(a => a.trim()),
    });

    setNotes('');
    setScore('5');
    setOpponentLevel('');
    setMatchResult('win');
    setSetInputs(EMPTY_SETS);
    setPointsDelta('');
    setStrengths(['', '', '']);
    setWeaknesses(['', '', '']);
    setAxes(['', '', '']);
    setSuccess(
      outcome === 'sent'
        ? 'Entrée créée avec succès!'
        : 'Pas de réseau : entrée gardée sur ce téléphone, elle partira au retour de la connexion.'
    );
  };

  // Chaque match du tournoi devient une entrée "match" : stats et graphiques restent justes.
  const submitTournament = async () => {
    const name = tournamentName.trim();
    if (!name) throw new Error('Donnez un nom au tournoi');

    const badminton = selectedSport === 'badminton';
    const impressions = tournamentNotes.trim();
    const prepared = tournamentMatches.map((match, i) => {
      const parsed = badminton ? parseSets(match.sets) : { sets: [], error: null };
      if (parsed.error) throw new Error(`Match ${i + 1} — ${parsed.error}`);
      const label = match.round.trim() ? `🏆 ${name} — ${match.round.trim()}` : `🏆 ${name}`;
      // Les impressions concernent tout le tournoi : on les range une seule fois, avec le dernier match
      const lines = [label, match.note.trim(), i === tournamentMatches.length - 1 && impressions ? `💭 ${impressions}` : '']
        .filter(Boolean)
        .join('\n');
      return {
        id: match.id,
        payload: {
          sport: selectedSport,
          date,
          entry_type: 'match',
          notes: lines,
          score: parseInt(score),
          opponent_level: match.opponentLevel,
          match_result: (badminton ? matchWinner(parsed.sets) : null) ?? match.result,
          set_scores: parsed.sets.length ? parsed.sets : null,
          ...(badminton ? disciplineField(match.discipline) : {}),
          points_delta: parsePointsDelta(match.pointsDelta),
          strengths: [],
          weaknesses: [],
          improvement_axes: [],
        },
      };
    });

    let saved = 0;
    let pending = 0;
    try {
      for (const { payload } of prepared) {
        const outcome = await createEntry(payload, { keepLocal: pending > 0 });
        if (outcome === 'pending') pending += 1;
        saved += 1;
      }
    } catch (err) {
      // On retire les matchs déjà enregistrés pour ne pas les dupliquer au nouvel essai
      const savedIds = new Set(prepared.slice(0, saved).map(p => p.id));
      setTournamentMatches(list => list.filter(m => !savedIds.has(m.id)));
      const reason = err instanceof Error ? err.message : 'Erreur inconnue';
      throw new Error(saved > 0 ? `${saved}/${prepared.length} matchs enregistrés. Échec : ${reason}` : reason);
    }

    setTournamentName('');
    setTournamentNotes('');
    setTournamentMatches([newTournamentMatch(nextMatchId)]);
    setNextMatchId(id => id + 1);
    setSuccess(
      `${saved} match${saved > 1 ? 's' : ''} enregistré${saved > 1 ? 's' : ''} !` +
        (pending > 0 ? ` Pas de réseau : ${pending} en attente d’envoi sur ce téléphone.` : '')
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (isTournament) {
        await submitTournament();
      } else {
        await submitSingleEntry();
      }

      setTimeout(() => {
        setIsOpen(false);
        setSuccess('');
        if (onEntryCreated) onEntryCreated();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <div id="quick-entry-form">
        <button
          onClick={() => setIsOpen(true)}
          className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold py-4 rounded-xl transition transform hover:scale-105 active:scale-95 text-lg shadow-lg"
        >
          ➕ Nouvelle Entrée
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-gradient-to-br from-white to-gray-50 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[94vh] sm:max-h-[90vh] overflow-y-auto overflow-x-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-3 sm:px-8 sm:py-6 flex justify-between items-center gap-3 sticky top-0 z-10">
          <div>
            <h3 className="text-xl sm:text-3xl font-black">{isTournament ? '🏆 Nouveau Tournoi' : '📝 Nouvelle Entrée'}</h3>
            <p className="text-blue-100 text-sm mt-1">
              {isTournament ? 'Ajoutez tous vos matchs d’un coup' : 'Enregistrez votre progression'}
            </p>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="text-white hover:bg-white/20 rounded-full p-2 transition"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3 sm:p-8 space-y-4 sm:space-y-6">
          {/* Section 1: Basics */}
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4 sm:p-6 border-2 border-blue-200">
            <h4 className="text-lg font-bold text-blue-900 mb-4">🎯 Infos de Base</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-blue-900 mb-2">Sport</label>
                <select
                  value={selectedSport}
                  onChange={(e) => handleSportChange(e.target.value as Sport)}
                  className="w-full px-4 py-3 rounded-lg border-2 border-blue-300 bg-white text-blue-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {SPORTS.map(s => (
                    <option key={s.value} value={s.value}>{s.emoji} {s.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-blue-900 mb-2">Type</label>
                <select
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value as EntryType)}
                  className="w-full px-4 py-3 rounded-lg border-2 border-blue-300 bg-white text-blue-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="match">🎯 Match</option>
                  <option value="tournament">🏆 Tournoi (plusieurs matchs)</option>
                  <option value="training">🏋️ Entraînement</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-blue-900 mb-2">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-w-0 max-w-full appearance-none px-4 py-3 rounded-lg border-2 border-blue-300 bg-white text-blue-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {isTournament && (
                <div>
                  <label className="block text-sm font-bold text-blue-900 mb-2">Nom du tournoi</label>
                  <input
                    type="text"
                    value={tournamentName}
                    onChange={(e) => setTournamentName(e.target.value)}
                    placeholder="Ex : Tournoi de Lyon"
                    required
                    className="w-full px-4 py-3 rounded-lg border-2 border-blue-300 bg-white text-blue-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-blue-900 mb-2">
                  {isTournament ? 'Note du tournoi' : 'Note de la séance'}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0"
                    max="10"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="flex-1 h-2 bg-blue-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    style={{
                      backgroundSize: `${(parseInt(score) / 10) * 100}% 100%`,
                      backgroundImage: `linear-gradient(to right, #2563eb 0%, #2563eb ${(parseInt(score) / 10) * 100}%, #bfdbfe ${(parseInt(score) / 10) * 100}%, #bfdbfe 100%)`,
                    }}
                  />
                  <div className="bg-blue-600 text-white font-bold px-3 py-2 rounded-lg min-w-fit text-lg">{score}/10</div>
                </div>
              </div>
            </div>
          </div>

          {/* Tournoi : liste de matchs */}
          {isTournament && (
            <>
              <TournamentMatchesInput
                sport={selectedSport}
                matches={tournamentMatches}
                onUpdate={updateTournamentMatch}
                onAdd={addTournamentMatch}
                onRemove={removeTournamentMatch}
              />

              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-4 sm:p-6 border-2 border-purple-200">
                <h4 className="text-lg font-bold text-purple-900 mb-4">💭 Impressions</h4>
                <textarea
                  value={tournamentNotes}
                  onChange={(e) => setTournamentNotes(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border-2 border-purple-300 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent h-24 resize-none"
                  placeholder="Comment s'est passé le tournoi, ton ressenti, ce que tu retiens..."
                />
              </div>
            </>
          )}

          {/* Section 1.5: Match Details (only for matches) */}
          {entryType === 'match' && (
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4 sm:p-6 border-2 border-green-200">
              <h4 className="text-lg font-bold text-green-900 mb-4">👥 Détails du Match</h4>
              {isBadmintonMatch && (
                <div className="mb-4">
                  <DisciplinePicker
                    value={discipline}
                    onChange={setDiscipline}
                    labelClassName="block text-sm font-bold text-green-900 mb-2"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-bold text-green-900 mb-2">Classement de l'Adversaire</label>
                <select
                  value={opponentLevel}
                  onChange={(e) => setOpponentLevel(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border-2 border-green-300 bg-white text-green-900 font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                >
                  <option value="">-- Sélectionner --</option>
                  {selectedSport === 'badminton'
                    ? BADMINTON_RANKING_GROUPS.map(group => (
                        <optgroup key={group.label} label={group.label}>
                          {group.ranks.map(rank => (
                            <option key={rank} value={rank}>{rank}</option>
                          ))}
                        </optgroup>
                      ))
                    : CHESS_LEVELS.map(level => (
                        <option key={level.value} value={level.value}>{level.label}</option>
                      ))}
                </select>
              </div>
            </div>
          )}

          {/* Section 1.6: Match Result (only for matches) */}
          {entryType === 'match' && (
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-4 sm:p-6 border-2 border-orange-200">
              <h4 className="text-lg font-bold text-orange-900 mb-4">🏆 Résultat du Match</h4>
              {isBadmintonMatch && (
                <div className="mb-4">
                  <SetScoresInput value={setInputs} onChange={setSetInputs} />
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedSport === 'badminton' ? (
                  <>
                    <div>
                      <label className="block text-sm font-bold text-orange-900 mb-2">Résultat</label>
                      {derivedResult ? (
                        <DerivedResult sets={liveSets.sets} />
                      ) : (
                        <select
                          value={matchResult}
                          onChange={(e) => setMatchResult(e.target.value as 'win' | 'loss')}
                          className="w-full px-4 py-3 rounded-lg border-2 border-orange-300 bg-white text-orange-900 font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                        >
                          <option value="win">🎉 Victoire</option>
                          <option value="loss">😔 Défaite</option>
                        </select>
                      )}
                    </div>
                    <PointsDeltaInput value={pointsDelta} onChange={setPointsDelta} />
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-sm font-bold text-orange-900 mb-2">Résultat</label>
                      <select
                        value={matchResult}
                        onChange={(e) => setMatchResult(e.target.value as 'win' | 'loss' | 'draw')}
                        className="w-full px-4 py-3 rounded-lg border-2 border-orange-300 bg-white text-orange-900 font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                      >
                        <option value="win">🎉 Victoire</option>
                        <option value="draw">🤝 Nulle</option>
                        <option value="loss">😔 Perte</option>
                      </select>
                    </div>
                    <PointsDeltaInput value={pointsDelta} onChange={setPointsDelta} sport="chess" />
                  </>
                )}
              </div>
            </div>
          )}

          {!isTournament && (
          <>
          {/* Section 2: Impressions */}
          <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-4 sm:p-6 border-2 border-purple-200">
            <h4 className="text-lg font-bold text-purple-900 mb-4">💭 Impressions</h4>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border-2 border-purple-300 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent h-24 resize-none"
              placeholder="Comment vous vous sentiez, points importants, éléments à retenir..."
            />
          </div>

          {/* Section 3: Forces */}
          <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4 sm:p-6 border-2 border-green-200">
            <h4 className="text-lg font-bold text-green-900 mb-4">💪 3 Points Forts</h4>
            <div className="space-y-3">
              {strengths.map((strength, i) => (
                <SuggestInput
                  key={`strength-${i}`}
                  value={strength}
                  onChange={(value) => {
                    const newStrengths = [...strengths];
                    newStrengths[i] = value;
                    setStrengths(newStrengths);
                  }}
                  suggestions={suggestions.strengths}
                  exclude={strengths.filter((_, j) => j !== i)}
                  placeholder={`ex. ${exampleFor(selectedSport, 'strengths', i)}`}
                  className="w-full px-4 py-3 rounded-lg border-2 border-green-300 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent font-semibold"
                />
              ))}
            </div>
          </div>

          {/* Section 4: Faiblesses */}
          <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-4 sm:p-6 border-2 border-red-200">
            <h4 className="text-lg font-bold text-red-900 mb-4">⚠️ 3 Points Faibles</h4>
            <div className="space-y-3">
              {weaknesses.map((weakness, i) => (
                <SuggestInput
                  key={`weakness-${i}`}
                  value={weakness}
                  onChange={(value) => {
                    const newWeaknesses = [...weaknesses];
                    newWeaknesses[i] = value;
                    setWeaknesses(newWeaknesses);
                  }}
                  suggestions={suggestions.weaknesses}
                  exclude={weaknesses.filter((_, j) => j !== i)}
                  placeholder={`ex. ${exampleFor(selectedSport, 'weaknesses', i)}`}
                  className="w-full px-4 py-3 rounded-lg border-2 border-red-300 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent font-semibold"
                />
              ))}
            </div>
          </div>

          {/* Section 5: Axes */}
          <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-4 sm:p-6 border-2 border-amber-200">
            <h4 className="text-lg font-bold text-amber-900 mb-4">🎯 3 Axes de Progression</h4>
            <div className="space-y-3">
              {axes.map((axe, i) => (
                <SuggestInput
                  key={`axe-${i}`}
                  value={axe}
                  onChange={(value) => {
                    const newAxes = [...axes];
                    newAxes[i] = value;
                    setAxes(newAxes);
                  }}
                  suggestions={suggestions.improvement_axes}
                  exclude={axes.filter((_, j) => j !== i)}
                  placeholder={`ex. ${exampleFor(selectedSport, 'improvements', i)}`}
                  className="w-full px-4 py-3 rounded-lg border-2 border-amber-300 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent font-semibold"
                />
              ))}
            </div>
          </div>

          </>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-xl bg-red-100 border-2 border-red-300 p-4 text-red-800 text-sm flex items-start gap-3">
              <span className="text-2xl">⚠️</span>
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Success */}
          {success && (
            <div className="rounded-xl bg-green-100 border-2 border-green-300 p-4 text-green-800 text-sm flex items-start gap-3">
              <span className="text-2xl">✅</span>
              <span className="font-semibold">{success}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold py-4 rounded-xl transition transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg text-lg"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="animate-spin">⏳</span>
                Création en cours...
              </span>
            ) : isTournament ? (
              `💾 Enregistrer le tournoi (${tournamentMatches.length} match${tournamentMatches.length > 1 ? 's' : ''})`
            ) : (
              '💾 Enregistrer l\'entrée'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
