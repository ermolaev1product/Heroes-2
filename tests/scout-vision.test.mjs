import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateScouting,wasScouted} from '../dist/scout-vision.mjs';
import * as R from '../dist/rules.mjs?v=52';
const world=(state,p)=>wasScouted(state,p,R.W,R.H);
test('standard start hides distant landmarks and possible paths but lets the hero take a first step',()=>{
 const game=R.fresh(2,'c-1',true);
 updateScouting(game,R.W,R.H,R.LANDMARKS);
 assert.equal(game.scouted.length,36*24);
 assert.ok(game.scouted.split('1').length-1<(36*24)/3);
 const fort=R.LANDMARKS[6];
 assert.equal(world(game,fort),false);
 assert.equal(R.routeHero(game,fort,p=>world(game,p)),null);
 const options=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}].map(d=>({x:game.hero.x+d.x,y:game.hero.y+d.y}));
 assert.ok(options.some(p=>world(game,p)&&R.routeHero(game,p,q=>world(game,q))?.length>0));
});
test('exploration persists after travel and reload; starting a different game does not carry it over',()=>{
 const game=R.fresh(2,'c-1',true), savedStart={...game.hero}, fort={...R.LANDMARKS[6]};
 updateScouting(game,R.W,R.H,R.LANDMARKS);assert.ok(!world(game,fort));
 game.hero={x:fort.x-2,y:fort.y+1};updateScouting(game,R.W,R.H,R.LANDMARKS);assert.ok(world(game,fort));
 const restored=JSON.parse(JSON.stringify(game));restored.hero=savedStart;updateScouting(restored,R.W,R.H,R.LANDMARKS);
 assert.ok(world(restored,fort));assert.ok(world(restored,savedStart));
 const newGame=R.fresh(2,'c-1',true);updateScouting(newGame,R.W,R.H,R.LANDMARKS);assert.ok(!world(newGame,fort));
});
test('tutorial chest and day-one convoy are discoverable without moving',()=>{
 for(const [id,check] of [[R.CAMPAIGNS[0].chapters[0].id,g=>R.LANDMARKS[2]],['living-road',R.caravanAt]]){
  const game=R.fresh(2,id,true);updateScouting(game,R.W,R.H,R.LANDMARKS);
  assert.ok(world(game,check(game)),id);
 }
});

test('no mountain blocks the area above the starting castle; distant relief and river remain',()=>{
 let removed=0,retained=0;
 for(const key of ['knight','snow','c-1','c-20','c-100','c-150']){
  const game=R.fresh(2,key,true),map=R.scenario,home=game.hero;
  for(let x=0;x<R.W;x++)for(let y=0;y<R.H;y++){
   if(!map.rocks(x,y)||map.water(x,y)||x===R.riverColumn(y)||map.landmarks.some(p=>p.x===x&&p.y===y))continue;
   if(Math.abs(x-home.x)<=6&&y>=home.y-7&&y<=home.y+2){assert.notEqual(R.terrain(x,y),'rock');removed++}
   else{assert.equal(R.terrain(x,y),'rock');retained++}
  }
  assert.equal(R.terrain(R.riverColumn(0),0),'water');
 }
 assert.ok(removed>0&&retained>0);
});

test('a rival entering uncharted fog leaves a last-known flag, not its current position',()=>{
 const s=R.fresh(2,'grand-march',true);
 s.hero={x:15,y:12};Object.assign(s.rival,{x:16,y:12});
 updateScouting(s,R.W,R.H,R.LANDMARKS);
 assert.equal(R.recordRivalSight(s).x,16);
 s.hero={x:10,y:12};updateScouting(s,R.W,R.H,R.LANDMARKS);
 assert.equal(R.heroCanSeeRival(s),true,'charted roads stay visible after the player leaves');
 Object.assign(s.rival,{x:23,y:12});
 assert.equal(R.heroCanSeeRival(s),false);
 assert.deepEqual(R.recordRivalSight(s),{x:16,y:12,day:1});
 s.hero={x:13,y:12};updateScouting(s,R.W,R.H,R.LANDMARKS);
 assert.equal(R.recordRivalSight(s),null,'the old place is now visible and empty');
 Object.assign(s.rival,{x:16,y:12});assert.equal(R.recordRivalSight(s).x,16);
 s.rival.alive=false;assert.equal(R.recordRivalSight(s),null);
});

test('a route on charted land can lead around the visible rival instead of entering combat',()=>{
 const s=R.fresh(2,'grand-march',true);
 s.scouted='1'.repeat(R.W*R.H);
 const goal=R.LANDMARKS.find(m=>m.id==='starter-camp');
 const direct=R.route(s.hero,goal);
 assert.ok(direct.length>=2);
 Object.assign(s.rival,direct[0]);
 const path=R.routeHero(s,goal,p=>wasScouted(s,p,R.W,R.H));
 assert.ok(path?.length);
 assert.ok(path.every(p=>!R.same(p,s.rival)));
 assert.ok(R.same(path.at(-1),goal));
 assert.ok(R.heroCanSeeRival(s));
});
