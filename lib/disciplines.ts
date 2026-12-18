// Badminton: la FFBaD classe chaque joueur séparément en simple, double et mixte.
export type Discipline = 'simple' | 'double' | 'mixte';

export const DISCIPLINES: { value: Discipline; label: string; short: string }[] = [
  { value: 'simple', label: 'Simple', short: 'S' },
  { value: 'double', label: 'Double', short: 'D' },
  { value: 'mixte', label: 'Mixte', short: 'M' },
];

export const DISCIPLINE_LABELS: Record<Discipline, string> = {
  simple: 'Simple',
  double: 'Double',
  mixte: 'Mixte',
};

// Les anciennes entrées n'ont pas de discipline : c'étaient des simples.
export const entryDiscipline = (entry: { discipline?: Discipline | null }): Discipline => entry.discipline ?? 'simple';

export function parseDiscipline(raw: unknown): Discipline | null {
  return raw === 'simple' || raw === 'double' || raw === 'mixte' ? raw : null;
}

export interface DisciplineRanking {
  current_ranking?: string | null;
  target_ranking?: string | null;
  current_points?: number | string | null;
  target_points?: number | string | null;
  points_since?: string | null;
  rank_thresholds?: Record<string, number | string>;
  threshold_source?: 'badmania';
}

interface RankingProfile {
  current_ranking?: string | null;
  target_ranking?: string | null;
  badminton_current_points?: number | string | null;
  badminton_target_points?: number | string | null;
  badminton_rankings?: Partial<Record<Discipline, DisciplineRanking>> | null;
  season_objective?: string | null;
}

// Le simple garde les colonnes historiques ; double et mixte vivent dans badminton_rankings.
export function disciplineRanking(profile: RankingProfile | null | undefined, discipline: Discipline): DisciplineRanking {
  if (!profile) return {};
  if (discipline === 'simple') {
    return {
      ...profile.badminton_rankings?.simple,
      current_ranking: profile.current_ranking,
      target_ranking: profile.target_ranking,
      current_points: profile.badminton_current_points,
      target_points: profile.badminton_target_points,
    };
  }
  return profile.badminton_rankings?.[discipline] ?? {};
}

export const hasRanking = (r: DisciplineRanking) =>
  !!(r.current_ranking?.trim() || r.target_ranking?.trim() || `${r.current_points ?? ''}`.trim() || `${r.target_points ?? ''}`.trim() || Object.keys(r.rank_thresholds ?? {}).length);
