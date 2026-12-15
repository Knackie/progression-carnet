'use client';

import { Sport } from '@/lib/types';
import { BADMINTON_RANKING_GROUPS, CHESS_LEVELS } from '@/lib/rankings';
import { EMPTY_SETS, SetInput, matchWinner, parseSets } from '@/lib/badmintonScore';
import SetScoresInput, { DerivedResult } from './SetScoresInput';
import SignedIntInput from './SignedIntInput';
import DisciplinePicker from './DisciplinePicker';
import { Discipline } from '@/lib/disciplines';

export type MatchResult = 'win' | 'loss' | 'draw';

export interface TournamentMatch {
  id: number;
  round: string;
  discipline: Discipline;
  opponentLevel: string;
  result: MatchResult;
  sets: SetInput[];
  pointsDelta: string;
  note: string;
}

export const newTournamentMatch = (id: number, discipline: Discipline = 'simple'): TournamentMatch => ({
  id,
  round: '',
  discipline,
  opponentLevel: '',
  result: 'win',
  sets: EMPTY_SETS.map(s => ({ ...s })),
  pointsDelta: '',
  note: '',
});

interface Props {
  sport: Sport;
  matches: TournamentMatch[];
  onUpdate: (id: number, changes: Partial<TournamentMatch>) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
}

const fieldClass =
  'w-full px-3 py-2 rounded-lg border-2 border-amber-300 bg-white text-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent';

export default function TournamentMatchesInput({ sport, matches, onUpdate, onAdd, onRemove }: Props) {
  const badminton = sport === 'badminton';

  return (
    <div className="bg-gradient-to-br from-yellow-50 to-amber-100 rounded-xl p-3 sm:p-6 border-2 border-amber-200">
      <h4 className="text-lg font-bold text-amber-900 mb-4">🏆 Matchs du tournoi ({matches.length})</h4>

      <div className="space-y-4">
        {matches.map((match, index) => {
          const parsed = badminton ? parseSets(match.sets) : { sets: [], error: null };
          const derived = badminton && !parsed.error ? matchWinner(parsed.sets) : null;

          return (
            <div key={match.id} className="bg-white rounded-lg border-2 border-amber-300 p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-900">Match {index + 1}</span>
                {matches.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemove(match.id)}
                    className="text-sm font-semibold text-red-600 hover:text-red-800"
                  >
                    🗑️ Retirer
                  </button>
                )}
              </div>

              {badminton && (
                <DisciplinePicker
                  value={match.discipline}
                  onChange={discipline => onUpdate(match.id, { discipline })}
                  label=""
                  accent="amber"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={match.round}
                  onChange={e => onUpdate(match.id, { round: e.target.value })}
                  placeholder="Tour (Poule, 1/8, Finale…)"
                  aria-label={`Match ${index + 1} : tour`}
                  className={fieldClass}
                />
                <select
                  value={match.opponentLevel}
                  onChange={e => onUpdate(match.id, { opponentLevel: e.target.value })}
                  aria-label={`Match ${index + 1} : classement de l'adversaire`}
                  className={fieldClass}
                >
                  <option value="">Classement adverse…</option>
                  {badminton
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

              {badminton && (
                <SetScoresInput value={match.sets} onChange={sets => onUpdate(match.id, { sets })} />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {derived ? (
                  <DerivedResult sets={parsed.sets} />
                ) : (
                  <select
                    value={match.result}
                    onChange={e => onUpdate(match.id, { result: e.target.value as MatchResult })}
                    aria-label={`Match ${index + 1} : résultat`}
                    className={`${fieldClass} font-semibold`}
                  >
                    <option value="win">🎉 Victoire</option>
                    {!badminton && <option value="draw">🤝 Nulle</option>}
                    <option value="loss">😔 {badminton ? 'Défaite' : 'Perte'}</option>
                  </select>
                )}
                <SignedIntInput
                  value={match.pointsDelta}
                  onChange={pointsDelta => onUpdate(match.id, { pointsDelta })}
                  placeholder={badminton ? 'Points (− si perdu)' : 'Elo (− si perdu)'}
                  ariaLabel={`Match ${index + 1} : ${badminton ? 'points de classement' : 'variation d’Elo'}`}
                  className={fieldClass}
                  buttonClassName="py-2"
                />
              </div>

              <input
                type="text"
                value={match.note}
                onChange={e => onUpdate(match.id, { note: e.target.value })}
                placeholder="Note rapide (facultatif)"
                aria-label={`Match ${index + 1} : note`}
                className={fieldClass}
              />
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="mt-4 w-full py-3 rounded-lg border-2 border-dashed border-amber-500 text-amber-800 font-bold hover:bg-amber-200/60 transition"
      >
        ➕ Ajouter un match
      </button>
    </div>
  );
}
