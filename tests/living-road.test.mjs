import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs?v=52';
const sc='living-road';
const crossing=()=>({x:R.riverColumn(R.OLD_FORD_ROW),y:R.OLD_FORD_ROW});
const terrain=()=>Object.values(crossing());
const wait=state=>R.nextDay(state);
const meet=state=>{const {x,y}=R.caravanAt(state);state.hero={x,y};};
test('four legal morning stops; leaving on day five does not end the ordinary siege',()=>{
 const state=R.fresh(2,sc),visited=[];
 for(let i=0;i<4;i++){
  const p=R.caravanAt(state); assert.ok(p&&R.routeHero(state,p));assert.ok(!R.LANDMARKS.some(q=>R.same(q,p)));
  assert.ok(!visited.some(q=>R.same(q,p)));visited.push(p);wait(state);
 }
 assert.equal(R.caravanAt(state),null);assert.equal(state.end,null);
 assert.equal(R.decideCaravan(state,'ford'),false);assert.equal(R.terrain(...terrain()),'water');
});
test('gold is granted exactly once, only when the hero meets the convoy, and does not open the ford',()=>{
 const state=R.fresh(2,sc), initial=state.gold;
 assert.equal(R.decideCaravan(state,'gold'),false);
 meet(state);assert.equal(R.decideCaravan(state,'gold'),true);assert.equal(state.gold,initial+600);
 assert.equal(R.decideCaravan(state,'ford'),false);assert.equal(state.gold,initial+600);
 assert.equal(R.terrain(...terrain()),'water');
});
test('bridge permanently shortens the path for either direction and persists with the scenario save',()=>{
 let state=R.fresh(2,sc), initial=state.gold;
 const west={x:9,y:7},east={x:15,y:7};
 const without=R.routeCost(west,R.route(west,east));
 meet(state);assert.ok(R.decideCaravan(state,'ford'));
 assert.equal(state.gold,initial);assert.equal(R.terrain(...terrain()),'bridge');
 assert.ok(R.routeCost(west,R.route(west,east))<without);
 assert.ok(R.route(east,west).some(p=>R.same(p,crossing())));
 wait(state);state=JSON.parse(JSON.stringify(state));
 R.selectScenario(sc);R.syncLivingRoad(state);assert.equal(R.terrain(...terrain()),'bridge');
});
test('classic knight game and campaign catalogue do not acquire the experiment or inherit terrain',()=>{
 const experiment=R.fresh(2,sc);meet(experiment);assert.ok(R.decideCaravan(experiment,'ford'));
 const classic=R.fresh(2,'knight');assert.equal(R.caravanAt(classic),null);assert.equal(R.oldFordOpen,false);
 assert.equal(R.terrain(...terrain()),'water');assert.equal(R.decideCaravan(classic,'gold'),false);
 assert.equal(Object.keys(R.MAPS).filter(id=>/^c-\d+$/.test(id)).length,150);
 assert.equal(R.CAMPAIGNS.reduce((n,c)=>n+c.chapters.length,0),80);
});
