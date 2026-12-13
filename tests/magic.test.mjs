import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs?v=111';
import {raiseGuild,buyBook,spellList,studyGuild,manaMax} from '../dist/magic.mjs?v=111';
import {NEW_MAP_SIZES,catalogDefaultSize} from '../dist/scenarios.mjs?v=111';

test('guild opens floor by floor, book is separate, wisdom gates advanced circles',()=>{
 const s=R.fresh(2,'c-19','large');
 Object.assign(s,{gold:30000,wood:100,ore:100,crystal:100});
 assert.deepEqual(spellList(s),[]);
 assert.equal(buyBook(s,true),false);
 assert.equal(raiseGuild(s,true),true);
 assert.equal(raiseGuild(s,true),false);
 assert.equal(buyBook(s,true),true);
 assert.deepEqual(spellList(s).map(x=>x.id),['bolt']);
 for(let i=2;i<=5;i++){R.nextDay(s);assert.ok(raiseGuild(s,true));}
 assert.equal(s.town.guild,5);
 assert.deepEqual(spellList(s).map(x=>x.id),['bolt','mend']);
 s.growth={xp:2000,level:3,skills:{wisdom:3}};studyGuild(s);
 assert.deepEqual(spellList(s).map(x=>x.id),['bolt','mend','ward','fire','meteor']);
});
test('casting spends real mana, does not consume a unit action and cannot repeat in same round',()=>{
 const s=R.fresh(2,'c-19','large');
 Object.assign(s,{magicBook:true,magicLevel:2,mana:10});
 const b=R.battle(s,'company-west-0');
 b.idx=b.units.findIndex(u=>u.team==='p');
 const target=b.units.find(u=>u.team==='e');
 assert.ok(R.canBattleSpell(b,'bolt',target));
 const idx=b.idx,hp=target.hp;
 assert.equal(R.battleAction(b,{type:'spell',spell:'bolt',id:target.id}),true);
 assert.equal(b.idx,idx);assert.equal(b.mana,7);assert.equal(target.hp,Math.max(0,hp-18));
 assert.equal(R.canBattleSpell(b,'bolt',target),false);
 for(const u of b.units)if(u.team==='e')u.hp=0;
 R.settle(s,b);assert.equal(s.mana,7);assert.ok(R.heroGrowth(s).xp>0);
 s.town.guild=1;R.nextDay(s);assert.equal(s.mana,manaMax(s));
});
test('new starts have no tiny map presets; existing saves keep their exact original sizes',()=>{
 assert.deepEqual(NEW_MAP_SIZES,['large','huge','epic','world']);
 assert.equal(catalogDefaultSize('c-19'),'huge');
 for(const [mode,side] of Object.entries({small:48,medium:72,large:108,huge:144,epic:168,world:192})){
  const s=R.fresh(2,'c-19',mode);
  assert.deepEqual([R.W,R.H,s.catalogClassic],[side,side,mode]);
  assert.ok(R.LANDMARKS.filter(m=>m.magicWell).length===2);
 }
});

test('fresh chapters use a large world without moving authored sites relative to the start or changing the old save geometry',()=>{
 for(const id of ['march-1','march-3','march-winter-10','march-crown-20','story-5']){
  const old=R.fresh(2,id);
  const orig=R.LANDMARKS.filter(m=>['home','chest','camp','keep'].includes(m.id)).map(m=>[m.id,m.x-old.hero.x,m.y-old.hero.y]);
  R.fresh(2,id,'large');
  assert.deepEqual([R.W,R.H],[108,108]);
  const expanded=R.fresh(2,id,'large');
  const positions=R.LANDMARKS.filter(m=>['home','chest','camp','keep'].includes(m.id)).map(m=>[m.id,m.x-expanded.hero.x,m.y-expanded.hero.y]);
  assert.deepEqual(positions,orig);
  assert.ok(R.LANDMARKS.some(m=>m.id.startsWith('frontier-')));
  R.selectScenario(id,old.catalogClassic);
  assert.equal(R.W,24);
 }
});

test('Knowledge adds ten mana per point and artefacts stay with their owner',async()=>{
 const {primaryStats}=await import('../dist/relics.mjs?v=111');
 const s=R.fresh(2,'c-19','large');
 const base=primaryStats(s),prev=manaMax(s);
 const tome=R.LANDMARKS.find(m=>m.artifact==='tome');
 assert.ok(tome);
 R.arrival(s,tome);R.arrival(s,tome);
 assert.equal(primaryStats(s).knowledge,base.knowledge+1);
 assert.equal(manaMax(s),prev+10);
 assert.deepEqual(s.artifacts,['tome']);
 assert.ok(R.enlistHero(s,R.LANDMARKS[0]));
 R.switchPartyHero(s);assert.equal(manaMax(s),prev);
 R.switchPartyHero(s);assert.equal(manaMax(s),prev+10);
});
test('six different obelisks are required and the ultimate artefact never ends the scenario',async()=>{
 const {primaryStats}=await import('../dist/relics.mjs?v=111');
 const s=R.fresh(2,'c-19','large'),r=R.scenario.relic,stones=R.LANDMARKS.filter(m=>m.obelisk);
 assert.equal(stones.length,6);
 s.hero={x:r.x,y:r.y};assert.equal(R.digHere(s),false);
 for(const stone of stones){R.arrival(s,stone);R.arrival(s,stone);}
 assert.equal(s.relicClues.length,6);
 s.move=1;assert.equal(R.digHere(s),false);
 s.move=R.dayBudget(s);const base=primaryStats(s);
 assert.ok(R.digHere(s));assert.equal(s.move,0);assert.equal(s.end,null);
 assert.equal(primaryStats(s).power,base.power+2);
 assert.equal(manaMax(s),(base.knowledge+2)*10);
 assert.equal(R.digHere(s),false);
});
