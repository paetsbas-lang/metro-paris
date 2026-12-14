"use strict";
/* Service worker — Métro Paris (coque applicative hors-ligne) */
const CACHE = "metroparis-v2";
const SHELL = [
  "./",
  "./index.html",
  "./mobile.css",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png",
  "./icons/maskable-512.png",
  "../style.css",
  "../index.html",
  "../js/data.js",
  "../js/app.js",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@600;700;800&display=swap"
];
const TILE_LIMIT = 200;

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimCache(name, max){
  const c = await caches.open(name);
  const keys = await c.keys();
  if(keys.length > max){
    for(const k of keys.slice(0, keys.length - max)) await c.delete(k);
  }
}

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if(e.request.method !== "GET") return;

  if(url.hostname.endsWith("basemaps.cartocdn.com")){
    e.respondWith((async () => {
      const c = await caches.open("metroparis-tiles");
      const hit = await c.match(e.request);
      const fetchPromise = fetch(e.request).then(r => {
        if(r.ok){ c.put(e.request, r.clone()); trimCache("metroparis-tiles", TILE_LIMIT); }
        return r;
      }).catch(() => hit);
      return hit || fetchPromise;
    })());
    return;
  }

  e.respondWith((async () => {
    const cached = await caches.match(e.request);
    if(cached) return cached;
    try{
      const r = await fetch(e.request);
      if(r.ok && (url.origin === self.location.origin || url.hostname === "unpkg.com" || url.hostname.endsWith("fonts.googleapis.com") || url.hostname.endsWith("fonts.gstatic.com"))){
        const c = await caches.open(CACHE);
        c.put(e.request, r.clone());
      }
      return r;
    }catch(err){
      if(url.destination === "document" || e.request.mode === "navigate"){
        const shell = await caches.match("./index.html");
        if(shell) return shell;
      }
      throw err;
    }
  })());
});
