'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { PENDING_CHANGED, PendingEntry, parsePending, readPendingRaw, removePending, sendPending } from '@/lib/offlineEntries';

const RETRY_MS = 60_000;

const listen = (...events: string[]) => (onChange: () => void) => {
  events.forEach(e => window.addEventListener(e, onChange));
  return () => events.forEach(e => window.removeEventListener(e, onChange));
};
const subscribeOnline = listen('online', 'offline');
const subscribePending = listen(PENDING_CHANGED, 'storage');

const RESULTS: Record<string, string> = { win: 'Victoire', loss: 'Défaite', draw: 'Nulle' };

function describe({ payload }: PendingEntry): string {
  const date = new Date(`${payload.date}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' });
  const kind =
    payload.status === 'planned' ? 'Match à venir' : payload.entry_type === 'training' ? 'Entraînement' : 'Match';
  const result = payload.status === 'planned' ? '' : RESULTS[String(payload.match_result)];
  return [`${payload.sport === 'chess' ? '♟️' : '🏸'} ${kind}`, date, result].filter(Boolean).join(' · ');
}

/** Prévient quand le réseau manque, montre les entrées en attente et les envoie dès que possible. */
export default function OfflineStatus({ onSent }: { onSent: () => void }) {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const raw = useSyncExternalStore(subscribePending, () => readPendingRaw(), () => '');
  const pending = useMemo(() => parsePending(raw), [raw]);
  const [sending, setSending] = useState(false);
  const [blocked, setBlocked] = useState('');
  const hasPending = pending.length > 0;

  const send = useCallback(async () => {
    if (!navigator.onLine || !readPendingRaw()) return;
    setSending(true);
    try {
      const result = await sendPending();
      setBlocked(result.blocked);
      if (result.sent > 0) onSent();
    } finally {
      setSending(false);
    }
  }, [onSent]);

  useEffect(() => {
    if (!hasPending) return;
    const sendIfVisible = () => {
      if (document.visibilityState === 'visible') send();
    };
    sendIfVisible();
    // « online » ne se déclenche pas si le Wi-Fi reste connecté mais sans internet : on réessaie aussi régulièrement
    const timer = setInterval(sendIfVisible, RETRY_MS);
    window.addEventListener('online', sendIfVisible);
    document.addEventListener('visibilitychange', sendIfVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', sendIfVisible);
      document.removeEventListener('visibilitychange', sendIfVisible);
    };
  }, [hasPending, send]);

  if (online && !hasPending) return null;

  return (
    <section
      className="mb-6 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
    >
      <p role="status" className="font-bold">
        {online ? '📤 Entrées en attente d’envoi' : '📴 Pas de réseau'}
      </p>
      <p className="text-sm">
        {!online && 'Vous pouvez consulter votre carnet et ajouter des entrées. '}
        {hasPending && 'Ces entrées sont gardées sur ce téléphone et partiront dès que possible.'}
      </p>
      {blocked && <p className="mt-2 text-sm font-semibold">⚠️ {blocked}</p>}

      {hasPending && (
        <ul className="mt-3 space-y-2">
          {pending.map(entry => (
            <li key={entry.id} className="flex items-start justify-between gap-3 rounded-lg bg-amber-100 p-3 text-sm dark:bg-amber-900">
              <div className="min-w-0">
                <p className="font-semibold">{describe(entry)}</p>
                {typeof entry.payload.notes === 'string' && entry.payload.notes && (
                  <p className="line-clamp-2 break-words">{entry.payload.notes}</p>
                )}
                {entry.error && <p className="mt-1 font-semibold">⚠️ Refusée : {entry.error}</p>}
              </div>
              <button
                type="button"
                disabled={sending}
                onClick={() => {
                  if (confirm('Supprimer cette entrée ? Elle n’a pas encore été envoyée.')) removePending(entry.id);
                }}
                className="shrink-0 rounded-lg px-3 py-2 disabled:opacity-50"
                aria-label="Supprimer cette entrée en attente"
              >
                🗑️
              </button>
            </li>
          ))}
        </ul>
      )}

      {hasPending && online && (
        <button
          type="button"
          onClick={send}
          disabled={sending}
          className="mt-3 w-full rounded-lg bg-amber-800 px-4 py-3 font-bold text-white disabled:opacity-50"
        >
          {sending ? 'Envoi en cours…' : 'Envoyer maintenant'}
        </button>
      )}
    </section>
  );
}
