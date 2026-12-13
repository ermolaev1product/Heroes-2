import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
import {MILL_GUARD,GRAIN,PEASANTS,roadBlocks,rivalRoadGoal,rivalRoadArrival} from '../dist/road-diplomacy.mjs';
const at=id=>R.LANDMARKS.find(m=>m.id===id);
function talk(s,m=at(MILL_GUARD)){
 const path=R.routeHero(s,m);assert.ok(path);
 const from=path.at(-2)??s.hero;s.hero={x:m.x,y:m.y};
 assert.equal(R.arrival(s,m,from),'road-talk');
 return R.roadDialog(s);
}
test('all six versions of Two Shores have a deterministic one-in-six diplomacy group in reach',()=>{
 for(const id of ['grand-march','grand-march-barbarian','grand-march-necromancer','grand-march-warlock','grand-march-wizard','grand-march-sorceress']){
  const s=R.fresh(2,id,true),free=R.LANDMARKS.filter(m=>m.neutral);
  assert.equal(free.length,6);assert.equal(free.filter(m=>m.diplomacy).length,1);
  assert.equal(new Set(R.LANDMARKS.map(p=>p.x+':'+p.y)).size,R.LANDMARKS.length);
  assert.ok(R.routeHero(s,at(MILL_GUARD))?.length>0);
  assert.equal(R.grainShown(s,at(GRAIN)),false);
 }
});
test('weak hero can make a pact without recruitment or combat; leaving changes no relation',()=>{
 const s=R.fresh(2,'grand-march',true);s.army={ward:1};
 let d=talk(s);assert.ok(d.actions.includes('pact'));assert.ok(!d.actions.includes('surrender'));
 R.roadDecision(s,'leave');assert.deepEqual(R.roadRelation(s,d.site),{});
 assert.ok(!R.same(s.hero,d.site));d=talk(s);
 R.roadDecision(s,'pact');assert.deepEqual(s.army,{ward:1});
 assert.equal(roadBlocks(s,d.site,'player'),false);assert.equal(roadBlocks(s,d.site,'rival'),true);
});
test('promise, collection and delivery survive a JSON save and open passage for both heroes',()=>{
 let s=R.fresh(2,'grand-march',true);R.enlistHero(s,R.LANDMARKS[0]);
 const d=talk(s);R.roadDecision(s,'promise');assert.ok(R.grainShown(s,at(GRAIN)));
 const deliverySpot=at(GRAIN);s.hero={...deliverySpot};
 R.arrival(s,deliverySpot);assert.ok(!R.grainShown(s,deliverySpot));
 s=JSON.parse(JSON.stringify(s));R.selectScenario(s.scenarioId,true);
 const late=talk(s);assert.ok(late.actions.includes('deliver'));
 const army={...s.army};R.roadDecision(s,'deliver');assert.deepEqual(s.army,army);
 assert.equal(R.roadRelation(s,d.site).ally,'player');
 R.switchPartyHero(s);assert.equal(roadBlocks(s,d.site,'player'),false);
 assert.equal(roadBlocks(s,d.site,'rival'),true);
 assert.ok(R.route(s.rival,d.site)?.length>0);
 assert.equal(R.roadDecision(s,'deliver'),null);
});
test('a missed promise prevents alliance without breaching a non-aggression pact',()=>{
 const s=R.fresh(2,'grand-march',true),d=talk(s);R.roadDecision(s,'promise');
 for(let i=0;i<4;i++)R.nextDay(s);
 assert.equal(R.roadRelation(s,d.site).missed,true);assert.equal(roadBlocks(s,d.site,'player'),false);
 assert.ok(!talk(s).actions.includes('promise'));
});
test('overwhelming army gets surrender, but a full army only gets passage; a different castle recruits actual peasants',()=>{
 const s=R.fresh(2,'grand-march-necromancer',true),target=at('road-east-farm');
 s.army={ward:12,bow:8,pike:8,sword:8,rider:10};
 assert.ok(!talk(s,target).actions.includes('surrender'));
 assert.ok(R.roadDialog(s).actions.includes('yield'));
 R.roadDecision(s,'leave');s.army={paladin:15};
 assert.ok(talk(s,target).actions.includes('surrender'));
 R.roadDecision(s,'surrender');assert.equal(s.army[PEASANTS],16);
 assert.equal(R.unitSpec(PEASANTS,true,s.faction).name,'Крестьяне');assert.equal(R.roadRelation(s,target).gone,true);
 assert.equal(R.roadDecision(s,'surrender'),null);
});
test('the rival can earn the same alliance and blocks passage until combat or bypass',()=>{
 const s=R.fresh(2,'grand-march',true),g=at(MILL_GUARD),grain=at(GRAIN);
 s.rival={...g,alive:true,x:g.x+1};
 assert.equal(rivalRoadGoal(s,g,grain,75,50),g);
 rivalRoadArrival(s,g,g,grain);
 assert.equal(rivalRoadGoal(s,g,grain,75,50),grain);
 rivalRoadArrival(s,grain,g,grain);rivalRoadArrival(s,g,g,grain);
 assert.equal(R.roadRelation(s,g).ally,'rival');
 assert.deepEqual(talk(s).actions,['attack','leave']);
 const r=R.roadDecision(s,'attack'),b=R.battle(s,r.target);
 assert.equal(b.units.find(u=>u.team==='e').initial,20);
 for(const u of b.units)if(u.team==='e')u.hp=0;
 assert.equal(R.settle(s,b),'won');assert.ok(R.roadRelation(s,g).gone);
 assert.equal(s.owned.camp,undefined);
});
test('rival actually approaches the flour and returns the cargo over world turns',()=>{
 const s=R.fresh(2,'grand-march',true),m=at(MILL_GUARD);
 Object.assign(s.rival,{x:m.x+2,y:m.y});Object.assign(s.rival.development.army,{raider:9,slinger:0,guard:0});
 s.hero={x:4,y:24};s.day=6;
 for(let i=0;i<5&&!R.roadRelation(s,m).ally;i++){R.nextDay(s);R.worldTurn(s);}
 assert.equal(R.roadRelation(s,m).ally,'rival');
});
test('old or mismatched encounter data never opens a dialog on an empty tile',()=>{
 const s=R.fresh(2,'grand-march',true),g=at(MILL_GUARD);
 const bogus={...s.hero,id:g.id,neutral:true};
 assert.equal(R.arrival(s,bogus),'map');
 s.roadTalk={id:g.id};
 assert.equal(R.roadDialog(s),null);
 assert.equal(R.roadEncounterAt(s,s.hero),null);
 s.hero={x:g.x,y:g.y};
 assert.equal(R.roadDialog(s)?.site.id,g.id);
 s.roadRelations={[g.id]:{gone:true}};
 assert.equal(R.roadDialog(s),null);
});
test('rival troop inspection uses the same explored tile as the painted rider',()=>{
 const s=R.fresh(2,'grand-march',true),e=s.rival;
 e.x=s.hero.x+2;e.y=s.hero.y+2;
 s.scouted='0'.repeat(R.W*R.H);
 assert.equal(R.heroCanSeeRival(s),false);
 const a=[...s.scouted];a[e.y*R.W+e.x]='1';s.scouted=a.join('');
 assert.equal(R.heroCanSeeRival(s),true);
});
