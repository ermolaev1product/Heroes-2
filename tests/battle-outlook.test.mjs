import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
import {battleOutlook} from '../dist/battle-outlook.mjs';
test('28 starting peasants receive a clear warning against a veteran fortress',()=>{
 const s=R.fresh(2,'grand-march',true);s.day=21;
 const b=R.battle(s,'keep'),before=JSON.stringify(b);
 const out=battleOutlook(b,R.battleSpec,R.count);
 assert.equal(out.you.heads,28);
 assert.ok(['danger','behind'].includes(out.tier));
 assert.ok(out.enemy.ranged>out.you.ranged);
 assert.equal(JSON.stringify(b),before);
});
test('real unit quality matters even when your count does not increase',()=>{
 const s=R.fresh(2,'grand-march',true);
 const base=battleOutlook(R.battle(s,'keep'),R.battleSpec,R.count);
 s.army={paladin:28};
 const strong=battleOutlook(R.battle(s,'keep'),R.battleSpec,R.count);
 assert.equal(strong.you.heads,base.you.heads);assert.equal(strong.tier,'ahead');
 assert.ok(strong.you.power>base.you.power*3);
});
