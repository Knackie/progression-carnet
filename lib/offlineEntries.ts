import { NetworkError, SessionExpiredError, authFetch } from './authFetch.ts';
import { userScope } from './userScope.ts';

// Entrées saisies sans réseau : gardées sur l'appareil, puis envoyées dès que possible.
// Chaque entrée porte un identifiant choisi ici et utilisé comme clé en base : si une réponse
// se perd en route, le nouvel envoi ne crée pas de doublon.

export interface PendingEntry {
  id: string;
  payload: Record<string, unknown>;
  /** Refus du serveur : l'entrée reste ici pour que l'utilisateur décide. */
  error?: string;
}

export const PENDING_CHANGED = 'pending-entries-changed';
const SEND_TIMEOUT_MS = 15_000;

const storageKey = (scope = userScope()) => `pending-entries:${scope}`;

export const readPendingRaw = (scope?: string) => localStorage.getItem(storageKey(scope)) ?? '';

export function parsePending(raw: string): PendingEntry[] {
  try {
    const list = JSON.parse(raw || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function updatePending(scope: string, update: (list: PendingEntry[]) => PendingEntry[]) {
  localStorage.setItem(storageKey(scope), JSON.stringify(update(parsePending(readPendingRaw(scope)))));
  window.dispatchEvent(new Event(PENDING_CHANGED));
}

export const removePending = (id: string, scope = userScope()) =>
  updatePending(scope, list => list.filter(e => e.id !== id));

// crypto.randomUUID n'existe qu'en HTTPS ou sur localhost
function newId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

const postEntry = ({ id, payload }: PendingEntry) =>
  authFetch('/api/entries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, id }),
    signal: AbortSignal.timeout?.(SEND_TIMEOUT_MS),
  });

async function errorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return body?.error || 'Erreur lors de la création';
}

/**
 * Envoie l'entrée, ou la garde sur l'appareil si le réseau manque.
 * `keepLocal` évite d'attendre à nouveau quand un envoi vient déjà d'échouer (tournoi).
 */
export async function createEntry(
  payload: Record<string, unknown>,
  { keepLocal = false } = {}
): Promise<'sent' | 'pending'> {
  const entry: PendingEntry = { id: newId(), payload };

  if (!keepLocal && navigator.onLine) {
    try {
      const response = await postEntry(entry);
      if (!response.ok) throw new Error(await errorMessage(response));
      return 'sent';
    } catch (err) {
      if (!(err instanceof NetworkError)) throw err;
    }
  }

  try {
    updatePending(userScope(), list => [...list, entry]);
  } catch {
    throw new Error("Pas de réseau, et l'appareil n'a plus de place pour garder cette entrée.");
  }
  return 'pending';
}

export interface SendResult {
  sent: number;
  /** Raison à afficher quand l'utilisateur doit agir. */
  blocked: string;
}

let sendInFlight: Promise<SendResult> | null = null;

/** Envoie les entrées en attente. Les appels simultanés partagent le même envoi. */
export function sendPending(): Promise<SendResult> {
  sendInFlight ??= sendAll().finally(() => {
    sendInFlight = null;
  });
  return sendInFlight;
}

async function sendAll(): Promise<SendResult> {
  const scope = userScope();
  let sent = 0;

  for (const entry of parsePending(readPendingRaw(scope))) {
    // Un autre compte s'est connecté entre-temps : ces entrées ne sont pas les siennes
    if (userScope() !== scope) break;

    let response: Response;
    try {
      response = await postEntry(entry);
    } catch (err) {
      if (err instanceof SessionExpiredError) return { sent, blocked: 'Reconnectez-vous pour envoyer ces entrées.' };
      break;
    }

    if (response.ok) {
      removePending(entry.id, scope);
      sent += 1;
    } else if (response.status === 401 || response.status === 429 || response.status >= 500) {
      break;
    } else {
      const error = await errorMessage(response);
      updatePending(scope, list => list.map(e => (e.id === entry.id ? { ...e, error } : e)));
    }
  }

  return { sent, blocked: '' };
}
