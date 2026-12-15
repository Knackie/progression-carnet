'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch } from '@/lib/authFetch';

const CACHE_PREFIX = 'cache:';

function userScope(): string {
  try {
    return JSON.parse(localStorage.getItem('sb-user') || 'null')?.id || 'anon';
  } catch {
    return 'anon';
  }
}

const storageKey = (key: string) => `${CACHE_PREFIX}${userScope()}:${key}`;

export function readCache<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(storageKey(key));
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeCache<T>(key: string, value: T) {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
  } catch {
    // quota dépassé : le cache est facultatif
  }
}

export function clearCache() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(CACHE_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}

/**
 * Affiche tout de suite les dernières données connues (localStorage) puis
 * va chercher les nouvelles en arrière-plan.
 */
export function useCachedResource<T>(key: string, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(true);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    setError('');
    try {
      const fresh = await fetcherRef.current();
      setData(fresh);
      writeCache(key, fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setIsRefreshing(false);
    }
  }, [key]);

  useEffect(() => {
    // localStorage n'existe pas au rendu serveur : on lit le cache après le montage
    const cached = readCache<T>(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(cached);
    refresh();
  }, [key, refresh]);

  const mutate = useCallback(
    (updater: (current: T | undefined) => T) => {
      setData((current) => {
        const next = updater(current);
        writeCache(key, next);
        return next;
      });
    },
    [key]
  );

  return { data, error, isRefreshing, refresh, mutate };
}

// Toutes les listes d'entrées partagent le même cache : un seul appel réseau mis en cache.
export function useEntriesResource<T>() {
  return useCachedResource<T[]>('entries', async () => {
    const response = await authFetch('/api/entries');
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || 'Erreur lors du chargement');
    }
    const result = await response.json();
    return result.data || [];
  });
}

// null = pas encore de profil (404)
export function usePlayerProfileResource<T>() {
  return useCachedResource<T | null>('player-profile', async () => {
    const response = await authFetch('/api/player-profile');
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error('Erreur lors du chargement du profil');
    }
    const result = await response.json();
    return result.data ?? null;
  });
}
