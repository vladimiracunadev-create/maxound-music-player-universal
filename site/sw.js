// Retires the service worker that the app registered here before 0.3.0, when
// the app lived at the site root. The app now lives in /app/ with its own worker.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(/^maxound-\d/.test(k))await caches.delete(k);
 await self.registration.unregister();
 for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url);
})()));
