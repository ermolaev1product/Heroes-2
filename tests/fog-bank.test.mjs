import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fogDistance,fogDepth,veilOpacity,paintFogPixels,fogRevealProgress,FOG_DISSOLVE_MS} from '../dist/fog-bank.mjs';
test('mist feathers across mapped and unmapped land without changing scouting',()=>{
 const w=14,h=8,marks=('11111000000000').repeat(h);
 const pixels=new Uint8ClampedArray(w*h*25*4);
 paintFogPixels(pixels,w,h,marks);
 const alpha=(x,y)=>pixels[4*(y*w*5+x)+3];
 assert.equal(alpha(10,19),0);
 assert.ok(alpha(23,19)>0 && alpha(23,19)<110);
 assert.ok(alpha(29,19)>alpha(25,19));
 assert.ok(alpha(61,19)>225);
 assert.ok(alpha(61,19)<255);
 assert.equal(marks[4], '1');
 assert.equal(marks[5], '0');
 const d=fogDistance(marks,w,h);
 assert.equal(fogDepth(d,w,h,5,4),0);
 assert.ok(veilOpacity(0,.70)>veilOpacity(0,.30));
});

test('newly scouted terrain becomes readable within a tenth of a second',()=>{
 assert.equal(fogRevealProgress(-5),0);
 assert.ok(fogRevealProgress(80)>=.75);
 assert.equal(fogRevealProgress(FOG_DISSOLVE_MS),1);
 assert.equal(fogRevealProgress(1000),1);
 assert.ok(FOG_DISSOLVE_MS<=175);
});
