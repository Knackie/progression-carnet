import { authFetch } from '@/lib/authFetch';

export async function postAuthDestination(): Promise<'/profile/setup' | '/dashboard'> {
  const response = await authFetch('/api/player-profile');
  if (response.status === 404) return '/profile/setup';
  if (!response.ok) throw new Error('Impossible de vérifier votre profil. Réessayez de vous connecter.');
  return '/dashboard';
}
