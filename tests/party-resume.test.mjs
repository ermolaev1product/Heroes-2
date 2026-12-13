import test from 'node:test';
import assert from 'node:assert/strict';
import {activeParty,rememberParty} from '../dist/party-resume.mjs';

function entry(state=null){
 return {state,writes:0,replaceState(next,unused,...url){assert.equal(unused,'');assert.equal(url.length,0);this.state=next;this.writes++}};
}
const slot=(id,view='map',b=null)=>({s:{schema:1,hero:{x:26,y:44},army:{ward:28,bow:8},scenarioId:id,day:7},view,b});

test('an in-game reload restores the tab’s scenario, not another tab’s most recent game',()=>{
 const tab=entry({fromCatalog:true}), castle=slot('c-2','castle'), newest=slot('c-15');
 const slots=new Map([['c-2',castle],['c-15',newest]]);
 rememberParty(tab,'c-2');rememberParty(tab,'c-2');
 assert.equal(tab.writes,1);assert.equal(tab.state.fromCatalog,true);
 assert.equal(activeParty(tab,id=>slots.get(id)),castle);
 assert.equal(activeParty(entry(),id=>slots.get(id)),null);
});

test('a battle can reload and an explicit exit stops recovery',()=>{
 const tab=entry(), battle=slot('c-4','map',{turn:4});
 rememberParty(tab,'c-4');
 assert.deepEqual(activeParty(tab,()=>battle).b,{turn:4});
 assert.equal(activeParty(tab,()=>slot('wrong')),null);
 assert.equal(activeParty(tab,()=>null),null);
 rememberParty(tab,null);rememberParty(tab,null);
 assert.equal(tab.writes,2);
 assert.equal(activeParty(tab,()=>battle),null);
});

test('restrictive history does not prevent play',()=>{
 const tab={state:null,replaceState(){throw new Error('SecurityError')}};
 assert.doesNotThrow(()=>rememberParty(tab,'c-2'));
});
