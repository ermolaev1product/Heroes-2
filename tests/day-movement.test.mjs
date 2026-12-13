import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
for(const map of ['c-9','c-17','c-37','c-149']){
 test('hero spends movement and cannot move again without ending the day: '+map,()=>{
  const s=R.fresh(2,map,true),maximum=s.move,start={...s.hero};
  const p=R.LANDMARKS.find(m=>m.id==='chest');
  const segment=R.route(s.hero,p);
  assert.ok(segment?.length);
  const walk=[...segment,...R.route(p,start)];
  let squares=0;
  for(let repeats=0;repeats<100;repeats++){
   const leg=walk[squares%walk.length], steps=R.walkBudget(s.hero,[leg],s.move);
   if(!steps.n)break;
   assert.ok(steps.spent>0);
   s.hero=leg;
   s.move-=steps.spent;
   squares++;
  }
  assert.ok(squares>0&&squares<100);
  const blocked=walk[squares%walk.length];
  assert.equal(R.walkBudget(s.hero,[blocked],s.move).n,0);
  assert.equal(s.day,1);
  R.nextDay(s);
  assert.equal(s.move,maximum);
  assert.equal(R.walkBudget(s.hero,[blocked],s.move).n,1);
 });
}
