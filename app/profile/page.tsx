'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Logo from '@/components/Logo';
import PlayerProfile from '@/components/PlayerProfile';
import RefreshIndicator from '@/components/RefreshIndicator';
import { PlayerProfile as PlayerProfileType, Sport } from '@/lib/types';
import { SPORT_LABELS, sportDetails } from '@/lib/sportProfile';
import { findBadmintonRank, nextBadmintonRank } from '@/lib/rankings';
import { DISCIPLINES, disciplineRanking } from '@/lib/disciplines';
import { authFetch } from '@/lib/authFetch';
import { useCachedResource, usePlayerProfileResource } from '@/lib/useCachedResource';

interface MatchStats {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  averageScore: number;
  lastMatchDate?: string;
  bestScore: number;
  worstScore: number;
}

function StatChip({ label, value, tone }: { label: string; value: string | number; tone: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-lg bg-white border border-gray-200 px-2.5 py-1">
      <span className={`text-base font-bold ${tone}`}>{value}</span>
      <span className="text-xs text-gray-500">{label}</span>
    </div>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [viewSport, setViewSport] = useState<Sport | null>(null);

  const {
    data: cachedProfile,
    error: profileError,
    isRefreshing: refreshingProfile,
    mutate: mutateProfile,
  } = usePlayerProfileResource<PlayerProfileType>();
  const profile = cachedProfile ?? null;
  const loading = cachedProfile === undefined && !profileError;

  useEffect(() => {
    if (!localStorage.getItem('sb-session') || profileError.startsWith('Session expirée')) router.push('/auth/login');
  }, [router, profileError]);

  const statsSport = viewSport && profile?.sports?.includes(viewSport) ? viewSport : profile?.sports?.[0];

  const { data: stats, isRefreshing: refreshingStats } = useCachedResource<MatchStats | null>(
    `stats-${statsSport ?? 'all'}`,
    async () => {
      const res = await authFetch(`/api/entries/stats${statsSport ? `?sport=${statsSport}` : ''}`);
      return res.ok ? res.json() : null;
    }
  );
  const isRefreshing = refreshingProfile || refreshingStats;

  const handleProfileSaved = (saved: PlayerProfileType) => {
    mutateProfile(() => saved);
    setIsEditingProfile(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement de votre profil...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-4 md:p-8">
        <div className="max-w-4xl mx-auto">
          <Link
            href="/dashboard"
            className="mb-6 px-4 py-2 text-purple-600 hover:text-purple-800 font-semibold inline-flex items-center gap-2"
          >
            ← Tableau de bord
          </Link>
          
          <div className="bg-white rounded-2xl p-8 text-center border-2 border-purple-200">
            <div className="text-6xl mb-4">👤</div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Pas de profil trouvé</h2>
            <p className="text-gray-600 mb-6">Vous n'avez pas encore créé votre profil joueur.</p>
            <button
              onClick={() => setIsEditingProfile(true)}
              className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-bold py-3 px-8 rounded-xl transition transform hover:scale-105"
            >
              ➕ Créer mon profil
            </button>
          </div>

          {isEditingProfile && (
            <PlayerProfile
              startEditing
              onClose={() => setIsEditingProfile(false)}
              onSaved={handleProfileSaved}
            />
          )}
        </div>
      </div>
    );
  }

  const sports = profile.sports ?? [];
  const activeSport: Sport = viewSport && sports.includes(viewSport) ? viewSport : sports[0] ?? 'badminton';
  const details = sportDetails(profile, activeSport);
  const sportEmoji = sports.map(s => (s === 'badminton' ? '🏸' : '♟️')).join(' ') || '🏅';
  const sportLabel = sports.map(s => (s === 'badminton' ? 'Badminton' : 'Échecs')).join(', ') || 'Aucun sport';

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-purple-600 hover:text-purple-800 min-w-0">
            <span>←</span>
            <Logo size={36} showText={false} />
            <span className="truncate">Tableau de bord</span>
          </Link>
          <div className="flex items-center gap-3 shrink-0">
            <RefreshIndicator active={isRefreshing} />
            <button
              onClick={() => setIsEditingProfile(true)}
              className="px-4 sm:px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition"
            >
              ✏️ <span className="hidden sm:inline">Éditer le profil</span>
            </button>
          </div>
        </div>

        {/* Profile Card */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xl border-2 border-purple-200 mb-6">
          {/* Infos principales */}
          <div className="mb-5 pb-5 border-b-2 border-purple-100">
            <div className="flex items-center gap-3 mb-3">
              <div className="text-4xl">{sportEmoji}</div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 truncate">
                  {profile.first_name} {profile.last_name}
                </h1>
                <p className="text-base text-purple-600 font-semibold">
                  {sportLabel}
                  {profile.age ? ` · ${profile.age} ans` : ''}
                </p>
              </div>
            </div>
            {profile.bio && (
              <p className="text-sm text-gray-700 italic px-3 py-2 bg-purple-50 rounded-lg border-l-4 border-purple-400">
                "{profile.bio}"
              </p>
            )}

            {stats && (
              <div className="mt-4">
                <h3 className="text-sm font-bold text-blue-900 mb-2">📊 Statistiques</h3>
                <div className="flex flex-wrap gap-2">
                  <StatChip label="matchs" value={stats.total} tone="text-blue-600" />
                  <StatChip label="victoires" value={stats.wins} tone="text-green-600" />
                  <StatChip label="défaites" value={stats.losses} tone="text-red-600" />
                  {stats.draws > 0 && <StatChip label="nulles" value={stats.draws} tone="text-orange-600" />}
                  <StatChip label="win rate" value={`${stats.winRate}%`} tone="text-purple-600" />
                  <StatChip label="note moy." value={`${stats.averageScore.toFixed(1)}/10`} tone="text-orange-600" />
                  <StatChip label="meilleure" value={stats.bestScore} tone="text-emerald-600" />
                  <StatChip label="pire" value={stats.worstScore} tone="text-pink-600" />
                </div>
              </div>
            )}
          </div>

          {sports.length > 1 && (
            <div className="flex gap-2 mb-4">
              {sports.map(s => (
                <button
                  key={s}
                  onClick={() => setViewSport(s)}
                  className={`flex-1 px-4 py-3 rounded-xl font-bold transition ${
                    activeSport === s ? 'bg-indigo-600 text-white shadow' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {SPORT_LABELS[s]}
                </button>
              ))}
            </div>
          )}

          {/* Infos carrière */}
          <div className="grid sm:grid-cols-2 gap-3 mb-4">
            {details.playing_style && (
              <div className="bg-indigo-50 rounded-xl p-3 border border-indigo-200">
                <h3 className="text-sm font-bold text-indigo-900 mb-1">🎮 Style de Jeu</h3>
                <p className="text-indigo-800 text-sm">{details.playing_style}</p>
              </div>
            )}
            {details.season_objective && (
              <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                <h3 className="text-sm font-bold text-amber-900 mb-1">🎯 Objectif de Saison</h3>
                <p className="text-amber-800 text-sm">{details.season_objective}</p>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            {details.key_strengths && details.key_strengths.length > 0 && (
              <div className="bg-green-50 rounded-xl p-3 border border-green-200">
                <h3 className="text-sm font-bold text-green-900 mb-1.5">💪 Points Forts</h3>
                <ul className="space-y-1 text-sm text-green-800">
                  {details.key_strengths.map((s, i) => (
                    <li key={i}>✓ {s}</li>
                  ))}
                </ul>
              </div>
            )}
            {details.key_weaknesses && details.key_weaknesses.length > 0 && (
              <div className="bg-red-50 rounded-xl p-3 border border-red-200">
                <h3 className="text-sm font-bold text-red-900 mb-1.5">⚠️ Points Faibles</h3>
                <ul className="space-y-1 text-sm text-red-800">
                  {details.key_weaknesses.map((w, i) => (
                    <li key={i}>✗ {w}</li>
                  ))}
                </ul>
              </div>
            )}
            {details.improvement_focus && details.improvement_focus.length > 0 && (
              <div className="bg-yellow-50 rounded-xl p-3 border border-yellow-200">
                <h3 className="text-sm font-bold text-yellow-900 mb-1.5">🎯 Axes de Progression</h3>
                <ul className="space-y-1 text-sm text-yellow-800">
                  {details.improvement_focus.map((a, i) => (
                    <li key={i}>→ {a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Classement */}
        <div className="bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400 rounded-2xl px-5 py-4 shadow-lg text-white mb-6">
          <div className="flex items-center gap-4">
            <div className="text-4xl">🏆</div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold opacity-90">{activeSport === 'chess' ? 'Votre Elo' : 'Votre Classement'}</h2>
              {activeSport === 'chess' ? (
                profile.chess_current_ranking ? (
                  <p className="text-lg font-semibold">
                    <span className="text-3xl font-bold mr-2">{profile.chess_current_ranking}</span>
                    {profile.chess_target_ranking && (
                      <>Objectif : <span className="font-black">{profile.chess_target_ranking}</span></>
                    )}
                  </p>
                ) : (
                  <p className="text-sm opacity-90">Renseignez votre Elo dans votre profil.</p>
                )
              ) : (
                <div className="mt-1 grid grid-cols-3 gap-2 sm:gap-4">
                  {DISCIPLINES.map(({ value, label }) => {
                    const r = disciplineRanking(profile, value);
                    const current = r.current_ranking?.trim();
                    const next = current ? nextBadmintonRank(current) : null;
                    const target = findBadmintonRank(r.target_ranking);
                    return (
                      <div key={value} className="min-w-0 rounded-xl bg-white/20 px-2 py-2 text-center">
                        <p className="text-xs font-semibold opacity-90">{label}</p>
                        <p className="text-2xl font-bold leading-tight">{current || '–'}</p>
                        {current && (target || next) && (
                          <p className="text-[11px] sm:text-xs opacity-90">
                            {target && target !== current ? `Objectif ${target}` : next ? `Prochain ${next}` : ''}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {details.season_objective && (
                <p className="text-sm opacity-90 mt-1">🎯 {details.season_objective}</p>
              )}
            </div>
          </div>
        </div>

        <p className="text-center text-sm">
          <Link href="/suppression-compte" className="text-gray-600 underline dark:text-gray-300">
            Supprimer mon compte
          </Link>
        </p>
      </div>

      {/* Modal d'édition */}
      {isEditingProfile && (
        <PlayerProfile
          startEditing
          onClose={() => setIsEditingProfile(false)}
          onSaved={handleProfileSaved}
        />
      )}
    </div>
  );
}
