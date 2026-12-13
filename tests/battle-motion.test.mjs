import test from 'node:test';
import assert from 'node:assert/strict';
import {battleMovePath,battleSpec,hexDist,moves} from '../dist/rules.mjs';
import {battleTravel,battleTravelPose,battleStrikePose,rangedWeapon} from '../dist/battle-motion.mjs';

const metrics={sx:36,sy:86,cw:68,ch:52,row:42};
const pawn=(x,y,team='p',key='ward')=>({x,y,team,key,hp:10,classic:true,faction:'knight'});

test('a ground troop takes legal adjacent hexes around an occupied cell',()=>{
 const unit=pawn(1,2,'p','rider'), blocker=pawn(2,2,'e'), b={units:[unit,blocker]}, to={x:3,y:2};
 const route=battleMovePath(b,unit,to);
 assert.ok(moves(b,unit).some(p=>p.x===3&&p.y===2));
 assert.equal(route.length,4);
 assert.deepEqual(route[0],{x:1,y:2});
 assert.deepEqual(route.at(-1),to);
 for(let i=1;i<route.length;i++){
  assert.equal(hexDist(route[i-1],route[i]),1);
  assert.ok(route[i].x!==blocker.x||route[i].y!==blocker.y);
 }
 assert.equal(battleMovePath(b,unit,blocker),null);
 assert.equal(battleMovePath(b,unit,{x:8,y:4}),null);
});

test('a flying troop can cross a stack but cannot land on one',()=>{
 const unit={...pawn(1,2,'p','rider'),faction:'warlock',key:'pike'}, blocker=pawn(2,2,'e');
 assert.ok(battleSpec(unit).flight);
 assert.deepEqual(battleMovePath({units:[unit,blocker]},unit,{x:3,y:2}),[{x:1,y:2},{x:3,y:2}]);
 assert.equal(battleMovePath({units:[unit,blocker]},unit,blocker),null);
});

test('movement displays intermediate positions and lands exactly on the selected hex',()=>{
 const route=[{x:0,y:0},{x:0,y:1},{x:1,y:2}];
 const travel=battleTravel(route,metrics,false,2), {duration,points}=travel;
 const start=battleTravelPose(travel,0,'p-ward'), mid=battleTravelPose(travel,duration/2,'p-ward');
 const end=battleTravelPose(travel,duration,'p-ward');
 assert.ok(duration>=155&&duration<=570);
 assert.equal(mid.id,'p-ward');
 assert.ok(mid.x>start.x&&mid.x<end.x);
 assert.ok(mid.y>start.y&&mid.y<end.y);
 assert.deepEqual({x:end.x,y:end.y},points.at(-1));
 assert.equal(end.lift,0);
 const flight=battleTravel([route[0],route[2]],metrics,true,2);
 assert.ok(battleTravelPose(flight,flight.duration/2,'p-ward').lift>=19);
});

test('a strike reaches its impact frame without moving the source stack to the target hex',()=>{
 const travel=battleTravel([{x:1,y:2},{x:2,y:2}],metrics,false,1);
 const hit=battleStrikePose(travel,.73*travel.duration,'ours','enemy','melee');
 assert.ok(hit.impact>0&&hit.x>travel.points[0].x&&hit.x<travel.points[1].x);
 assert.equal(hit.targetId,'enemy');
 assert.ok(battleStrikePose(travel,.5*travel.duration,'ours','enemy','shot').projectile);
 assert.equal(battleStrikePose(travel,travel.duration,'ours','enemy','shot').projectile,null);
});

test('the standard knight start can prepare and win its first optional fight',async()=>{
 const R=await import('../dist/rules.mjs');
 const state=R.fresh(2,'grand-march',true);
 R.arrival(state,R.LANDMARKS.find(m=>m.id==='starter-camp'));
 R.arrival(state,R.LANDMARKS.find(m=>m.id==='starter-shrine'));
 assert.ok(R.learnSkill(state,'attack'));
 assert.ok(R.buildWorks(state,'range'));
 assert.ok(R.hireMany(state,'bow',8));
 const first=R.LANDMARKS.find(m=>m.neutral);
 const battle=R.battle(state,first.id);
 for(let n=0;n<40&&!R.outcome(battle);n++)assert.ok(R.battleAction(battle,R.aiMove(battle)));
 assert.equal(R.outcome(battle),'won');
});

test('standard AI closes in instead of repeating the same melee dance when a player waits',async()=>{
 const R=await import('../dist/rules.mjs');
 const s=R.fresh(2,'grand-march',true);
 const b=R.battle(s,R.LANDMARKS.find(m=>m.neutral).id);
 for(let n=0;n<40&&!R.outcome(b);n++){
  const action=R.active(b).team==='p'?{type:'wait'}:R.aiMove(b);
  assert.ok(R.battleAction(b,action));
 }
 assert.ok(b.lastBloodRound,'opponent never reached an attack');
 assert.ok(R.outcome(b),'the first battle still stalls');
});

test('bow aiming is separate from release; an archer turns towards either side',()=>{
 const travel=battleTravel([{x:4,y:2},{x:1,y:1}],metrics,false,3);
 const aim=battleStrikePose(travel,travel.duration*.3,'p-bow','e-test','shot','bow');
 const fired=battleStrikePose(travel,travel.duration*.63,'p-bow','e-test','shot','bow');
 assert.equal(aim.facing,-1);assert.equal(aim.projectile,null);assert.ok(aim.aim.drawn>.75);
 assert.equal(fired.projectile.weapon,'bow');assert.ok(fired.aim.drawn<.1);
 assert.ok(fired.projectile.x<travel.points[0].x);
 assert.equal(rangedWeapon({type:'HALFLING'},'ward'),'sling');
 assert.equal(rangedWeapon({type:'LICH'},'rider'),'bolt');
});
test('walking has alternating legs and distinct cavalry and flying motion',()=>{
 const geom=[{x:1,y:2},{x:3,y:2}];
 const walk=battleTravel(geom,metrics,false,2);
 const first=battleTravelPose(walk,45,'p-u','foot'),second=battleTravelPose(walk,138,'p-u','foot');
 assert.ok(first.gait.stride>.75&&second.gait.stride<-.7);
 assert.equal(battleTravelPose(walk,45,'p-u','hoof').gait.kind,'hoof');
 const fly=battleTravel(geom,metrics,true,2);
 assert.equal(battleTravelPose(fly,50,'p-u').gait.kind,'wing');
 assert.equal(battleTravelPose(walk,walk.duration,'p-u').gait.fade,0);
});
