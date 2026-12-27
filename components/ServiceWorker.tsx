'use client';

import { useEffect } from 'react';

// En développement, une copie locale des pages masquerait les modifications en cours.
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch(err => console.error('Mode hors ligne indisponible :', err));
  }, []);

  return null;
}
