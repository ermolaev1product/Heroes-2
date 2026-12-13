import {test} from 'node:test';
import assert from 'node:assert/strict';
import {describeMapTarget,terrainLabelAt} from '../dist/map-description.mjs';
test('resource and camp descriptions use their own names, without an extra confirmation dialog',()=>{
 assert.match(describeMapTarget({name:'Пограничная застава',hint:'Бой за заставу'}),/Пограничная застава.*Бой за заставу.*ещё раз/);
 assert.match(describeMapTarget({name:'Руда у переправы',hint:'Забрать 5 руды'},{later:true}),/Руда у переправы.*5 руды.*следующий день/);
});
test('blocked terrain has a specific explanation',()=>{
 assert.equal(terrainLabelAt('rock'),'Скалы');
 assert.equal(describeMapTarget(null,{passable:false,ground:'rock'}),'Скалы. Через них не пройти.');
 assert.match(describeMapTarget(null,{passable:false,ground:'water'}),/мост или брод/);
});
