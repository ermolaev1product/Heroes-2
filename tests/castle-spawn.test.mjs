import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
test('every new single-player scenario places the hero in the home tile',()=>{
 const ids=['first-steps','living-road','knight',...Array.from({length:150},(_,i)=>'c-'+(i+1)),...R.CAMPAIGNS.flatMap(c=>c.chapters.map(ch=>ch.id))];
 for(const id of ids){
  const s=R.fresh(2,id,true),home=R.LANDMARKS[0];
  assert.equal(home.id,'home',id);assert.ok(R.same(s.hero,home),id);
 }
});
