'use strict';
const VERSION='amber-local-v115', root=new URL(self.registration.scope);
const shell=new URL('./',root).href;
// Required entrypoints below must match reference URLs, including query strings.
const CORE=[
 'achievements.mjs?v=41','adventure-motion.mjs?v=51','adventure-objectives.mjs?v=111','art.mjs?v=113','atlas-worker.mjs?v=113',
 'battle-guide.mjs?v=93','battle-motion.mjs?v=93','battle-outlook.mjs?v=86','campaign-chapters.mjs?v=41','campaign-progress.mjs?v=41',
 'classic-ground.mjs?v=19','classic-ground.mjs?v=41','classic-ui.mjs','classic.css?v=114.1','first-steps.mjs?v=60',
 'flag-title.css?v=1','fog-bank.mjs?v=62','game.mjs?v=114','hero-growth.mjs','install.mjs?v=64',
 'kingdoms.mjs?v=81','knight-town.mjs?v=111','landscape-composition.mjs','magic.mjs?v=111','manifest.webmanifest',
 'map-camera.mjs?v=41','map-description.mjs','map-detail.mjs?v=41','march-sound.mjs?v=112','nearby-loot.mjs?v=100',
 'nearby-loot.mjs?v=111','party-heroes.mjs?v=111','party-resume.mjs','relics.mjs?v=111','relief-light.mjs',
 'rival-development.mjs?v=111','rival-plan.mjs?v=81','road-diplomacy.mjs?v=111','rules.mjs?v=111','scenarios.mjs?v=111',
 'scene-ground.mjs','scout-vision.mjs?v=111','style.css','terrain-worker.mjs?v=113','troop-reference.mjs?v=41',
 'troops.css?v=111','woodland.mjs?v=49',
];
const ART=[
 'art/adventure-painted.webp','art/amber-alley.webp','art/amber-cover.webp','art/amber-town-day.webp','art/amber-town.webp',
 'art/app-192.png','art/app-512.png','art/army-atlas.webp','art/battle-lands.webp','art/battle-units.webp',
 'art/carved-corner.svg','art/carved-vine.svg','art/ground-1996.webp','art/hero-afoot.svg','art/kingdom-units/boar.svg',
 'art/kingdom-units/bone-dragon.svg','art/kingdom-units/centaur.svg','art/kingdom-units/cyclops.svg','art/kingdom-units/dragon.svg','art/kingdom-units/druid.svg',
 'art/kingdom-units/dwarf.svg','art/kingdom-units/elf.svg','art/kingdom-units/gargoyle.svg','art/kingdom-units/giant.svg','art/kingdom-units/goblin.svg',
 'art/kingdom-units/golem.svg','art/kingdom-units/griffin.svg','art/kingdom-units/halfling.svg','art/kingdom-units/hydra.svg','art/kingdom-units/lich.svg',
 'art/kingdom-units/mage.svg','art/kingdom-units/minotaur.svg','art/kingdom-units/mummy.svg','art/kingdom-units/ogre.svg','art/kingdom-units/orc.svg',
 'art/kingdom-units/phoenix.svg','art/kingdom-units/roc.svg','art/kingdom-units/skeleton.svg','art/kingdom-units/sprite.svg','art/kingdom-units/troll.svg',
 'art/kingdom-units/unicorn.svg','art/kingdom-units/vampire.svg','art/kingdom-units/wolf.svg','art/kingdom-units/zombie.svg','art/kingdoms/barbarian.svg',
 'art/kingdoms/necromancer.svg','art/kingdoms/sorceress.svg','art/kingdoms/warlock.svg','art/kingdoms/wizard.svg','art/map-atlas.webp',
 'art/menu-sign.svg','art/riders-march.webp','art/terrain-painted.webp','art/troops/bow.webp','art/troops/paladin.webp',
 'art/troops/peasant.svg','art/troops/pike.webp','art/troops/rider.webp','art/troops/sword.webp','art/troops/ward.webp',
 'art/woodland-detail.webp',
];
const FILES=[...CORE,...ART].map(p=>new URL(p,root).href);
const requiredURLs=new Set(CORE.map(p=>new URL(p,root).href));
async function isGame(r){
 if(!r.ok||r.redirected||new URL(r.url).origin!==root.origin||!r.headers.get('content-type')?.includes('text/html'))return false;
 const html=await r.clone().text();
 return html.includes('id="frontMenu"')&&html.includes('name="offline-release" content="'+VERSION+'"');
}
const cacheableAsset=r=>r.status===200&&!r.redirected&&!r.headers.get('content-type')?.includes('text/html');
const fileURLs=new Set(FILES);
function fetchOfflineAsset(url){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6000);
 return fetch(url,{signal:abort.signal,credentials:'same-origin'}).finally(()=>clearTimeout(timer));
}
async function installAssets(){
 const cache=await caches.open(VERSION);
 // Reuse the HTTP cache and limit background prefetch concurrency. The first paint
 // never waits for installation. Auth HTML is never cached as a game or asset.
 let next=0;const missing=[];
 const lane=async()=>{
  while(next<FILES.length){
   const url=FILES[next++];
   try{
    const r=await fetchOfflineAsset(url);
    if(cacheableAsset(r)){await cache.put(url,r);continue}
   }catch{}
   if(requiredURLs.has(url))missing.push(url);
  }
 };
 await Promise.all(Array.from({length:3},lane));
 if(missing.length)throw new Error('Offline release is incomplete: '+missing.join(', '));
 const r=await fetchOfflineAsset(shell);
 if(!await isGame(r))throw new Error('Offline release shell does not match this cache');
 await cache.put(shell,r);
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
