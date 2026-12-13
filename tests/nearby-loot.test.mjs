import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
import {wasScouted,updateScouting} from '../dist/scout-vision.mjs';
const id=(p)=>p.x+':'+p.y;
test('each classic scenario and campaign chapter offers two reachable starting detours',()=>{
 const cases=[...Array.from({length:150},(_,i)=>'c-'+(i+1)),...R.CAMPAIGNS.flatMap(c=>c.chapters.map(m=>m.id))];
 for(const key of cases){
  const s=R.fresh(2,key,true);
  updateScouting(s,R.W,R.H,R.LANDMARKS);
  const loot=R.LANDMARKS.filter(m=>m.id.startsWith('nearby-')&&m.resource);
  assert.equal(loot.length,2,key);
  assert.equal(new Set(R.LANDMARKS.map(id)).size,R.LANDMARKS.length,key);
  for(const cache of loot){
   assert.ok(wasScouted(s,cache,R.W,R.H),key);
   const path=R.route(s.hero,cache);
   assert.ok(path?.length&&R.walkBudget(s.hero,path,s.move).n===path.length,key);
   assert.notEqual(R.riverColumn(cache.y),cache.x,key);
   const before=s[cache.resource];
   if(R.arrival(s,cache)==='treasure')assert.ok(R.chooseTreasure(s,'gold'),key);R.arrival(s,cache);
   assert.equal(s[cache.resource],before+cache.value,key);
  }
 }
});
test('every campaign and large scenario offers two farther supply routes with usable resources',()=>{
 const ids=[...R.CAMPAIGNS.flatMap(group=>group.chapters.map(ch=>ch.id)),...Array.from({length:150},(_,i)=>'c-'+(i+1))];
 for(const key of ids){
  const s=R.fresh(2,key,true),sites=R.LANDMARKS.filter(m=>m.id.startsWith('trail-'));
  assert.equal(sites.length,2,key);
  for(const site of sites){
   assert.ok(R.routeHero(s,site)?.length,key);
   const before=s[site.resource];
   R.arrival(s,site);R.arrival(s,site);
   assert.equal(s[site.resource],before+site.value,key);
  }
 }
});

test('normal starts offer a tent and a lesson before any compulsory confrontation',()=>{
 const cases=['knight','living-road','grand-march','grand-march-wizard','grand-march-warlock','grand-march-sorceress','grand-march-necromancer','grand-march-barbarian',...Array.from({length:150},(_,i)=>'c-'+(i+1)),...R.CAMPAIGNS.flatMap(c=>c.chapters.slice(0,2).map(m=>m.id))];
 for(const key of cases){
  const s=R.fresh(2,key,true);updateScouting(s,R.W,R.H,R.LANDMARKS);
  const home=R.LANDMARKS[0], tent=R.LANDMARKS.find(m=>m.id==='starter-camp'),lesson=R.LANDMARKS.find(m=>m.id==='starter-shrine');
  assert.ok(tent&&lesson,key);
  for(const m of [tent,lesson]){
   const path=R.routeHero(s,m,p=>wasScouted(s,p,R.W,R.H));
   assert.ok(path?.length&&R.walkBudget(home,path,s.move).n===path.length,key+' '+m.id);
   assert.ok(path.every(p=>!R.LANDMARKS.some(m=>['camp','keep'].includes(m.id)||m.neutral?R.same(p,m):false)),key);
  }
  const gold=s.gold;assert.equal(R.arrival(s,tent),'map');R.arrival(s,tent);
  assert.equal(s.gold,gold+180,key);
  assert.equal(R.arrival(s,lesson),'map');R.arrival(s,lesson);
  assert.equal(R.heroGrowth(s).xp,300,key);assert.ok(R.learnSkill(s,'attack'),key);
  assert.equal(R.battle(s,'camp').heroAttack,1,key);
 }
});

test('the crystal source stays as a landmark and pays its bonus only once',()=>{
 const s=R.fresh(2,'grand-march',true), source=R.LANDMARKS.find(m=>m.id==='starter-gems');
 assert.ok(R.landmarkStays(source));
 const before=s.crystal;
 R.arrival(s,source);
 assert.match(s.log,/Бонус источника/);
 R.arrival(s,source);
 assert.equal(s.crystal,before+2);
 assert.ok(R.landmarkStays(R.LANDMARKS.find(m=>m.id===source.id)));
});
