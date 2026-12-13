import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import * as R from '../dist/rules.mjs';
import {KINGDOMS,KINGDOM_DIFFICULTY,kingdomScenario,nemesisProfile} from '../dist/kingdoms.mjs';
import {townWorks,rosterFor} from '../dist/knight-town.mjs';
test('six castle choices load six distinct rosters, dwellings, portraits and saves',()=>{
 const names=new Set(),ids=new Set();
 for(const k of Object.values(KINGDOMS)){
  const s=R.fresh(2,kingdomScenario(k.id),true);
  assert.equal(s.faction,k.id);assert.equal(R.LANDMARKS[0].name,k.castle);
  ids.add(s.scenarioId);names.add(R.unitSpec('ward',true,s.faction).name);
  const units=Object.values(rosterFor(k.id));assert.equal(units.length,6);
  if(k.id!=='knight'){
   assert.ok(existsSync(new URL('../dist/art/kingdoms/'+k.id+'.svg',import.meta.url)));
   for(const u of units)assert.ok(existsSync(new URL('../dist/art/kingdom-units/'+u.art+'.svg',import.meta.url)));
  }
  assert.equal(townWorks(s).range.name,k.id==='knight'?'Стрельбище':k.dwellings[1]);
  assert.equal(R.enlistHero(s,R.LANDMARKS[0]),true);
  assert.equal(R.buildWorks(s,'range'),false,'Hiring the second hero must leave too little to build the second dwelling immediately');
  assert.equal(s.gold,700);
  assert.notEqual(s.rival.development.faction,k.id);
 }
 assert.equal(names.size,6);assert.equal(ids.size,6);
});
test('necromancer vampires fly and do not receive a counterstrike',()=>{
 const s=R.fresh(2,'grand-march-necromancer',true);
 s.army={ward:0,bow:0,pike:0,sword:5,rider:0,paladin:0};
 const b=R.battle(s,'camp');
 const vampire=b.units.find(u=>u.team==='p'),enemy=b.units.find(u=>u.team==='e');
 assert.equal(R.battleSpec(vampire).name,'Вампир');assert.ok(R.battleSpec(vampire).flight);
 vampire.x=3;vampire.y=2;enemy.x=4;enemy.y=2;assert.ok(R.moves(b,vampire).some(p=>p.x===5&&p.y===2));
 b.idx=b.units.indexOf(vampire);const hp=vampire.hp;enemy.hp=500;
 assert.ok(R.battleAction(b,{type:'hit',id:enemy.id}));assert.equal(vampire.hp,hp);
});
test('all 30 faction and difficulty combinations honor opening grace, actual computer economy and opponent roster',()=>{
 for(const realm of Object.keys(KINGDOMS))for(let level=0;level<5;level++){
  const s=R.fresh(level,kingdomScenario(realm),true), rule=KINGDOM_DIFFICULTY[level],e=s.rival,at={x:e.x,y:e.y};
  const earlyFort=R.battle(s,'keep').units.filter(u=>u.team==='e').reduce((n,u)=>n+u.initial,0);
  assert.equal(s.gold,3200+rule.fortune);
  const profile=nemesisProfile(realm);
  assert.equal(e.development.faction,profile.faction);
  const battle=R.battle(s,'rival');assert.ok(battle.units.filter(u=>u.team==='e').every(u=>u.faction===profile.faction));
  while(s.day+1<rule.grace){R.nextDay(s);R.worldTurn(s);assert.ok(R.same(e,at),realm+' level '+level);}
  for(let d=0;d<10;d++){R.nextDay(s);R.worldTurn(s);assert.ok(e.development.gold>=0);}
  const later=R.battle(s,'keep').units.filter(u=>u.team==='e').reduce((n,u)=>n+u.initial,0);
  assert.ok(later>earlyFort);
  assert.ok(Object.keys(e.development.built).length>0,realm+' level '+level);
 }
});
