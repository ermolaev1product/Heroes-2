import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trotPose,travelSchedule,gaitFrame,between} from '../dist/adventure-motion.mjs?v=51';
test('opposite hoof pairs alternate; the horse plants its feet at the end',()=>{
 const first=trotPose(58,850),second=trotPose(175,850);
 assert.ok(first.stride>.7);assert.ok(second.stride<-.7);
 assert.ok(first.lift>1.7&&second.lift>1.7);
 assert.deepEqual(trotPose(0,850),{stride:0,lift:0});
 assert.ok(Math.abs(trotPose(850,850).stride)===0);
 assert.equal(trotPose(850,850).lift,0);
});
test('same speed, tile endpoints, imported atlas frame timing and instant profile',()=>{
 const path=[{x:1,y:0},{x:2,y:0},{x:3,y:1}];
 const line=travelSchedule({x:0,y:0},path);
 assert.ok(Math.abs(line.at(-1).end-(300+150*Math.SQRT2))<1e-6);
 assert.deepEqual(line[1].from,path[0]);assert.equal(between(line[1].from,line[1].to,1).x,2);
 assert.equal(gaitFrame(1).frame,8);assert.equal(travelSchedule({x:0,y:0},path,'instant').at(-1).end,0);
});
