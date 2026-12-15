import { useMemo } from 'react';
import { readCache } from './useCachedResource';
import type { Sport } from './types';

export type SuggestionKind = 'strengths' | 'weaknesses' | 'improvement_axes';

interface CachedEntry {
  sport: Sport;
  strengths?: string[];
  weaknesses?: string[];
  improvement_axes?: string[];
}

interface CachedProfile {
  key_strengths?: string[];
  key_weaknesses?: string[];
  improvement_focus?: string[];
  chess_profile?: { key_strengths?: string[]; key_weaknesses?: string[]; improvement_focus?: string[] };
}

const PROFILE_FIELD: Record<SuggestionKind, 'key_strengths' | 'key_weaknesses' | 'improvement_focus'> = {
  strengths: 'key_strengths',
  weaknesses: 'key_weaknesses',
  improvement_axes: 'improvement_focus',
};

// "Revers", "revers " et "REVERS" donnent la même clé.
export const normalizeKey = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

/**
 * Valeurs déjà saisies (entrées + profil) pour un type de champ, de la plus utilisée à la moins utilisée.
 * Lit uniquement le cache local : aucune requête réseau supplémentaire.
 */
export function collectSuggestions(kind: SuggestionKind, sport: Sport): string[] {
  if (typeof window === 'undefined') return [];

  const counts = new Map<string, { label: string; count: number }>();
  const add = (raw: string | undefined) => {
    const label = raw?.trim();
    if (!label) return;
    const key = normalizeKey(label);
    const item = counts.get(key) ?? { label, count: 0 };
    item.count += 1;
    counts.set(key, item);
  };

  (readCache<CachedEntry[]>('entries') ?? [])
    .filter(e => e.sport === sport)
    .forEach(e => new Set(e[kind] ?? []).forEach(add));

  const profile = readCache<CachedProfile | null>('player-profile');
  const profileLists = sport === 'chess' ? profile?.chess_profile : profile;
  (profileLists?.[PROFILE_FIELD[kind]] ?? []).forEach(add);

  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr')).map(i => i.label);
}

/** Les trois listes d'un coup, recalculées à l'ouverture du formulaire ou au changement de sport. */
export function useSuggestionLists(sport: Sport, active: boolean) {
  return useMemo(
    () => ({
      strengths: active ? collectSuggestions('strengths', sport) : [],
      weaknesses: active ? collectSuggestions('weaknesses', sport) : [],
      improvement_axes: active ? collectSuggestions('improvement_axes', sport) : [],
    }),
    [sport, active]
  );
}

/**
 * Suggestions à afficher pour ce que l'utilisateur tape : celles qui contiennent le texte, ou que le texte
 * contient (« revers à travailler » propose « revers »). `exclude` retire ce qui est déjà choisi ailleurs.
 */
export function filterSuggestions(list: string[], query: string, exclude: string[] = [], limit = 6): string[] {
  const q = normalizeKey(query);
  const excluded = new Set(exclude.map(normalizeKey).filter(Boolean));
  const matches = (label: string) => {
    const key = normalizeKey(label);
    if (excluded.has(key)) return false;
    if (!q) return true;
    return key.includes(q) || (key.length >= 3 && q.includes(key));
  };
  return list.filter(matches).slice(0, limit);
}
