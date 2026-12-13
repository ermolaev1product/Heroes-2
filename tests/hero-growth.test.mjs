import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
const find=id=>R.LANDMARKS.find(m=>m.id===id);
test('each campaign chest presents and saves an exclusive gold or experience choice',()=>{
 for(const group of R.CAMPAIGNS)for(const chapter of group.chapters)for(const choice of ['gold','xp']){
  let s=R.fresh(2,chapter.id);
  const chest=find('chest'), path=R.routeHero(s,chest);
  assert.ok(path?.length,chapter.id);
  s.hero={x:chest.x,y:chest.y};
  const gold=s.gold;
  assert.equal(R.arrival(s,chest),'treasure');
  s=JSON.parse(JSON.stringify(s));
  const offer=R.treasureAt(s);
  assert.ok(R.chooseTreasure(s,choice));
  assert.equal(R.chooseTreasure(s,choice),false);
  assert.equal(s.gold,gold+(choice==='gold'?offer.gold:0));
  assert.equal(R.heroGrowth(s).xp,choice==='xp'?offer.xp:0);
  assert.equal(R.canTrain(s),choice==='xp');
  assert.ok(s.caches.chest);
  R.arrival(s,chest);assert.equal(R.treasureAt(s),null);
 }
});
test('all 80 chapters have reachable single-use experience terrain with a rising reward',()=>{
 for(const group of R.CAMPAIGNS)for(const chapter of group.chapters){
  const s=R.fresh(2,chapter.id),stone=find('nearby-training');
  assert.ok(stone&&R.routeHero(s,stone)?.length,chapter.id);
  assert.equal(stone.training,chapter.march<=5?150:chapter.march<=10?225:300,chapter.id);
  R.arrival(s,stone);R.arrival(s,stone);
  assert.equal(R.heroGrowth(s).xp,stone.training);
 }
});
test('skill selections have real movement and combat effects, and rank up only once per threshold',()=>{
 const s=R.fresh(2,'c-9',true);
 R.grantXP(s,300);assert.ok(R.learnSkill(s,'logistics'));assert.equal(R.learnSkill(s,'attack'),false);
 assert.equal(s.move,1600);R.nextDay(s);assert.equal(s.move,1600);
 R.grantXP(s,1500);assert.ok(R.learnSkill(s,'attack'));assert.ok(R.learnSkill(s,'defense'));
 const b=R.battle(s,'camp');assert.equal(b.heroAttack,1);assert.equal(b.heroDefense,1);
 const p=b.units.find(u=>u.team==='p'),e=b.units.find(u=>u.team==='e');
 assert.ok(R.damage(b,p,e)>R.damage({...b,heroAttack:0},p,e));
 assert.ok(R.damage(b,e,p)<R.damage({...b,heroDefense:0},e,p));
 for(const u of b.units)if(u.team==='e')u.hp=0;
 assert.equal(R.settle(s,b),'won');assert.ok(R.heroGrowth(s).xp>1800);
});
test('the introductory chapter does not require a specific treasure reward',()=>{
 for(const choice of ['gold','xp']){
  const s=R.fresh(2,R.CAMPAIGNS[0].chapters[0].id);
  const chest=find('chest');
  s.hero={x:chest.x,y:chest.y};R.arrival(s,chest);
  assert.notEqual(R.evaluateQuest(s),'won');
  R.chooseTreasure(s,choice);
  if(R.canTrain(s))assert.ok(R.learnSkill(s,'logistics'));
  assert.equal(R.evaluateQuest(s),'won');
 }
});

test('minor and outlying chests grant only the chosen reward, once, including existing saved parties',()=>{
 for(const choice of ['gold','xp']){
  const s=R.fresh(2,'c-8','medium');
  for(const id of ['nearby-treasure','outer-west-treasure']){
   const chest=find(id);
   assert.equal(chest.icon,'chest');
   assert.equal(R.arrival(s,chest),'treasure');
   const offer=R.treasureAt(s),gold=s.gold,xp=R.heroGrowth(s).xp;
   assert.equal(offer.gold,chest.value);
   assert.equal(R.chooseTreasure(s,choice),true);
   assert.equal(s.gold-gold,choice==='gold'?offer.gold:0);
   assert.equal(R.heroGrowth(s).xp-xp,choice==='xp'?offer.xp:0);
   assert.equal(R.arrival(s,chest),'map');
   assert.equal(R.treasureAt(s),null);
  }
 }
});

test('a lost fight ends the party even if the castle still has another hero',()=>{
 const s=R.fresh(2,'c-8','medium'),b=R.battle(s,'camp');
 s.heroReserve={hero:{...s.hero},army:{ward:60},move:1500,id:'reserve'};
 for(const unit of b.units)if(unit.team==='p')unit.hp=0;
 assert.equal(R.settle(s,b),'lost');
 assert.equal(s.end,'lost');
});
