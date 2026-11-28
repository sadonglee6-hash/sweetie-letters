// The build prepends the release revision and a SHA-256 manifest of the published files.
const scope = self.registration.scope;
const prefix = "sweetie-letters:" + scope + ":";
const key = prefix + revision;
const absolute = (file) => new URL(file, scope).href;
const entry = absolute("index.html");
const shell = Object.keys(files).filter(file => file === "index.html" || file.startsWith("code/"));
const assets = Object.keys(files).filter(file => !shell.includes(file));
const readyMarker = absolute(".offline-complete");
let warming;

async function olderCaches() {
  return (await caches.keys()).filter(name => name.startsWith(prefix) && name !== key).reverse();
}

async function matches(response, hash) {
  if (!response?.ok) return false;
  const bytes = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("") === hash;
}

async function ensure(file, cache, previous) {
  const url = absolute(file);
  if (await cache.match(url)) return;
  const hash = files[file];
  for (const old of previous) {
    const saved = await old.match(url);
    if (await matches(saved, hash)) {
      await cache.put(url, saved);
      return;
    }
  }
  const source = new URL(url);
  source.searchParams.set("rev", hash.slice(0, 16));
  const fresh = await fetch(source, { cache: "reload" });
  if (!(await matches(fresh, hash))) throw Error("Release asset mismatch: " + file);
  await cache.put(url, fresh);
}

async function warm(list, cache, previous) {
  for (let i = 0; i < list.length; i += 8)
    await Promise.all(list.slice(i, i + 8).map(file => ensure(file, cache, previous)));
}

function finishOffline() {
  if (!warming) warming = (async () => {
    const cache = await caches.open(key);
    if (await cache.match(readyMarker)) return;
    const previous = await Promise.all((await olderCaches()).map(name => caches.open(name)));
    await warm(assets, cache, previous);
    await cache.put(readyMarker, new Response(revision));
    // The last version can still be open in another tab with a lazy module left to load.
    const [, ...obsolete] = await olderCaches();
    await Promise.all(obsolete.map(name => caches.delete(name)));
  })().catch(() => { warming = undefined; });
  return warming;
}

self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(key);
  const previous = await Promise.all((await olderCaches()).map(name => caches.open(name)));
  await warm(shell, cache, previous);
  if (!previous.length) {
    await warm(assets, cache, previous);
    await cache.put(readyMarker, new Response(revision));
  }
  await self.skipWaiting();
})()));

self.addEventListener("activate", event => event.waitUntil((async () => {
  const upgrading = (await olderCaches()).length > 0;
  await self.clients.claim();
  if (!upgrading) return;
  for (const tab of await self.clients.matchAll({type: "window"})) {
    const url = new URL(tab.url);
    if (url.href.startsWith(scope) && ["", "#home", "#street"].includes(url.hash)) {
      // Navigation will dispatch a fetch to this worker after activation, so it
      // must not be awaited by the activation event itself.
      tab.navigate(tab.url).catch(() => {});
    }
  }
})()));

async function openGame() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = new URL(entry);
    url.searchParams.set("check", String(Math.floor(Date.now() / 60000)));
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (response.ok && response.headers.get("content-type")?.includes("text/html")) return response;
  } catch {
    // A complete, verified entry is installed before this worker takes control.
  } finally {
    clearTimeout(timer);
  }
  return (await caches.open(key)).match(entry);
}

self.addEventListener("message", event => {
  if (event.data === "warm-offline") event.waitUntil(finishOffline());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  if (request.mode === "navigate") {
    event.respondWith(openGame());
    event.waitUntil(finishOffline());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(key);
    const saved = await cache.match(request);
    if (saved) return saved;
    const file = request.url.slice(scope.length);
    if (Object.hasOwn(files, file)) {
      // Mutable artwork may have changed even when its filename has not.
      const previous = await Promise.all((await olderCaches()).map(name => caches.open(name)));
      try {
        await ensure(file, cache, previous);
        return await cache.match(request);
      } catch {
        for (const old of previous) {
          const fallback = await old.match(request);
          if (fallback) return fallback;
        }
      }
    } else if (file.startsWith("code/")) {
      for (const name of await olderCaches()) {
        const old = await (await caches.open(name)).match(request);
        if (old) return old;
      }
    }
    return fetch(request);
  })());
});
