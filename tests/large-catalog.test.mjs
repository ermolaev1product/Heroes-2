import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs?v=111';
import {updateScouting,wasScouted} from '../dist/scout-vision.mjs';
import {adventureDensity} from '../dist/art.mjs';

test('all new catalogue maps are 72×72 with connected routes and room for dispersed rewards',()=>{
 for(let i=1;i<=150;i++){
  const key='c-'+i,s=R.fresh(2,key,'medium');
  assert.deepEqual([R.W,R.H,s.catalogClassic],[72,72,'medium'],key);
  assert.ok(R.LANDMARKS.filter(m=>m.id.startsWith('far-')).length>=5,key);
  assert.equal(new Set(R.LANDMARKS.map(m=>m.x+':'+m.y)).size,R.LANDMARKS.length,key);
  const seen=new Uint8Array(R.W*R.H),todo=[s.hero];
  const index=(x,y)=>y*R.W+x;
  seen[index(s.hero.x,s.hero.y)]=1;
  for(let k=0;k<todo.length;k++){
   const {x,y}=todo[k];
   for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const a=x+dx,b=y+dy;
    if(a<0||b<0||a>=R.W||b>=R.H||seen[index(a,b)]||['water','rock'].includes(R.terrain(a,b)))continue;
    seen[index(a,b)]=1;todo.push({x:a,y:b});
   }
  }
  for(const id of ['keep','camp','wood','starter-camp','starter-shrine']){
   const p=R.LANDMARKS.find(m=>m.id===id);
   assert.ok(p&&seen[index(p.x,p.y)],key+' '+id);
  }
  updateScouting(s,R.W,R.H,R.LANDMARKS);
  assert.ok(wasScouted(s,R.LANDMARKS.find(m=>m.id==='starter-camp'),R.W,R.H),key);
 }
});

test('wide and old save geometry stays explicit, including for all factions',()=>{
 for(const id of ['grand-march',...['necromancer','warlock','sorceress','barbarian','wizard'].map(f=>'grand-march-'+f)]){
  const old=R.fresh(2,id,true),larger=R.fresh(2,id,'large');
  assert.deepEqual([R.W,R.H],[108,108]);
  assert.equal(R.LANDMARKS.filter(m=>m.neutral&&m.id.startsWith('road-')).length,6);
  assert.equal(adventureDensity(),1);
  R.selectScenario(id,old.catalogClassic);
  assert.deepEqual([R.W,R.H],[48,32]);assert.deepEqual(old.hero,{x:R.LANDMARKS[0].x,y:R.LANDMARKS[0].y});
  R.selectScenario(id,larger.catalogClassic);
  assert.deepEqual([R.W,R.H],[108,108]);assert.deepEqual(larger.hero,{x:R.LANDMARKS[0].x,y:R.LANDMARKS[0].y});
 }
});

test('all four selectable sizes retain their own snapshot and fit browser canvas limits',()=>{
 const modes={small:48,medium:72,large:108,huge:144};
 for(const [size,side] of Object.entries(modes)){
  const s=R.fresh(2,'c-7',size);
  assert.deepEqual([R.W,R.H,s.catalogClassic],[side,side,size]);
  assert.ok(R.W*32*adventureDensity()<=4096&&R.H*32*adventureDensity()<=4096);
  for(const id of ['home','starter-camp','keep','camp','far-east-gold'])
   assert.ok(R.LANDMARKS.find(p=>p.id===id),size+': '+id);
  assert.ok(R.route(s.hero,R.LANDMARKS.find(p=>p.id==='camp'))?.length);
  assert.ok(R.route(s.hero,R.LANDMARKS.find(p=>p.id==='keep'))?.length);
  assert.ok(R.scenario.challenge.limit>R.scoutingUntilDay(s.level,size));
 }
});

test('both sides can reach the same three kinds of opening sites at every size',()=>{
 for(const mode of ['small','medium','large','huge']){
  const s=R.fresh(2,'c-7',mode);
  for(const [bank,home] of [['west',s.hero],['east',R.LANDMARKS[6]]]){
   const sites=R.LANDMARKS.filter(m=>m.id.startsWith('shared-'+bank));
   assert.equal(sites.length,3);
   for(const m of sites){
    const p=R.route(home,m);
    assert.ok(p?.length>0&&p.length<=15,m.id+' '+mode);
   }
  }
 }
});

test('mine ownership transfers, spring boosts next day and the rival captures a local mine on its own turn',()=>{
 const s=R.fresh(2,'c-7','medium');
 const get=id=>R.LANDMARKS.find(x=>x.id==='shared-'+id);
 const mine=get('west-mine'),spring=get('west-spring'), east=get('east-mine');
 R.arrival(s,mine); R.arrival(s,spring);
 assert.equal(R.sharedGoldIncome(s,'player'),100);
 const gold=s.gold, move=R.dayBudget(s);
 R.nextDay(s); assert.equal(s.gold-gold,1100); assert.equal(s.move,move+300);
 R.visitSharedSite(s,mine,'rival'); assert.equal(R.sharedGoldIncome(s,'player'),0);
 s.day=6;
 const from=R.route(R.LANDMARKS[6],east).at(-2)??R.LANDMARKS[6];
 Object.assign(s.rival,{x:from.x,y:from.y,delay:0});
 const steps=[];
 R.worldTurn(s,p=>steps.push(p));
 assert.ok(steps.length>0);
 assert.equal(R.strategicOwner(s,east),'rival');
 assert.equal(R.sharedGoldIncome(s,'rival'),200);
});

test('every marked crossing has dry approaches, including formerly blocked maps',()=>{
 for(const n of [8,19,113,116]){
  for(const mode of ['small','medium','large','huge']){
   const s=R.fresh(2,'c-'+n,mode);
   for(const y of R.scenario.bridges){
    const x=R.riverColumn(y),west={x:x-2,y},east={x:x+2,y};
    assert.equal(R.terrain(x,y),'bridge');
    assert.equal(R.terrain(x-1,y),'grass');
    assert.equal(R.terrain(x+1,y),'grass');
    assert.ok(R.route(west,east)?.some(p=>p.x===x&&p.y===y));
   }
   assert.ok(R.LANDMARKS.some(m=>m.crossingSign));
  }
 }
});

test('a crossing guide walks directly across surveyed ground, without entering fog',()=>{
 const s=R.fresh(2,'c-19','medium');
 const row=R.scenario.bridges[0], x=R.riverColumn(row);
 s.hero={x:x-2,y:row};
 const visible=p=>p.y===row&&Math.abs(p.x-x)<=2;
 assert.equal(R.crossingRoute(s,visible).across,true);
 const west=p=>visible(p)&&p.x<=x;
 const choice=R.crossingRoute(s,west);
 assert.equal(choice.across,false);
 assert.ok(choice.path.every(west));
 const tower=R.LANDMARKS.find(m=>m.scout);
 assert.ok(tower);
 R.arrival(s,tower);assert.ok(s.caches[tower.id]);
 updateScouting(s,R.W,R.H,R.LANDMARKS);
 assert.ok(wasScouted(s,{x:tower.x+6,y:tower.y},R.W,R.H));
});

test('larger maps have distributed, accessible camps and optional fights rather than only gate loot',()=>{
 for(const [mode,min] of [['medium',10],['large',20],['huge',35]]){
  const s=R.fresh(2,'c-19',mode);
  const points=R.LANDMARKS.filter(m=>/^frontier-\d+-\d+$/.test(m.id));
  assert.ok(points.length>=min,mode+': '+points.length);
  for(const east of [false,true]){
   const home=east?R.LANDMARKS[6]:s.hero,local=points.filter(m=>(m.x>R.riverColumn(m.y))===east);
   assert.ok(local.some(m=>m.neutral),mode+' '+east);
   assert.ok(local.some(m=>m.scout||m.training),mode+' '+east);
   const guard=local.find(m=>m.neutral);
   assert.ok(R.route(home,guard)?.length,guard.id);
  }
 }
});

test('scenario card advertises actual map dimensions and a distinct pace for all sizes',async()=>{
 const {scenarioScale}=await import('../dist/scenarios.mjs?v=111');
 const labels=[];
 for(const mode of ['small','medium','large','huge']){
  R.fresh(2,'c-19',mode);
  const card=scenarioScale(R.scenario);
  assert.equal(card.size,mode);assert.equal(card.width,R.W);assert.equal(card.height,R.H);
  labels.push(card.pace);
 }
 assert.equal(new Set(labels).size,4);
 R.fresh(2,'march-1');
 const authored=scenarioScale(R.scenario);
 assert.equal(authored.width,R.W);assert.equal(authored.height,R.H);
});

test('both shores get three progressively stronger opt-in companies and safe paths around the nearest',()=>{
 for(const mode of ['small','medium','large','huge']){
  const s=R.fresh(2,'c-19',mode);
  for(const [side,base] of [['west',s.hero],['east',R.LANDMARKS[6]]]){
   const camps=R.LANDMARKS.filter(m=>m.company&&m.id.includes(side));
   assert.equal(camps.length,3);
   assert.ok(camps[0].loot<camps[2].loot);
   const guard=camps[0];
   assert.ok(R.route(base,guard)?.length);
   const beyond={x:guard.x+1,y:guard.y}, before={x:guard.x-1,y:guard.y};
   if(!R.same(beyond,base)){
    const src={...s,hero:before};
    assert.ok(R.routeHero(src,beyond)?.every(p=>!R.same(p,guard)));
   }
  }
 }
});
test('walking over an unclaimed mine yields a visible discovery once, not invisible repeat money',()=>{
 const s=R.fresh(2,'c-19','medium'),mine=R.LANDMARKS.find(m=>m.id==='shared-west-mine');
 assert.equal(R.routeFind(s,mine),true);
 R.arrival(s,mine);
 assert.equal(R.routeFind(s,mine),false);
 assert.equal(R.sharedGoldIncome(s,'player'),100);
 R.visitSharedSite(s,mine,'rival');
 assert.equal(R.routeFind(s,mine),true);
});

test('a fog click plans only to the known frontier without fighting, and can reveal the next stretch',()=>{
 const s=R.fresh(2,'grand-march','large');
 updateScouting(s,R.W,R.H,R.LANDMARKS);
 const guard=R.LANDMARKS.find(m=>m.id==='company-west-0'),known=p=>wasScouted(s,p,R.W,R.H);
 assert.equal(known(guard),false);
 const edge=R.knownFrontier(s,guard,known);
 assert.ok(edge&&known(edge));
 const path=R.routeHero(s,edge,known);
 assert.ok(path.length&&path.every(known));
 s.hero=edge;updateScouting(s,R.W,R.H,R.LANDMARKS);
 assert.ok(known(guard)||R.knownFrontier(s,guard,known));
});
