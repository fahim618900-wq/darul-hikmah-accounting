/* দারুল হিকমাহ — Service Worker
 * নিরাপত্তার জন্য শুধু স্ট্যাটিক ফাইল (JS/CSS/আইকন) ক্যাশ হয়।
 * পেজ, লগইন, শিক্ষার্থী বা আর্থিক ডেটা কখনো ক্যাশ করা হয় না —
 * নেট না থাকলে শুধু offline পেজ দেখায়। */
const VERSION = "v1";
const STATIC_CACHE = "dh-static-" + VERSION;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("dh-static-") && key !== STATIC_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Supabase, Google Fonts ইত্যাদি অন্য ডোমেইনের রিকোয়েস্টে হাত দেওয়া হয় না
  if (url.origin !== self.location.origin) return;

  // পেজ নেভিগেশন: সবসময় নেটওয়ার্ক, না পেলে offline পেজ
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then(
          (res) =>
            res ||
            new Response("অফলাইন — ইন্টারনেট সংযোগ নেই", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
        )
      )
    );
    return;
  }

  // হ্যাশযুক্ত স্ট্যাটিক ফাইল ও আইকন: cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
  // বাকি সব কিছু (API, ডেটা) সরাসরি নেটওয়ার্কে যাবে
});
