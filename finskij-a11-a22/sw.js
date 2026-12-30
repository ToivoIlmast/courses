// Офлайн-режим: страницы сначала из сети, звук и шрифты сначала из памяти телефона.
const V = 'suomi-2', CORE = ['./', 'index.html', 'style.css', 'app.js', 'helper.js', 'course.js'];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('suomi-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  const keep = async res => { if (res.status === 200) (await caches.open(V)).put(u.pathname, res.clone()); return res; };
  if (/\/(audio|fonts)\//.test(u.pathname)) e.respondWith(caches.match(u.pathname).then(m => m || fetch(r).then(keep)));
  else e.respondWith(fetch(r).then(keep).catch(() => caches.match(u.pathname).then(m => m || caches.match('index.html'))));
});
