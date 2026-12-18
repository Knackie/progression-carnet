'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { authFetch } from '@/lib/authFetch';

interface Suggestion {
  id: string;
  message: string;
  created_at: string;
}

export default function SuggestionsPage() {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  const loadInbox = useCallback(async () => {
    try {
      const response = await authFetch('/api/suggestions');
      const data: { isAdmin?: boolean; suggestions?: Suggestion[]; error?: string } = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossible de charger la boîte à suggestions.');
      setLoadError('');
      setIsAdmin(data.isAdmin === true);
      setSuggestions(data.suggestions ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Impossible de charger la boîte à suggestions.');
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadInbox(); }, [loadInbox]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    setSent(false);
    setSending(true);
    try {
      const response = await authFetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data: { error?: string } = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossible d’envoyer la suggestion.');
      setMessage('');
      setSent(true);
      if (isAdmin) await loadInbox();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Impossible d’envoyer la suggestion.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-950 dark:to-blue-950 px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link href="/dashboard" className="text-sm font-semibold text-purple-700 dark:text-purple-300 hover:underline">
          ← Retour au tableau de bord
        </Link>
        <section className="rounded-2xl bg-white dark:bg-gray-800 p-6 shadow-lg">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">💡 Proposer une idée</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            Une idée pour améliorer le site ? Envoie-la à l&apos;équipe. Évite les informations sensibles ou privées.
          </p>
          <form onSubmit={submit} className="mt-5 space-y-3">
            <label htmlFor="suggestion" className="block text-sm font-semibold text-gray-800 dark:text-gray-200">
              Ta suggestion
            </label>
            <textarea id="suggestion" required minLength={5} maxLength={2000} rows={5}
              value={message} onChange={event => setMessage(event.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white"
              placeholder="J’aimerais voir…" />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Votre compte est associé à l&apos;envoi ; seuls les administrateurs autorisés peuvent lire les suggestions.
            </p>
            {submitError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{submitError}</p>}
            {sent && <p role="status" className="text-sm text-green-700 dark:text-green-300">Merci, ta suggestion a bien été envoyée !</p>}
            <button type="submit" disabled={sending}
              className="rounded-lg bg-purple-600 px-5 py-2 font-semibold text-white hover:bg-purple-700 disabled:opacity-50">
              {sending ? 'Envoi…' : 'Envoyer mon idée'}
            </button>
          </form>
        </section>
        {loadError && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950 p-4 text-sm text-red-700 dark:text-red-300">{loadError}</p>}
        {isAdmin && (
          <section className="rounded-2xl bg-white dark:bg-gray-800 p-6 shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Boîte à suggestions</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Les 100 suggestions les plus récentes, visibles uniquement par les administrateurs autorisés.</p>
            {suggestions.length === 0 ? (
              <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">Aucune suggestion pour le moment.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {suggestions.map(suggestion => (
                  <li key={suggestion.id} className="rounded-lg bg-gray-50 dark:bg-gray-900 p-4">
                    <time className="text-xs text-gray-500 dark:text-gray-400" dateTime={suggestion.created_at}>
                      {new Date(suggestion.created_at).toLocaleString('fr-FR')}
                    </time>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-800 dark:text-gray-200">{suggestion.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
