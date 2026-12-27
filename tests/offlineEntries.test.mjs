import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

const store = new Map();
globalThis.localStorage = {
  getItem: k => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const { createEntry, parsePending, readPendingRaw, sendPending } = await import('../lib/offlineEntries.ts');

const login = id => {
  store.set('sb-user', JSON.stringify({ id }));
  store.set('sb-session', JSON.stringify({ access_token: `token-${id}`, refresh_token: 'r' }));
};
const pending = scope => parsePending(readPendingRaw(scope));
const reply = (status, body = {}) => new Response(JSON.stringify(body), { status });

// Base simulée : l'identifiant est la clé, comme dans Postgres
let saved;
const server = async (url, init) => {
  const body = JSON.parse(init.body);
  if (saved.has(body.id)) return reply(200);
  saved.set(body.id, { ...body, token: init.headers.Authorization });
  return reply(201);
};
const noNetwork = async () => {
  throw new TypeError('Failed to fetch');
};

beforeEach(() => {
  store.clear();
  saved = new Map();
  navigator.onLine = true;
  login('ana');
});

test('avec du réseau, l’entrée part tout de suite', async () => {
  globalThis.fetch = server;
  assert.equal(await createEntry({ notes: 'ok' }), 'sent');
  assert.equal(saved.size, 1);
  assert.equal(pending().length, 0);
});

test('sans réseau, l’entrée est gardée puis envoyée une seule fois', async () => {
  globalThis.fetch = noNetwork;
  assert.equal(await createEntry({ notes: 'gymnase' }), 'pending');
  assert.equal((await sendPending()).sent, 0);
  assert.equal(pending().length, 1);

  globalThis.fetch = server;
  const [a, b] = await Promise.all([sendPending(), sendPending()]);
  assert.equal(a, b);
  assert.equal(a.sent, 1);
  assert.equal(saved.size, 1);
  assert.equal(pending().length, 0);
});

test('une réponse perdue ne crée pas de doublon', async () => {
  globalThis.fetch = async (url, init) => {
    await server(url, init);
    throw new TypeError('connexion coupée');
  };
  assert.equal(await createEntry({ notes: 'une fois' }), 'pending');
  assert.equal(saved.size, 1);

  globalThis.fetch = server;
  assert.equal((await sendPending()).sent, 1);
  assert.equal(saved.size, 1);
});

test('un refus du serveur est signalé au formulaire, sans mise en attente', async () => {
  globalThis.fetch = async () => reply(400, { error: 'Score invalide' });
  await assert.rejects(createEntry({}), /Score invalide/);
  assert.equal(pending().length, 0);
});

test('une entrée en attente refusée reste visible et ne bloque pas les suivantes', async () => {
  navigator.onLine = false;
  await createEntry({ notes: 'refusée' });
  await createEntry({ notes: 'bonne' });
  navigator.onLine = true;
  globalThis.fetch = async (url, init) =>
    JSON.parse(init.body).notes === 'refusée' ? reply(400, { error: 'Date invalide' }) : server(url, init);
  assert.equal((await sendPending()).sent, 1);
  assert.deepEqual(pending().map(e => [e.payload.notes, e.error]), [['refusée', 'Date invalide']]);
});

test('le réseau perdu pendant le renouvellement de session ne déconnecte pas', async () => {
  globalThis.fetch = async url => (url === '/api/auth/refresh' ? noNetwork() : reply(401));
  assert.equal(await createEntry({ notes: 'x' }), 'pending');
});

test('session expirée : les entrées restent et l’utilisateur est prévenu', async () => {
  navigator.onLine = false;
  await createEntry({ notes: 'x' });
  navigator.onLine = true;
  globalThis.fetch = async () => reply(401);
  assert.match((await sendPending()).blocked, /Reconnectez-vous/);
  assert.equal(pending().length, 1);
});

test('les entrées d’un compte ne partent jamais avec un autre', async () => {
  navigator.onLine = false;
  await createEntry({ notes: '1' });
  await createEntry({ notes: '2' });
  navigator.onLine = true;
  globalThis.fetch = async (url, init) => {
    const response = await server(url, init);
    login('bob');
    return response;
  };
  await sendPending();
  assert.deepEqual([...saved.values()].map(e => e.token), ['Bearer token-ana']);
  assert.equal(pending('ana').length, 1);
  assert.equal(pending('bob').length, 0);
});
