import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseRivalGoal, RIVAL_MAP_POLICY} from '../dist/rival-plan.mjs';
const goal=(x,y,kind,id,extra={})=>({x,y,id,kind,...extra});
const fort=goal(0,0,'fort','keep',{owner:'rival'});
const camp=goal(8,4,'outpost','camp',{owner:'player',visible:true,guardPower:0});
const castle=goal(11,4,'castle','home',{owner:'player',visible:true,guardPower:12});
const opts={day:8,level:4,rival:{x:7,y:4,power:38},targets:[fort,camp,castle]};
test('aggressive leader chooses weak castle, but diverts to an outpost against a stronger defense',()=>{
 assert.equal(chooseRivalGoal(opts).action,'raid');
 assert.equal(chooseRivalGoal({...opts,targets:[fort,camp,{...castle,guardPower:70}]}).targetId,'camp');
});
test('difficulty adds pressure without releasing exact knowledge of a hidden army',()=>{
 const novice=chooseRivalGoal({...opts,level:0});
 assert.equal(novice.targetId,'camp');
 const hidden={...castle,visible:false,stagingPoint:{x:9,y:5}};
 const before=chooseRivalGoal({...opts,targets:[fort,{...hidden,guardPower:70}]});
 const after=chooseRivalGoal({...opts,targets:[fort,{...hidden,guardPower:1}]});
 assert.deepEqual(before,after);assert.equal(before.action,'scout');
 assert.deepEqual(before.point,hidden.stagingPoint);
 assert.equal(chooseRivalGoal({...opts,targets:[{...hidden,stagingPoint:null}]}).action,'hold');
 assert.deepEqual(RIVAL_MAP_POLICY.map(p=>p.memory),[0,1,2,2,3]);
});
test('captures contested outpost over same-distance unclaimed terrain',()=>{
 const wild=goal(6,4,'outpost','wild',{owner:'neutral',visible:true,guardPower:0});
 assert.equal(chooseRivalGoal({...opts,level:2,targets:[wild,camp]}).targetId,'camp');
});
test('retreats instead of confronting locally superior visible enemy',()=>{
 const refuge=goal(4,4,'site','crossroads',{owner:'neutral'});
 const d=chooseRivalGoal({...opts,targets:[fort,camp,castle,refuge],visibleEnemies:[{id:'hero',x:8,y:5,power:90}]});
 assert.equal(d.action,'retreat');assert.equal(d.targetId,'keep');
 const cutOff=chooseRivalGoal({...opts,targets:[camp,castle,refuge],visibleEnemies:[{id:'hero',x:8,y:5,power:90}]});
 assert.equal(cutOff.action,'retreat');assert.equal(cutOff.targetId,'crossroads');
});
test('returns only to available fort after useful units accumulate',()=>{
 const rival={x:4,y:2,power:20};
 const params={...opts,rival,level:3,targets:[fort,camp],day:11,readyStock:6,lastResupply:5};
 assert.equal(chooseRivalGoal(params).action,'resupply');
 assert.notEqual(chooseRivalGoal({...params,lastResupply:10}).action,'resupply');
 assert.notEqual(chooseRivalGoal({...params,targets:[{...fort,owner:'player'},camp]}).action,'resupply');
});
test('recent last seen point can be checked; stale memory and unobserved resources are ignored',()=>{
 const hidden=goal(8,4,'supply','crate',{visible:false,value:300});
 const p={...opts,targets:[hidden],lastSeen:{x:9,y:4,id:'hero',day:7,power:27}};
 assert.equal(chooseRivalGoal(p).action,'scout');
 const stale=chooseRivalGoal({...p,lastSeen:{...p.lastSeen,day:4}});
 assert.equal(stale.action,'hold');
 assert.equal(chooseRivalGoal({...p,lastSeen:{...p.lastSeen,power:80}}).action,'hold');
});
test('route estimate suppresses unreachable objectives and deterministic tie survives order',()=>{
 const a=goal(8,4,'site','a'),b=goal(6,4,'site','b');
 assert.equal(chooseRivalGoal({...opts,targets:[b,a]}).targetId,'a');
 assert.equal(chooseRivalGoal({...opts,targets:[a,b],distance:(_,p)=>p.x===8?Infinity:1}).targetId,'b');
});
test('retains a recent equal-priority target instead of bouncing',()=>{
 const a=goal(8,4,'site','a'),b=goal(6,4,'site','b');
 const d=chooseRivalGoal({...opts,targets:[b,a],previousIntent:{targetId:'b',day:7}});
 assert.equal(d.targetId,'b');
 assert.deepEqual(d.nextIntent,{targetId:'b',day:8});
});

test('holds rather than walking into the stronger army when no refuge is available',()=>{
 const d=chooseRivalGoal({...opts,targets:[camp],visibleEnemies:[{id:'hero',x:8,y:5,power:90}]});
 assert.equal(d.action,'hold');
 assert.deepEqual(d.point,{x:7,y:4});
});
