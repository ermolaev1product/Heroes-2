'use strict';
const VERSION='amber-local-v114', root=new URL(self.registration.scope);
const shell=new URL('./',root).href;
const FILES=[
 'style.css','troops.css?v=83.1','classic.css?v=114.1','flag-title.css?v=1','game.mjs?v=114','party-resume.mjs','battle-motion.mjs?v=93','battle-guide.mjs?v=93','art.mjs?v=113','atlas-worker.mjs?v=113','terrain-worker.mjs?v=113','first-steps.mjs?v=60','map-description.mjs','landscape-composition.mjs','rival-development.mjs?v=111','rules.mjs?v=111','rival-plan.mjs?v=81','road-diplomacy.mjs?v=111','battle-outlook.mjs?v=86','scout-vision.mjs?v=79','fog-bank.mjs?v=62','classic-ground.mjs?v=41','classic-ground.mjs?v=19','scenarios.mjs?v=111','nearby-loot.mjs?v=92','hero-growth.mjs','kingdoms.mjs?v=81','art/kingdom-units/boar.svg','art/kingdom-units/bone-dragon.svg','art/kingdom-units/centaur.svg','art/kingdom-units/cyclops.svg','art/kingdom-units/dragon.svg','art/kingdom-units/druid.svg','art/kingdom-units/dwarf.svg','art/kingdom-units/elf.svg','art/kingdom-units/gargoyle.svg','art/kingdom-units/giant.svg','art/kingdom-units/goblin.svg','art/kingdom-units/golem.svg','art/kingdom-units/griffin.svg','art/kingdom-units/halfling.svg','art/kingdom-units/hydra.svg','art/kingdom-units/lich.svg','art/kingdom-units/mage.svg','art/kingdom-units/minotaur.svg','art/kingdom-units/mummy.svg','art/kingdom-units/ogre.svg','art/kingdom-units/orc.svg','art/kingdom-units/phoenix.svg','art/kingdom-units/roc.svg','art/kingdom-units/skeleton.svg','art/kingdom-units/sprite.svg','art/kingdom-units/troll.svg','art/kingdom-units/unicorn.svg','art/kingdom-units/vampire.svg','art/kingdom-units/wolf.svg','art/kingdom-units/zombie.svg','art/kingdoms/barbarian.svg','art/kingdoms/necromancer.svg','art/kingdoms/sorceress.svg','art/kingdoms/warlock.svg','art/kingdoms/wizard.svg','party-heroes.mjs?v=111','adventure-objectives.mjs?v=111','adventure-motion.mjs?v=51','campaign-progress.mjs?v=41','campaign-chapters.mjs?v=41','achievements.mjs?v=41','classic-ui.mjs','troop-reference.mjs?v=41',
 'knight-town.mjs?v=111','relief-light.mjs','scene-ground.mjs','march-sound.mjs?v=112','woodland.mjs?v=49','map-detail.mjs?v=41','install.mjs?v=64','map-camera.mjs?v=41','manifest.webmanifest',
 'art/troops/peasant.svg','art/hero-afoot.svg','art/troops/bow.webp','art/troops/pike.webp','art/troops/sword.webp','art/troops/rider.webp','art/troops/paladin.webp',
 'art/amber-alley.webp','art/amber-town-day.webp','art/map-atlas.webp','art/army-atlas.webp','art/terrain-painted.webp','art/adventure-painted.webp','art/riders-march.webp',
 'art/menu-sign.svg','art/carved-corner.svg','art/carved-vine.svg','art/ground-1996.webp','art/woodland-detail.webp','art/battle-lands.webp','art/battle-units.webp','art/app-192.png','art/app-512.png'
].map(p=>new URL(p,root).href);
async function isGame(r){
 return !!(r.ok&&!r.redirected&&r.url.startsWith(root.origin)&&r.headers.get('content-type')?.includes('text/html')&&(await r.clone().text()).includes('id="frontMenu"'));
}
const cacheableAsset=r=>r.ok&&!r.redirected&&!r.headers.get('content-type')?.includes('text/html');
const fileURLs=new Set(FILES);
function fetchOfflineAsset(url){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6000);
 return fetch(url,{signal:abort.signal,credentials:'same-origin'}).finally(()=>clearTimeout(timer));
}
async function installAssets(){
 const cache=await caches.open(VERSION);
 // Reuse the HTTP cache and limit background prefetch concurrency. The first paint
 // never waits for installation. Auth HTML is never cached as a game or asset.
 let next=0;
 const lane=async()=>{
  while(next<FILES.length){
   const url=FILES[next++];
   try{const r=await fetchOfflineAsset(url);if(cacheableAsset(r))await cache.put(url,r)}catch{}
  }
 };
 await Promise.all(Array.from({length:3},lane));
 try{const r=await fetchOfflineAsset(shell);if(await isGame(r))await cache.put(shell,r)}catch{}
}
self.addEventListener('install',e=>e.waitUntil(installAssets().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('amber-local-')&&name!==VERSION)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==root.origin)return;
 if(e.request.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')){
  const network=fetch(e.request);
  // Clone the response before the browser consumes it, but never put cache reads or
  // disk writes before delivery of a successful online navigation.
  e.waitUntil(network.then(async r=>{
   if(!r.ok||r.redirected)return;
   const copy=r.clone();
   if(await isGame(copy))await (await caches.open(VERSION)).put(shell,copy);
  }).catch(()=>{}));
  e.respondWith(network.catch(async()=>{
   const cached=await (await caches.open(VERSION)).match(shell);
   return cached??new Response('Чтобы впервые открыть «Герой и корона», нужно подключение к интернету.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})
  }));return;
 }
 if(!fileURLs.has(u.href))return;
 e.respondWith((async()=>{
  const cache=await caches.open(VERSION);
  const hit=await cache.match(u.href);if(hit)return hit;
  const r=await fetch(e.request);
  if(cacheableAsset(r))e.waitUntil(cache.put(u.href,r.clone()).catch(()=>{}));
  return r;
 })());
});
