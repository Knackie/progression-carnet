'use client';

import { useRouter } from 'next/navigation';
import PlayerProfile from '@/components/PlayerProfile';

export default function ProfileSetupPage() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-4 dark:from-gray-950 dark:to-blue-950">
      <div className="mx-auto max-w-2xl py-10 text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Bienvenue !</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">Créez votre profil pour commencer.</p>
        <div className="mt-6">
          <PlayerProfile startEditing onboarding onSaved={() => router.replace('/dashboard')} />
        </div>
      </div>
    </main>
  );
}
