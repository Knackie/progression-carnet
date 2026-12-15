'use client';

import { useState } from 'react';
import { ENCOURAGEMENTS, pickEncouragement, timeGreeting } from '@/lib/encouragements';
import { usePlayerProfileResource } from '@/lib/useCachedResource';

const LAST_PHRASE_KEY = 'last-encouragement';

// Affiché une fois le tableau de bord monté côté client (après vérification de la session)
export default function Greeting() {
  const { data: profile } = usePlayerProfileResource<{ first_name?: string }>();
  const firstName = profile?.first_name?.trim();

  const [index, setIndex] = useState(() => {
    const previous = Number(localStorage.getItem(LAST_PHRASE_KEY));
    const next = pickEncouragement(Number.isInteger(previous) ? previous : undefined);
    localStorage.setItem(LAST_PHRASE_KEY, String(next));
    return next;
  });

  const another = () => {
    const next = pickEncouragement(index);
    localStorage.setItem(LAST_PHRASE_KEY, String(next));
    setIndex(next);
  };

  return (
    <div className="mb-4 sm:mb-6 rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm sm:text-base font-semibold opacity-90">
          {timeGreeting()}
          {firstName ? ` ${firstName}` : ''} 👋
        </p>
        <p className="text-base sm:text-xl font-bold leading-snug">{ENCOURAGEMENTS[index]}</p>
      </div>
      <button
        type="button"
        onClick={another}
        className="shrink-0 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 transition w-9 h-9 flex items-center justify-center"
        title="Une autre phrase"
        aria-label="Afficher une autre phrase d'encouragement"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-3-6.7" />
          <polyline points="21 3 21 9 15 9" />
        </svg>
      </button>
    </div>
  );
}
