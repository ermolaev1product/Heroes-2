import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
test('entire garrison stack moves to hero and merges without changing totals',()=>{
 const s=R.fresh(2,'grand-march',true), start=s.army.ward,n=s.garrison.ward;
 assert.deepEqual(R.moveTroopStack(s,'garrison','ward','army','ward'),{ok:true,amount:n,swap:false});
 assert.equal(s.army.ward,start+n);
 assert.equal(s.garrison.ward,0);
 assert.equal(R.moveTroopStack(s,'garrison','ward','army','ward').ok,false);
});
test('may transfer to an empty slot or exchange different stacks in opposite rows',()=>{
 const s=R.fresh(2,'grand-march',true),start=s.army.ward;
 s.army.bow=8;
 assert.equal(R.moveTroopStack(s,'army','bow','garrison').ok,true);
 assert.equal(s.garrison.bow,8);
 assert.deepEqual(R.moveTroopStack(s,'army','ward','garrison','bow'),{ok:true,amount:start,swap:true});
 assert.deepEqual([s.army.ward,s.army.bow,s.garrison.ward,s.garrison.bow],[0,8,start+10,0]);
});
test('cannot empty the hero army or move troops remotely',()=>{
 const s=R.fresh(2,'grand-march',true),initial=s.army.ward;
 assert.match(R.moveTroopStack(s,'army','ward','garrison','ward').reason,/хотя бы один/);
 assert.equal(s.army.ward,initial);
 s.hero={x:s.hero.x+1,y:s.hero.y};
 assert.match(R.moveTroopStack(s,'garrison','ward','army','ward').reason,/должен быть в замке/);
});
