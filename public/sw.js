// Ouvre l'application sans réseau.
// - Pages : réseau d'abord, copie locale si le réseau manque ou tarde trop.
// - Fichiers /_next/static : leur nom change à chaque version, la copie locale est donc toujours bonne.
// - /api : jamais intercepté. Les données passent par lib/useCachedResource et lib/offlineEntries.
const PAGES = 'pages-v1';
const ASSETS = 'assets-v1';
const SLOW_NETWORK_MS = 4000;
const OFFLINE_PAGE = '/offline.html';

// Ces pages ne contiennent aucune donnée personnelle : elles les chargent une fois ouvertes.
const APP_PAGES = [
  '/dashboard',
  '/dashboard/analysis',
  '/dashboard/calculator',
  '/dashboard/chess',
  '/profile',
  '/info',
  '/confidentialite',
];

const isStatic = path => path.startsWith('/_next/static/');
const isIcon = path => /^\/(icon|apple-icon|logo|manifest\.webmanifest)/.test(path);
const isGoodPage = response =>
  response.ok && !response.redirected && (response.headers.get('content-type') || '').includes('text/html');

const assetUrls = html =>
  new Set((html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) || []).map(url => url.replaceAll('&amp;', '&')));

async function cacheAssets(urls) {
  const cache = await caches.open(ASSETS);
  await Promise.all(
    [...urls].map(async url => {
      if (await cache.match(url)) return;
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response);
    })
  );
}

// La page n'est gardée qu'une fois ses fichiers gardés : une copie locale est toujours complète.
async function storePage(path, response) {
  const urls = assetUrls(await response.clone().text());
  await cacheAssets(urls);
  await (await caches.open(PAGES)).put(path, response);
  return urls;
}

async function downloadPage(path) {
  const response = await fetch(path, { cache: 'reload' });
  if (!isGoodPage(response)) throw new Error(`Page non gardée : ${path}`);
  return storePage(path, response);
}

async function downloadAllPages() {
  const results = await Promise.allSettled(APP_PAGES.map(downloadPage));
  if (results.some(r => r.status === 'rejected')) return;

  // Toutes les pages sont à jour : on retire les scripts et styles des anciennes versions
  const used = new Set(results.flatMap(r => [...r.value]));
  const cache = await caches.open(ASSETS);
  for (const request of await cache.keys()) {
    const { pathname, search } = new URL(request.url);
    if (/\.(js|css)$/.test(pathname) && !used.has(pathname + search)) await cache.delete(request);
  }
}

// Une page dont les fichiers ont changé signale une nouvelle version du site : on met tout à jour.
async function updatePage(path, response) {
  const previous = await (await caches.open(PAGES)).match(path);
  const before = previous ? assetUrls(await previous.text()) : new Set();
  const after = await storePage(path, response);
  if (before.size !== after.size || [...after].some(url => !before.has(url))) await downloadAllPages();
}

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      await (await caches.open(PAGES)).add(new Request(OFFLINE_PAGE, { cache: 'reload' }));
      await downloadAllPages();
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter(n => n !== PAGES && n !== ASSETS).map(n => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

function handlePage(event, path) {
  const known = APP_PAGES.includes(path);
  const network = fetch(event.request);

  if (known) {
    event.waitUntil(
      network.then(response => (isGoodPage(response) ? updatePage(path, response.clone()) : undefined)).catch(() => {})
    );
  }

  event.respondWith(
    (async () => {
      const pages = await caches.open(PAGES);
      const local = known ? await pages.match(path) : undefined;
      try {
        if (!local) return await network;
        const slow = new Promise(resolve => setTimeout(resolve, SLOW_NETWORK_MS, local));
        return await Promise.race([network, slow]);
      } catch {
        return local || (await pages.match(OFFLINE_PAGE)) || Response.error();
      }
    })()
  );
}

async function handleAsset(request) {
  const cache = await caches.open(ASSETS);
  const local = await cache.match(request);
  if (local) return local;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    handlePage(event, url.pathname.replace(/(.)\/$/, '$1'));
  } else if (isStatic(url.pathname) || isIcon(url.pathname)) {
    event.respondWith(handleAsset(request));
  }
});
