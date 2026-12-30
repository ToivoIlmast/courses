// Офлайн-режим курса го: сначала своя копия, если её нет — сеть, и копия создаётся заново.
const V='go-3',CORE=['./','index.html','icon.png','manifest.webmanifest'];
const fill=()=>caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'no-cache'}))));
self.addEventListener('install',e=>e.waitUntil(fill().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('go-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(V),m=await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?await c.match('./'):null);
    if(m)return m;
    const net=await fetch(r);          // копию удалили: берём из сети
    e.waitUntil(fill().catch(()=>{})); // и сохраняем снова
    return net;
  })());
});
