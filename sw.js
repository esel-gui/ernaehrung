const CACHE='ernaehrung-0.21';
const FILES=['./','index.html','app.css','app.js','ui.js','prefs.js','icons.js','db.js','units.js','nutrition.js','backup.js','foods.js','bls.json','off.js','diary.js','recipes.js','suggestions.js','goals.js','trends.js','scanner.js','online.js','zxing-reader.js','zxing_reader.wasm','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ernaehrung-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('message',e=>{if(e.data==='update')skipWaiting()});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 if(/\/s\d\.jpg$/.test(new URL(e.request.url).pathname))return e.respondWith(caches.open(CACHE).then(async c=>await c.match(e.request)??fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r})));
 e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
