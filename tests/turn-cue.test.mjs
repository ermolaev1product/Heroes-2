import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
test('end-turn cue also detects a positive balance too small for any step',()=>{
 const s=R.fresh(2,'grand-march',true);
 assert.equal(R.hasAdventureStep(s),true);
 s.move=24;
 assert.equal(R.hasAdventureStep(s),false);
 s.move=0;
 assert.equal(R.hasAdventureStep(s),false);
});
