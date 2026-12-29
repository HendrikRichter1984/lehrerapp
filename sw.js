// Service Worker: App offline verfügbar machen (nur eigene Dateien, keine Microsoft-/KI-Daten)
const CACHE = "lehrerapp-v1.11.0";
const DATEIEN = ["./", "./index.html", "./styles.css", "./farben.js", "./app.js", "./schueler.js", "./kalender.js", "./start.js", "./klasse.js", "./design.js", "./todo.js", "./oberstufe.js", "./sequenz.js", "./gespraech.js", "./ideen.js", "./nav.js", "./desktop.js", "./lehrplan.js", "./lehrplan-daten.json", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-32.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.searchParams.has("code") || url.searchParams.has("error")) return; // Microsoft-Anmeldung nicht abfangen
  // no-cache: immer bei GitHub nachfragen, sonst zeigt der Browser nach einer neuen Version bis zu 10 Minuten die alte
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((res) => { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, kopie)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
