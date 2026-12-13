import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs?v=52';
import {FIRST_STEPS_ID,firstStepsStage,recordFirstSteps} from '../dist/first-steps.mjs';
test('first ride follows the actual explored action order and ends without an AI',()=>{
 const s=R.fresh(0,FIRST_STEPS_ID,true);
 assert.equal(s.rival,undefined);
 assert.equal(firstStepsStage(s),0);
 assert.equal(recordFirstSteps(s,'day'),false);
 assert.equal(recordFirstSteps(s,'build'),false);
 assert.equal(recordFirstSteps(s,'hero'),true);
 assert.equal(firstStepsStage(s),1);
 const chest=R.LANDMARKS.find(x=>x.id==='chest');
 assert.ok(R.routeHero(s,chest).length>0);
 R.arrival(s,chest);assert.equal(firstStepsStage(s),2);
 assert.equal(recordFirstSteps(s,'build'),true);
 assert.equal(firstStepsStage(s),3);
 R.nextDay(s);assert.equal(recordFirstSteps(s,'day'),true);
 assert.equal(R.evaluateQuest(s),'won');
});
test('ordinary parties and campaign starts are not guided or affected',()=>{
 for(const [id,classic] of [['c-9',true],[R.CAMPAIGNS[0].chapters[0].id,false]]){
  const state=R.fresh(2,id,classic);
  assert.equal(firstStepsStage(state),-1);
  assert.equal(recordFirstSteps(state,'hero'),false);
  assert.equal(state.guide,undefined);
 }
});
