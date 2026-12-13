import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
import {objectiveStep,surveyedWaypoint,visitResult} from '../dist/adventure-objectives.mjs';
test('intro hero is guided to the chest, then patrol advances from tower to monolith to port',()=>{
 let s=R.fresh(2,R.CAMPAIGNS[0].chapters[0].id,true);
 assert.equal(objectiveStep(R.scenario,s)[0],'chest');
 s=R.fresh(2,'c-3',true);
 assert.equal(objectiveStep(R.scenario,s)[0],'tower');
 const tower=R.LANDMARKS.find(m=>m.id==='tower');
 R.arrival(s,tower);
 assert.match(visitResult(s,tower,{attack:0})[1],/перстень.*\+1/);
 assert.equal(objectiveStep(R.scenario,s)[0],'shrine');
 R.arrival(s,R.LANDMARKS.find(m=>m.id==='shrine'));
 assert.equal(objectiveStep(R.scenario,s)[0],'port');
 assert.match(visitResult(s,tower,{attack:1})[1],/уже/);
});
test('next waypoint never exposes a landmark beyond the first unknown cell',()=>{
 const target={x:9,y:7,name:'Вражеский дворец'};
 const path=Array.from({length:8},(_,i)=>({x:i+2,y:7}));
 assert.deepEqual(surveyedWaypoint({target,path,known:p=>p.x<6,isBridge:p=>p.x===5}),{x:5,y:7,name:'Переправа'});
 assert.equal(surveyedWaypoint({target,path,known:()=>false,isBridge:()=>true}),null);
 assert.equal(surveyedWaypoint({target,path,known:()=>true,isBridge:()=>false}),target);
});
test('early woods and a crossed bridge explain their actual effects',()=>{
 const s=R.fresh(2,'c-1',true),wood=R.LANDMARKS.find(m=>m.id==='wood'),initial=s.wood;
 R.arrival(s,wood);
 assert.match(visitResult(s,wood,{ownedWood:false})[1],/\+2 дерева сейчас.*\+2 каждое утро/);
 assert.equal(s.wood,initial+2);
 assert.match(visitResult(s,{id:'tile-1-2'},{},'bridge')[1],/нет отдельной награды/);
});
test('large original scenario begins in the castle with shelter and escalating objectives',()=>{
 const s=R.fresh(2,'grand-march',true),[home,wood,chest,,camp,,keep]=R.LANDMARKS;
 assert.deepEqual([R.W,R.H],[48,32]);
 assert.ok(R.same(s.hero,home));
 assert.equal(objectiveStep(R.scenario,s)[0],'chest');
 assert.ok(R.routeHero(s,chest).length<=6);
 for(const target of [wood,camp,keep])assert.ok(R.routeHero(s,target).length);
 const enemy={x:s.rival.x,y:s.rival.y};
 for(let n=0;n<2;n++){R.nextDay(s);assert.equal(R.worldTurn(s),null);assert.ok(R.same(s.rival,enemy))}
 s.hero=chest;R.arrival(s,chest);assert.ok(R.chooseTreasure(s,'gold'));
 assert.equal(objectiveStep(R.scenario,s)[0],'wood');
 R.arrival(s,wood);assert.equal(objectiveStep(R.scenario,s)[0],'home');
 assert.equal(R.evaluateQuest(s),null);
 s.owned.camp=s.owned.keep=true;
 assert.equal(R.evaluateQuest(s),null);
 s.rival.alive=false;assert.equal(R.evaluateQuest(s),'won');
});
test('large scenario offers a grace period and stronger final garrison over time',()=>{
 const s=R.fresh(2,'grand-march',true), troops=()=>R.battle(s,'keep').units.filter(u=>u.team==='e').map(u=>u.initial);
 const early=troops();
 s.day=3;assert.deepEqual(troops(),early);
 s.day=7;assert.deepEqual(troops(),early.map(n=>n+4));
 s.day=8;assert.deepEqual(troops(),early.map(n=>n+5));
});
