'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { authFetch } from '@/lib/authFetch';

const CONFIRMATION = 'SUPPRIMER';
const noSubscription = () => () => {};

function storedEmail(): string {
  try {
    if (!localStorage.getItem('sb-session')) return '';
    return JSON.parse(localStorage.getItem('sb-user') || 'null')?.email ?? '';
  } catch {
    return '';
  }
}

export default function DeleteAccount() {
  const email = useSyncExternalStore(noSubscription, storedEmail, () => '');
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setError('');
    try {
      const response = await authFetch('/api/account', { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'La suppression a échoué.');
      }
      // Session, copies locales, entrées en attente et réglages : tout concernait ce compte
      localStorage.clear();
      setDeleted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La suppression a échoué.');
    } finally {
      setDeleting(false);
    }
  };

  if (deleted) {
    return (
      <div role="status" className="rounded-xl border-2 border-green-300 bg-green-50 p-4 text-green-900">
        <p className="font-bold">Votre compte et vos données ont été supprimés.</p>
        <Link href="/" className="mt-2 inline-block font-semibold underline">Retour à l’accueil</Link>
      </div>
    );
  }

  if (!email) {
    return (
      <p>
        <Link href="/auth/login" className="font-semibold text-purple-700 underline dark:text-purple-300">
          Connectez-vous
        </Link>
        , puis revenez sur cette page pour supprimer votre compte immédiatement. Le lien se trouve en bas de votre profil.
      </p>
    );
  }

  return (
    <form onSubmit={handleDelete} className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
      <p>
        Vous allez supprimer le compte <strong className="[overflow-wrap:anywhere]">{email}</strong>. Cette action est immédiate et définitive.
      </p>
      <label className="mt-4 block font-semibold" htmlFor="delete-confirmation">
        Pour confirmer, écrivez {CONFIRMATION}
      </label>
      <input
        id="delete-confirmation"
        value={typed}
        onChange={e => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        className="mt-2 w-full rounded-lg border-2 border-red-300 bg-white px-4 py-3 text-gray-900"
      />
      {error && <p role="alert" className="mt-3 font-semibold">⚠️ {error}</p>}
      <button
        type="submit"
        disabled={deleting || typed.trim().toUpperCase() !== CONFIRMATION}
        className="mt-4 w-full rounded-lg bg-red-600 px-4 py-3 font-bold text-white disabled:opacity-50"
      >
        {deleting ? 'Suppression en cours…' : 'Supprimer définitivement mon compte'}
      </button>
    </form>
  );
}
