'use client';

import { useState, useEffect } from 'react';
import { Sport, PlayerProfile as SavedProfile } from '@/lib/types';
import { authFetch } from '@/lib/authFetch';
import { padToThree } from '@/lib/form';
import { exampleForSports, playStyleExample, seasonGoalExample } from '@/lib/sportExamples';
import { BADMINTON_RANKS, CHESS_ELO_SUGGESTIONS, findBadmintonRank, rankPath } from '@/lib/rankings';
import { pointValue, pointsReferenceDate } from '@/lib/rankProgress';
import { SPORT_LABELS, SportDetails, sportDetails } from '@/lib/sportProfile';
import { DISCIPLINE_LABELS, Discipline, DisciplineRanking, disciplineRanking, hasRanking } from '@/lib/disciplines';
import { parseCopiedThresholds, type ThresholdCategory, type Thresholds } from '@/lib/myffbadThresholds';
import DisciplinePicker from './DisciplinePicker';
import SuggestInput from './SuggestInput';
import { useSuggestionLists } from '@/lib/suggestions';

type ListField = 'key_strengths' | 'key_weaknesses' | 'improvement_focus';

const cleanList = (list?: string[]) => list?.map(s => s.trim()).filter(Boolean) ?? [];

interface PlayerProfileData {
  id?: string;
  first_name: string;
  last_name: string;
  age?: number;
  sports: Sport[];
  sport?: Sport; // Backward compatibility
  playing_style?: string;
  season_objective?: string;
  current_ranking?: string;
  target_ranking?: string;
  chess_current_ranking?: string;
  chess_target_ranking?: string;
  badminton_current_points?: number | string | null;
  badminton_target_points?: number | string | null;
  badminton_rankings?: Partial<Record<Discipline, DisciplineRanking>> | null;
  updated_at?: string;
  chess_profile?: SportDetails;
  key_strengths?: string[];
  key_weaknesses?: string[];
  improvement_focus?: string[];
  bio?: string;
}

// Omitted when untouched/empty, null to clear a saved value
const parsePoints = (value: number | string | null | undefined, saved: number | string | null | undefined) => {
  const n = Number(String(value ?? '').trim().replace(',', '.'));
  if (String(value ?? '').trim() === '' || Number.isNaN(n)) return saved != null ? null : undefined;
  return n;
};

interface PlayerProfileProps {
  startEditing?: boolean;
  onSaved?: (profile: SavedProfile) => void;
  onClose?: () => void;
}

export default function PlayerProfile({ startEditing = false, onSaved, onClose }: PlayerProfileProps = {}) {
  const [isEditing, setIsEditing] = useState(startEditing);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<PlayerProfileData | null>(null);
  
  const [formData, setFormData] = useState<PlayerProfileData>({
    first_name: '',
    last_name: '',
    age: undefined,
    sports: [],
    playing_style: '',
    season_objective: '',
    current_ranking: '',
    key_strengths: ['', '', ''],
    key_weaknesses: ['', '', ''],
    improvement_focus: ['', '', ''],
    chess_profile: { key_strengths: ['', '', ''], key_weaknesses: ['', '', ''], improvement_focus: ['', '', ''] },
    bio: '',
  });
  const [editSport, setEditSport] = useState<Sport>('badminton');

  const selectedSports = formData.sports ?? [];
  const activeSport: Sport = selectedSports.includes(editSport) ? editSport : selectedSports[0] ?? 'badminton';
  const details = sportDetails(formData, activeSport);
  const setDetail = (field: keyof SportDetails, value: string | string[]) =>
    setFormData(prev =>
      activeSport === 'chess'
        ? { ...prev, chess_profile: { ...prev.chess_profile, [field]: value } }
        : { ...prev, [field]: value }
    );

  useEffect(() => {
    loadProfile();
  }, []);

  // Le simple garde les colonnes historiques ; double et mixte vont dans badminton_rankings
  const [rankDiscipline, setRankDiscipline] = useState<Discipline>('simple');
  const [thresholdCategory, setThresholdCategory] = useState<ThresholdCategory | ''>('');
  const [loadingThresholds, setLoadingThresholds] = useState(false);
  const [thresholdMessage, setThresholdMessage] = useState('');
  const [pasteThresholds, setPasteThresholds] = useState(false);
  const [thresholdText, setThresholdText] = useState('');
  const suggestions = useSuggestionLists(activeSport, isEditing);
  const ranking = disciplineRanking(formData, rankDiscipline);
  const setRanking = (field: 'current_ranking' | 'target_ranking' | 'current_points' | 'target_points', value: string) =>
    setFormData(prev => {
      if (rankDiscipline === 'simple') {
        const legacy = {
          current_ranking: 'current_ranking',
          target_ranking: 'target_ranking',
          current_points: 'badminton_current_points',
          target_points: 'badminton_target_points',
        } as const;
        return { ...prev, [legacy[field]]: value };
      }
      const rankings = prev.badminton_rankings ?? {};
      return { ...prev, badminton_rankings: { ...rankings, [rankDiscipline]: { ...rankings[rankDiscipline], [field]: value } } };
    });

  const setThreshold = (rank: string, value: string) =>
    setFormData(prev => {
      const rankings = prev.badminton_rankings ?? {};
      const existing = rankings[rankDiscipline] ?? {};
      return {
        ...prev,
        badminton_rankings: {
          ...rankings,
          [rankDiscipline]: { ...existing, rank_thresholds: { ...existing.rank_thresholds, [rank]: value } },
        },
      };
    });

  const applyThresholds = (thresholds: Thresholds, source: 'myffbad' | 'badmania') => {
    setFormData(prev => {
      const rankings = { ...prev.badminton_rankings };
      for (const discipline of ['simple', 'double', 'mixte'] as const) {
        const current = disciplineRanking(prev, discipline);
        const target = findBadmintonRank(current.target_ranking);
        rankings[discipline] = {
          ...rankings[discipline],
          rank_thresholds: thresholds[discipline],
          threshold_source: source === 'badmania' ? 'badmania' : undefined,
          ...(discipline !== 'simple' && target && thresholds[discipline][target] != null
            ? { target_points: thresholds[discipline][target] }
            : {}),
        };
      }
      const simpleTarget = findBadmintonRank(prev.target_ranking);
      return {
        ...prev,
        badminton_rankings: rankings,
        ...(simpleTarget && thresholds.simple[simpleTarget] != null
          ? { badminton_target_points: thresholds.simple[simpleTarget] }
          : {}),
      };
    });
    setThresholdMessage(source === 'badmania'
      ? 'MyFFBaD indisponible : seuils approximatifs Badmania chargés, susceptibles de différer ou de ne pas être à jour. Enregistrez le profil pour les conserver.'
      : 'Seuils MyFFBaD actualisés pour les trois disciplines. Enregistrez le profil pour les conserver.');
  };

  const updateThresholds = async () => {
    if (!thresholdCategory) {
      setError('Choisissez la catégorie de classement MyFFBaD.');
      return;
    }
    setLoadingThresholds(true);
    setThresholdMessage('');
    setError('');
    try {
      const response = await fetch(`/api/badminton-thresholds?category=${thresholdCategory}`, { cache: 'no-store' });
      const data: { thresholds?: Thresholds; source?: string; error?: string } = await response.json();
      if (!response.ok || !data.thresholds || (data.source !== 'myffbad' && data.source !== 'badmania')) {
        throw new Error(data.error || 'Seuils indisponibles ou réponse invalide.');
      }
      applyThresholds(data.thresholds, data.source);
    } catch (err) {
      setError(`${err instanceof Error ? err.message : 'Erreur lors de la récupération des seuils.'} Vous pouvez importer le tableau copié ci-dessous.`);
      setPasteThresholds(true);
    } finally {
      setLoadingThresholds(false);
    }
  };

  const importCopiedThresholds = () => {
    setError('');
    setThresholdMessage('');
    if (!thresholdCategory) {
      setError('Choisissez la catégorie de classement MyFFBaD.');
      return;
    }
    try {
      applyThresholds(parseCopiedThresholds(thresholdText, BADMINTON_RANKS.filter(rank => rank !== 'NC')), 'myffbad');
      setThresholdText('');
      setPasteThresholds(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de lire le tableau copié.');
    }
  };

  const buildRankings = () => {
    const toNumber = (v: unknown) => {
      const text = String(v ?? '').trim().replace(',', '.');
      return text !== '' && !Number.isNaN(Number(text)) ? Number(text) : undefined;
    };
    const out: NonNullable<PlayerProfileData['badminton_rankings']> = {};
    for (const d of ['simple', 'double', 'mixte'] as const) {
      const r = formData.badminton_rankings?.[d];
      const current = disciplineRanking(formData, d);
      const saved = disciplineRanking(profile, d);
      const currentPoints = pointValue(current.current_points);
      const savedPoints = pointValue(saved.current_points);
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const thresholds = Object.fromEntries(
        Object.entries(r?.rank_thresholds ?? {})
          .filter(([, value]) => pointValue(value) !== null)
          .map(([rank, value]) => [rank, pointValue(value)!])
      );
      const profileDate = profile?.updated_at ? new Date(profile.updated_at) : null;
      const profileDay = profileDate
        ? `${profileDate.getFullYear()}-${String(profileDate.getMonth() + 1).padStart(2, '0')}-${String(profileDate.getDate()).padStart(2, '0')}`
        : null;
      const cleaned: DisciplineRanking = {
        ...(d === 'simple' ? {} : {
          current_ranking: r?.current_ranking?.trim().toUpperCase() || undefined,
          target_ranking: r?.target_ranking?.trim().toUpperCase() || undefined,
          current_points: toNumber(r?.current_points),
          target_points: toNumber(r?.target_points),
        }),
        points_since: pointsReferenceDate(currentPoints, savedPoints, saved.points_since, profileDay, today),
        rank_thresholds: Object.keys(thresholds).length ? thresholds : undefined,
        threshold_source: Object.keys(thresholds).length ? r?.threshold_source : undefined,
      };
      if (hasRanking(cleaned) || cleaned.points_since) out[d] = cleaned;
    }
    // Omitted when empty (works before the column exists), null to clear a saved one
    return Object.keys(out).length ? out : profile?.badminton_rankings ? null : undefined;
  };

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await authFetch('/api/player-profile');

      if (response.status === 404) {
        setProfile(null);
        setLoading(false);
        return;
      }

      if (!response.ok) {
        throw new Error('Erreur lors du chargement du profil');
      }

      const data = await response.json();
      // Convert old format (sport) to new format (sports) if needed
      const profileData = data.data;
      if (profileData && profileData.sport && !profileData.sports) {
        profileData.sports = [profileData.sport];
        delete profileData.sport;
      }
      setProfile(profileData);
      setFormData({
        ...profileData,
        key_strengths: padToThree(profileData.key_strengths),
        key_weaknesses: padToThree(profileData.key_weaknesses),
        improvement_focus: padToThree(profileData.improvement_focus),
        chess_profile: {
          ...profileData.chess_profile,
          key_strengths: padToThree(profileData.chess_profile?.key_strengths),
          key_weaknesses: padToThree(profileData.chess_profile?.key_weaknesses),
          improvement_focus: padToThree(profileData.chess_profile?.improvement_focus),
        },
      });
    } catch (err) {
      console.error('Load profile error:', err);
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'age' ? (value ? parseInt(value) : undefined) : value,
    }));
  };

  const handleArrayChange = (field: ListField, index: number, value: string) => {
    const list = [...(details[field] ?? [])];
    list[index] = value;
    setDetail(field, list);
  };

  const buildChessProfile = () => {
    const c = formData.chess_profile;
    const cleaned: SportDetails = {
      playing_style: c?.playing_style?.trim() || undefined,
      season_objective: c?.season_objective?.trim() || undefined,
      key_strengths: cleanList(c?.key_strengths),
      key_weaknesses: cleanList(c?.key_weaknesses),
      improvement_focus: cleanList(c?.improvement_focus),
    };
    const empty =
      !cleaned.playing_style &&
      !cleaned.season_objective &&
      !cleaned.key_strengths?.length &&
      !cleaned.key_weaknesses?.length &&
      !cleaned.improvement_focus?.length;
    // Omitted when empty (works before the column exists), null to clear a saved one
    return empty ? (profile?.chess_profile ? null : undefined) : cleaned;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const d of ['simple', 'double', 'mixte'] as const) {
      const r = disciplineRanking(formData, d);
      const values = { ...r.rank_thresholds };
      const current = findBadmintonRank(r.current_ranking);
      const target = findBadmintonRank(r.target_ranking);
      if (target && String(r.target_points ?? '').trim()) values[target] = r.target_points!;
      let previous = -Infinity;
      for (const rank of current && target ? rankPath(current, target).slice(1) : []) {
        const raw = values[rank];
        if (raw == null || String(raw).trim() === '') continue;
        const value = pointValue(raw);
        if (value === null || value < 0 || value < previous) {
          setError(`Vérifiez les seuils en ${DISCIPLINE_LABELS[d].toLowerCase()} : ils doivent être positifs et ne pas diminuer avec les classements.`);
          return;
        }
        previous = value;
      }
    }
    setSaving(true);
    setError('');

    try {
      const url = profile?.id ? `/api/player-profile/${profile.id}` : '/api/player-profile';
      const method = profile?.id ? 'PUT' : 'POST';

      const response = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          // Omitted when empty (works before the column exists), null to clear a saved one
          target_ranking: formData.target_ranking?.trim().toUpperCase() || (profile?.target_ranking ? null : undefined),
          badminton_current_points: parsePoints(formData.badminton_current_points, profile?.badminton_current_points),
          badminton_target_points: parsePoints(formData.badminton_target_points, profile?.badminton_target_points),
          chess_current_ranking: formData.chess_current_ranking?.trim() || (profile?.chess_current_ranking ? null : undefined),
          chess_target_ranking: formData.chess_target_ranking?.trim() || (profile?.chess_target_ranking ? null : undefined),
          key_strengths: formData.key_strengths?.filter(s => s.trim()),
          key_weaknesses: formData.key_weaknesses?.filter(w => w.trim()),
          improvement_focus: formData.improvement_focus?.filter(f => f.trim()),
          chess_profile: buildChessProfile(),
          badminton_rankings: buildRankings(),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Erreur lors de la sauvegarde');
      }

      const data = await response.json();
      setProfile(data.data);
      setIsEditing(false);
      onSaved?.(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    if (startEditing) return null;
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-center">
          <div className="inline-block animate-spin text-3xl mb-3">⌛</div>
          <p className="text-gray-600">Chargement du profil...</p>
        </div>
      </div>
    );
  }

  if (!profile && !isEditing) {
    return (
      <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl shadow-lg p-8 text-center">
        <div className="text-5xl mb-4">👤</div>
        <h3 className="text-2xl font-bold text-gray-800 mb-2">Profil Joueur</h3>
        <p className="text-gray-600 mb-4">Créez votre profil pour mieux tracker votre progression</p>
        <button
          onClick={() => setIsEditing(true)}
          className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 transition"
        >
          ➕ Créer mon profil
        </button>
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-6 flex justify-between items-center sticky top-0 z-10">
            <div>
              <h3 className="text-3xl font-black">👤 Mon Profil</h3>
              <p className="text-blue-100 text-sm mt-1">{profile ? 'Mettez à jour' : 'Créez'} votre profil joueur</p>
            </div>
            <button
              onClick={() => {
                setIsEditing(false);
                if (onClose) onClose();
                else if (!profile) loadProfile();
              }}
              className="text-white hover:bg-white/20 rounded-full p-2 transition"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            {error && (
              <div className="bg-red-100 border-2 border-red-300 rounded-lg p-4 text-red-700 font-semibold">
                ❌ {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Prénom</label>
                <input
                  type="text"
                  name="first_name"
                  value={formData.first_name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 rounded-lg border-2 border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ex: Jean"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Nom</label>
                <input
                  type="text"
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 rounded-lg border-2 border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ex: Dupont"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Âge</label>
                <input
                  type="number"
                  name="age"
                  value={formData.age || ''}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 rounded-lg border-2 border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ex: 25"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Sports</label>
                <div className="space-y-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.sports?.includes('badminton') || false}
                      onChange={(e) => {
                        setFormData(prev => ({
                          ...prev,
                          sports: e.target.checked
                            ? [...(prev.sports || []), 'badminton']
                            : (prev.sports || []).filter(s => s !== 'badminton'),
                        }));
                      }}
                      className="w-5 h-5 cursor-pointer"
                    />
                    <span className="text-gray-700">🏸 Badminton</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.sports?.includes('chess') || false}
                      onChange={(e) => {
                        setFormData(prev => ({
                          ...prev,
                          sports: e.target.checked
                            ? [...(prev.sports || []), 'chess']
                            : (prev.sports || []).filter(s => s !== 'chess'),
                        }));
                      }}
                      className="w-5 h-5 cursor-pointer"
                    />
                    <span className="text-gray-700">♟️ Échecs</span>
                  </label>
                </div>
              </div>
            </div>

            {selectedSports.length > 1 && (
              <div className="flex gap-2">
                {selectedSports.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setEditSport(s)}
                    className={`flex-1 px-3 py-2 rounded-lg font-bold text-sm transition ${
                      activeSport === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {SPORT_LABELS[s]}
                  </button>
                ))}
              </div>
            )}

            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-6 border-2 border-blue-200">
              <label className="block text-sm font-bold text-blue-900 mb-2">Style de Jeu</label>
              <input
                type="text"
                value={details.playing_style || ''}
                onChange={e => setDetail('playing_style', e.target.value)}
                className="w-full px-4 py-2 rounded-lg border-2 border-blue-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder={playStyleExample([activeSport])}
              />
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6 border-2 border-purple-200">
              <label className="block text-sm font-bold text-purple-900 mb-2">Objectif de Saison</label>
              <textarea
                value={details.season_objective || ''}
                onChange={e => setDetail('season_objective', e.target.value)}
                className="w-full px-4 py-2 rounded-lg border-2 border-purple-300 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent h-20 resize-none"
                placeholder={seasonGoalExample([activeSport])}
              />
            </div>

            {activeSport === 'badminton' && (
            <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl p-4 sm:p-6 border-2 border-indigo-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <DisciplinePicker
                  value={rankDiscipline}
                  onChange={setRankDiscipline}
                  label="🏸 Classement en"
                  labelClassName="block text-sm font-bold text-indigo-900 mb-2"
                />
                <p className="text-xs text-indigo-800 mt-2">
                  La FFBaD classe chaque joueur séparément en simple, double et mixte.
                </p>
              </div>
              <div>
                <label className="block text-sm font-bold text-indigo-900 mb-2">🏸 Classement actuel ({DISCIPLINE_LABELS[rankDiscipline].toLowerCase()})</label>
                <input
                  type="text"
                  list="badminton-ranks"
                  value={ranking.current_ranking || ''}
                  onChange={e => setRanking('current_ranking', e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border-2 border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: P11"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-indigo-900 mb-2">🎯 Classement visé</label>
                <input
                  type="text"
                  list="badminton-ranks"
                  value={ranking.target_ranking || ''}
                  onChange={e => setRanking('target_ranking', e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border-2 border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: R6"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-indigo-900 mb-2">📊 Mes points (cote)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={ranking.current_points ?? ''}
                  onChange={e => setRanking('current_points', e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border-2 border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: 420"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-indigo-900 mb-2">🚩 Points pour l&apos;objectif</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={ranking.target_points ?? ''}
                  onChange={e => setRanking('target_points', e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border-2 border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: 600"
                />
              </div>
              <p className="sm:col-span-2 text-xs text-indigo-800">
                Cote à vérifier sur{' '}
                <a href="https://myffbad.fr/seuils-de-classement" target="_blank" rel="noopener noreferrer" className="underline font-semibold">MyFFBaD</a>.
                La cote saisie sert de référence : seuls les matchs datés après son enregistrement sont ajoutés à la courbe.
              </p>
              <div className="sm:col-span-2 space-y-2">
                <label htmlFor="threshold-category" className="block text-sm font-bold text-indigo-900">Catégorie de classement MyFFBaD</label>
                <div className="flex flex-wrap gap-2">
                  <select
                    id="threshold-category"
                    value={thresholdCategory}
                    onChange={e => {
                      const value = e.target.value;
                      if (value === '' || value === 'men' || value === 'women') setThresholdCategory(value);
                    }}
                    disabled={loadingThresholds}
                    className="px-3 py-2 rounded-lg border-2 border-indigo-300 bg-white"
                  >
                    <option value="">Choisir une catégorie</option>
                    <option value="men">Hommes</option>
                    <option value="women">Femmes</option>
                  </select>
                  <button type="button" onClick={updateThresholds} disabled={loadingThresholds}
                    className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50">
                    {loadingThresholds ? 'Chargement...' : 'Mettre à jour les seuils'}
                  </button>
                </div>
                <p className="text-xs text-indigo-800">Actualise les seuils des trois disciplines et les points des objectifs reconnus, sans modifier votre cote. Si MyFFBaD est indisponible, les valeurs Badmania sont approximatives et peuvent ne pas être à jour.</p>
                {ranking.threshold_source === 'badmania' && (
                  <p className="text-xs font-semibold text-amber-800">Seuils approximatifs Badmania : vérifiez leur actualité et les seuils officiels sur MyFFBaD.</p>
                )}
                <button type="button" onClick={() => setPasteThresholds(open => !open)}
                  aria-expanded={pasteThresholds} className="text-sm font-semibold text-indigo-700 underline">
                  Importer le tableau MyFFBaD par copier-coller
                </button>
                {pasteThresholds && (
                  <div className="space-y-2">
                    <p className="text-sm text-indigo-900">
                      Sur <a href="https://www.myffbad.fr/seuils-de-classement" target="_blank" rel="noopener noreferrer" className="underline font-semibold">MyFFBaD</a>,
                      choisissez la même catégorie que ci-dessus, copiez le tableau complet puis collez-le ici.
                    </p>
                    <label htmlFor="threshold-table" className="block text-sm font-bold text-indigo-900">Tableau MyFFBaD copié</label>
                    <textarea id="threshold-table" value={thresholdText} onChange={e => setThresholdText(e.target.value)}
                      rows={4} className="w-full rounded-lg border-2 border-indigo-300 bg-white px-3 py-2 text-gray-900"
                      placeholder="Collez le tableau complet de N1 à P12" />
                    <button type="button" onClick={importCopiedThresholds} disabled={loadingThresholds}
                      className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
                      Importer les seuils copiés
                    </button>
                  </div>
                )}
                {thresholdMessage && <p role="status" className="text-sm text-green-700">{thresholdMessage}</p>}
              </div>
              {(() => {
                const current = findBadmintonRank(ranking.current_ranking);
                const target = findBadmintonRank(ranking.target_ranking);
                const intermediate = current && target ? rankPath(current, target).slice(1, -1) : [];
                return intermediate.length > 0 ? (
                  <div className="sm:col-span-2">
                    <p className="text-sm font-bold text-indigo-900 mb-2">Paliers intermédiaires (facultatifs)</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {intermediate.map(rank => (
                        <label key={rank} className="text-sm font-semibold text-indigo-900">
                          {rank} · points
                          <input
                            type="text"
                            inputMode="decimal"
                            value={ranking.rank_thresholds?.[rank] ?? ''}
                            onChange={e => setThreshold(rank, e.target.value)}
                            className="mt-1 w-full px-3 py-2 rounded-lg border-2 border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}
              <datalist id="badminton-ranks">
                {BADMINTON_RANKS.map(rank => (
                  <option key={rank} value={rank} />
                ))}
              </datalist>
            </div>
            )}

            {activeSport === 'chess' && (
            <div className="bg-gradient-to-br from-violet-50 to-violet-100 rounded-xl p-6 border-2 border-violet-200 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-violet-900 mb-2">♟️ Elo actuel</label>
                <input
                  type="text"
                  inputMode="numeric"
                  name="chess_current_ranking"
                  list="chess-elos"
                  value={formData.chess_current_ranking || ''}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 rounded-lg border-2 border-violet-300 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                  placeholder="Ex: 1500"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-violet-900 mb-2">🎯 Elo visé</label>
                <input
                  type="text"
                  inputMode="numeric"
                  name="chess_target_ranking"
                  list="chess-elos"
                  value={formData.chess_target_ranking || ''}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 rounded-lg border-2 border-violet-300 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                  placeholder="Ex: 1700"
                />
              </div>
              <datalist id="chess-elos">
                {CHESS_ELO_SUGGESTIONS.map(elo => (
                  <option key={elo} value={elo} />
                ))}
              </datalist>
            </div>
            )}

            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border-2 border-green-200">
              <h4 className="text-lg font-bold text-green-900 mb-4">💪 3 Points Forts Majeurs</h4>
              <div className="space-y-3">
                {(details.key_strengths || []).map((strength, i) => (
                  <SuggestInput
                    key={`strength-${i}`}
                    value={strength}
                    onChange={(value) => handleArrayChange('key_strengths', i, value)}
                    suggestions={suggestions.strengths}
                    exclude={(details.key_strengths || []).filter((_, j) => j !== i)}
                    className="w-full px-4 py-2 rounded-lg border-2 border-green-300 bg-white focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder={`ex. ${exampleForSports([activeSport], 'strengths', i)}`}
                  />
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-6 border-2 border-red-200">
              <h4 className="text-lg font-bold text-red-900 mb-4">⚠️ 3 Points Faibles Majeurs</h4>
              <div className="space-y-3">
                {(details.key_weaknesses || []).map((weakness, i) => (
                  <SuggestInput
                    key={`weakness-${i}`}
                    value={weakness}
                    onChange={(value) => handleArrayChange('key_weaknesses', i, value)}
                    suggestions={suggestions.weaknesses}
                    exclude={(details.key_weaknesses || []).filter((_, j) => j !== i)}
                    className="w-full px-4 py-2 rounded-lg border-2 border-red-300 bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder={`ex. ${exampleForSports([activeSport], 'weaknesses', i)}`}
                  />
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 rounded-xl p-6 border-2 border-yellow-200">
              <h4 className="text-lg font-bold text-yellow-900 mb-4">🎯 3 Domaines Prioritaires de Progression</h4>
              <div className="space-y-3">
                {(details.improvement_focus || []).map((focus, i) => (
                  <SuggestInput
                    key={`focus-${i}`}
                    value={focus}
                    onChange={(value) => handleArrayChange('improvement_focus', i, value)}
                    suggestions={suggestions.improvement_axes}
                    exclude={(details.improvement_focus || []).filter((_, j) => j !== i)}
                    className="w-full px-4 py-2 rounded-lg border-2 border-yellow-300 bg-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                    placeholder={`ex. ${exampleForSports([activeSport], 'improvements', i)}`}
                  />
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 border-2 border-gray-200">
              <label className="block text-sm font-bold text-gray-900 mb-2">📝 Biographie</label>
              <textarea
                name="bio"
                value={formData.bio || ''}
                onChange={handleInputChange}
                className="w-full px-4 py-2 rounded-lg border-2 border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent h-24 resize-none"
                placeholder="Parlez un peu de vous, votre parcours..."
              />
            </div>

            <div className="flex gap-4 pt-6">
              <button
                type="submit"
                disabled={saving || loadingThresholds}
                className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition"
              >
                {saving ? '⌛ Sauvegarde...' : '💾 Enregistrer le profil'}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-6 py-3 bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold rounded-xl transition"
              >
                Annuler
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-white to-gray-50 rounded-2xl shadow-xl p-8 border-l-4 border-purple-500">
      <div className="flex justify-between items-start mb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="text-5xl">👤</div>
            <div>
              <h2 className="text-3xl font-black text-gray-800">
                {profile?.first_name} {profile?.last_name}
              </h2>
              <p className="text-purple-600 font-semibold">
                {profile?.sports && profile.sports.length > 0
                  ? profile.sports.map(s => s === 'badminton' ? '🏸 Badminton' : '♟️ Échecs').join(', ')
                  : 'Sport à définir'}
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={() => setIsEditing(true)}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 transition"
        >
          ✏️ Modifier
        </button>
      </div>

      {profile?.age && (
        <p className="text-gray-700 mb-2">
          <span className="font-semibold">Âge:</span> {profile.age} ans
        </p>
      )}

      {profile?.playing_style && (
        <div className="bg-blue-50 rounded-lg p-4 mb-4 border border-blue-200">
          <p className="text-sm font-semibold text-blue-900 mb-1">Style de Jeu</p>
          <p className="text-blue-800">{profile.playing_style}</p>
        </div>
      )}

      {profile?.season_objective && (
        <div className="bg-purple-50 rounded-lg p-4 mb-4 border border-purple-200">
          <p className="text-sm font-semibold text-purple-900 mb-1">Objectif de Saison</p>
          <p className="text-purple-800">{profile.season_objective}</p>
        </div>
      )}

      {profile?.current_ranking && (
        <div className="bg-indigo-50 rounded-lg p-4 mb-4 border border-indigo-200">
          <p className="text-sm font-semibold text-indigo-900 mb-1">🏆 Classement Actuel</p>
          <p className="text-indigo-800 font-bold text-lg">{profile.current_ranking}</p>
        </div>
      )}

      {profile?.chess_current_ranking && (
        <div className="bg-violet-50 rounded-lg p-4 mb-4 border border-violet-200">
          <p className="text-sm font-semibold text-violet-900 mb-1">♟️ Elo Actuel</p>
          <p className="text-violet-800 font-bold text-lg">{profile.chess_current_ranking}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        {profile?.key_strengths && profile.key_strengths.length > 0 && (
          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
            <p className="text-sm font-semibold text-green-900 mb-2">💪 Forces</p>
            <ul className="space-y-1">
              {profile.key_strengths.map((s, i) => (
                <li key={i} className="text-sm text-green-800">✓ {s}</li>
              ))}
            </ul>
          </div>
        )}

        {profile?.key_weaknesses && profile.key_weaknesses.length > 0 && (
          <div className="bg-red-50 rounded-lg p-4 border border-red-200">
            <p className="text-sm font-semibold text-red-900 mb-2">⚠️ Faiblesses</p>
            <ul className="space-y-1">
              {profile.key_weaknesses.map((w, i) => (
                <li key={i} className="text-sm text-red-800">✗ {w}</li>
              ))}
            </ul>
          </div>
        )}

        {profile?.improvement_focus && profile.improvement_focus.length > 0 && (
          <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
            <p className="text-sm font-semibold text-yellow-900 mb-2">🎯 Axes Prioritaires</p>
            <ul className="space-y-1">
              {profile.improvement_focus.map((f, i) => (
                <li key={i} className="text-sm text-yellow-800">→ {f}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {profile?.bio && (
        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
          <p className="text-sm font-semibold text-gray-900 mb-2">📝 Biographie</p>
          <p className="text-gray-800">{profile.bio}</p>
        </div>
      )}
    </div>
  );
}
