import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
import {KINGDOMS,kingdomScenario} from '../dist/kingdoms.mjs';
import {townWorks,dwellingUpgradeQuote,upgradeDwelling,tierOf,unitGroupCount} from '../dist/knight-town.mjs';
test('all castles let a player build six dwellings and train multiple upgraded lines',()=>{
 for(const f of Object.keys(KINGDOMS)){
  const s=R.fresh(2,kingdomScenario(f),true);
  const work=townWorks(s),order=['range','well','forge','tavern','armory','arena','cathedral'];
  s.gold=100000;s.wood=s.ore=s.crystal=100;
  assert.equal(R.buildWorks(s,'cathedral'),false,f);
  for(const k of order){R.nextDay(s);assert.ok(R.buildWorks(s,k),f+' '+k);}
  const upgraded=order.filter(k=>dwellingUpgradeQuote(s,k));
  assert.ok(upgraded.length>=2,f);
  for(const id of upgraded){
   R.nextDay(s);
   const q=dwellingUpgradeQuote(s,id),base=q.key,basePrice=R.hireQuote(s,base).price;
   assert.ok(q.ok,f+' '+id);
   const startStock=s.rations[base];assert.ok(upgradeDwelling(s,id),f);
   const hire=R.hireQuote(s,base);
   assert.match(hire.unit,/~2$/,f);
   assert.ok(hire.price>basePrice,f);
   assert.equal(hire.stock,startStock,f);
   assert.equal(tierOf(hire.unit),2);
   if(Object.values(s.army).filter(Boolean).length>=5)s.army={ward:2};
   assert.ok(R.hireMany(s,base,1),f);
   assert.equal(s.army[hire.unit],1,f);
   assert.equal(s.rations[base],startStock-1,f);
   assert.ok(R.unitSpec(hire.unit,true,s.faction).hp>=q.before.hp);
  }
 }
});
test('upgraded troops keep independent counts and can move between the two castle rows',()=>{
 const s=R.fresh(2,'grand-march-necromancer',true);s.gold=10000;s.ore=s.wood=50;
 assert.ok(R.buildWorks(s,'tavern'));R.nextDay(s);assert.ok(R.buildWorks(s,'armory'));
 assert.match(dwellingUpgradeQuote(s,'armory').reason,/уже строили/);
 R.nextDay(s);assert.ok(R.hire(s,'sword'));assert.ok(upgradeDwelling(s,'armory'));assert.ok(R.hire(s,'sword'));
 assert.equal(R.unitSpec('sword~2',true,s.faction).name,'Вампир-лорд');
 assert.equal(R.moveTroopStack(s,'army','sword~2','garrison').ok,true);
 assert.equal(R.moveTroopStack(s,'garrison','sword~2','army').ok,true);
 assert.equal(unitGroupCount(s.army,'sword'),2);
 assert.equal(R.battle(s,'camp').units.filter(u=>u.team==='p'&&u.key.startsWith('sword')).length,2);
});
