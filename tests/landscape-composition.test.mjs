import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ridgePeaks} from '../dist/landscape-composition.mjs';
import * as R from '../dist/rules.mjs?v=52';
test('thick wall becomes a few separated high peaks; an isolated rock stays small',()=>{
 const w=12,h=12;
 const peaks=ridgePeaks(w,h,(x,y)=>(x>1&&x<8&&y>1&&y<8||x===10&&y===10)?'rock':'grass');
 assert.ok(peaks.size>1&&peaks.size<10);
 assert.ok(!peaks.has(130));
});
test('catalogue and campaign starts have unobstructed skylines, with distant ridges on all 230 layouts',()=>{
 const ids=[...Object.keys(R.MAPS).filter(id=>/^c-\d+$/.test(id)),...R.CAMPAIGNS.flatMap(g=>g.chapters.map(m=>m.id))];
 assert.equal(ids.length,230);
 for(const id of ids){
  const {hero}=R.fresh(2,id,true);
  const peaks=ridgePeaks(R.W,R.H,R.terrain), points=[...peaks].map(k=>[k%R.W,Math.floor(k/R.W)]);
  let eligible=0;
  for(let y=0;y<R.H;y++)for(let x=0;x<R.W;x++)if(R.terrain(x,y)==='rock')eligible++;
  assert.ok(eligible>0&&points.length<eligible,id);
  for(const [x,y] of points){
   assert.equal(R.terrain(x,y),'rock',id);
   assert.ok(Math.abs(x-hero.x)>6||y<hero.y-7||y>hero.y+2,id);
   assert.ok(!points.some(([a,b])=>(a!==x||b!==y)&&Math.max(Math.abs(x-a),Math.abs(y-b))<3),id);
  }
 }
});
