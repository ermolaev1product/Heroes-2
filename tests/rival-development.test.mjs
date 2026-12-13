import {test} from 'node:test';
import assert from 'node:assert/strict';
import {developRival,newRival,rivalStrength} from '../dist/rival-development.mjs';
import * as R from '../dist/rules.mjs?v=52';
test('same starting army and treasury, visibly different investment after three turns',()=>{
 const second=[0,1,2,3,4].map(level=>{
  const e=newRival(0);
  assert.equal(e.gold,1450);
  for(let d=2;d<=4;d++)developRival(e,level,d,true);
  return e;
 });
 assert.deepEqual(Object.keys(second[0].built),['range']);
 assert.deepEqual(Object.keys(second[2].built),['range','hall']);
 assert.deepEqual(Object.keys(second[3].built),['hall','range','yard']);
 assert.deepEqual(Object.keys(second[4].built),['range','hall','yard']);
 assert.ok(rivalStrength(second[3].army)>rivalStrength(second[2].army));
 assert.ok(rivalStrength(second[4].army)>=rivalStrength(second[3].army));
 assert.ok(second.every(e=>e.gold>=0&&Object.values(e.stock).every(n=>n>=0)));
});
test('no recruitment while away from the castle; no duplicate income after reload',()=>{
 let e=newRival(0);
 developRival(e,4,2,true);const roster=e.army;const remembered=e.gold;
 e=JSON.parse(JSON.stringify(e));developRival(e,4,2,true);assert.equal(e.gold,remembered);
 developRival(e,4,3,false);assert.deepEqual(e.army,roster);assert.ok(e.gold>remembered);
});
test('hidden hero position does not change the AI opening',()=>{
 const run=where=>{
  const s=R.fresh(3,'c-9',true);s.hero=where;
  for(let d=2;d<=5;d++){R.nextDay(s);assert.equal(R.rivalCanSeeHero(s),false);R.worldTurn(s);}
  return {x:s.rival.x,y:s.rival.y,dev:s.rival.development};
 };
 assert.deepEqual(run({x:1,y:24-3}),run({x:4,y:24-3}));
});
test('actual development carries into battle; campaigns and older saves do not switch policy',()=>{
 const s=R.fresh(3,'c-9',true);
 const origin={x:s.rival.x,y:s.rival.y};
 for(let d=2;d<=7;d++){R.nextDay(s);R.worldTurn(s);}
 assert.ok(!R.same(s.rival,origin));
 assert.ok(Object.keys(s.rival.development.built).length>=2);
 const battle=R.battle(s,'rival');
 assert.deepEqual(Object.fromEntries(battle.units.filter(u=>u.team==='e').map(u=>[u.key,R.count(u)])),s.rival.development.army);
 const old=R.fresh(2,'c-9',true);delete old.rival.development;R.nextDay(old);R.worldTurn(old);assert.equal(old.rival.development,undefined);
 const campaign=R.fresh(3,R.CAMPAIGNS[0].chapters[6].id);
 assert.equal(campaign.rival?.development,undefined);
});

test('rival exposes actual traversed steps without changing its decisions',()=>{
 const s=R.fresh(2,'grand-march',true);
 const history=[];
 for(let n=0;n<8;n++){
  R.nextDay(s);
  const copy=structuredClone(s),start={...s.rival},steps=[];
  const result=R.worldTurn(s,step=>steps.push(step));
  assert.equal(R.worldTurn(copy),result);
  assert.deepEqual(s,copy);
  let from=start;
  for(const step of steps){
   assert.equal(Math.max(Math.abs(step.x-from.x),Math.abs(step.y-from.y)),1);
   from=step;history.push(step);
  }
 }
 assert.ok(history.length>0);
});

test('standard rival intercepts a much weaker visible hero within its actual daily reach',()=>{
 const s=R.fresh(2,'grand-march',true);s.day=8;
 const safe=p=>!['water','rock'].includes(R.terrain(p.x,p.y))&&!R.LANDMARKS.some(m=>R.same(m,p));
 for(let y=6;y<20;y++)for(let x=6;x<15;x++){
  const from={x,y},to={x:x+3,y};
  if(!safe(from)||!safe(to))continue;
  const path=R.route(from,to,q=>R.LANDMARKS.some(m=>m.neutral&&R.same(m,q)));
  if(!path?.length||R.walkBudget(from,path,390).n!==path.length)continue;
  Object.assign(s.rival,from);s.hero=to;s.army.ward=1;
  s.rival.development.army={raider:48,slinger:20,guard:9};
  assert.equal(R.rivalCanSeeHero(s),true);
  assert.equal(R.worldTurn(s),'rival');
  assert.ok(R.same(s.rival,s.hero));return;
 }
 assert.fail('no valid test positions on the map');
});

test('standard map opens with two weeks on the home shore; defender can still face a later raid',()=>{
 for(const id of ['c-1','c-7','c-9','grand-march']){
  const s=R.fresh(2,id,true),home={...s.hero};
  assert.equal(R.scoutingUntilDay(s.level),14);
  for(let day=2;day<14;day++){
   R.nextDay(s);const result=R.worldTurn(s);
   assert.equal(result,null,id+' '+day);
   assert.ok(s.rival.x>R.riverColumn(s.rival.y),id+' '+day);
  }
  assert.deepEqual(s.hero,home);
  if(id==='c-7'){
   assert.ok(R.scenario.challenge.limit>=30);
   let attack=null;
   for(let day=14;day<=R.scenario.challenge.limit&&!attack&&!s.end;day++){
    R.nextDay(s);attack=R.worldTurn(s);
   }
   assert.equal(attack,'rival','Оборона must remain an actual battle instead of a timer-only win');
  }
 }
});
