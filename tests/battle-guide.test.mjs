import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../dist/rules.mjs';
import {battleGuide,battleGuideStrike} from '../dist/battle-guide.mjs';

const make = (id,team,key,hp,x,y) => ({id,team,key,hp,x,y,classic:true,faction:'knight'});
const battle = (units,campaign=true) => ({units,campaign,idx:0,round:1,bonus:1,heroAttack:1,heroDefense:0});

test('field guide uses real in-game counts, stack stats, and ranged damage',()=>{
 const ally=make('ally','p','bow',23,0,0);
 const enemy=make('enemy','e','ward',16,8,0);
 const b=battle([ally,enemy]);
 const before=structuredClone(b);
 const info=battleGuide(b,R);
 assert.equal(info.activeId,'ally');
 assert.equal(info.byId.ally.role,'Стрелок');
 assert.equal(info.byId.ally.count,3);
 assert.equal(info.byId.ally.hpEach,10);
 assert.equal(info.byId.ally.damageEach,3);
 assert.equal(info.byId.ally.examples[0].damage,R.damage(b,ally,enemy));
 assert.equal(info.byId.ally.examples[0].mode,'shot');
 assert.equal(info.byId.enemy.examples[0].canHit,false);
 assert.deepEqual(b,before);
});

test('an engaged shooter is weaker next to its target, cannot shoot far, and may get a counter',()=>{
 const ally=make('ally','p','bow',20,1,1);
 const near=make('near','e','ward',30,2,1);
 const far=make('far','e','ward',6,8,1);
 const b=battle([ally,near,far]);
 const strike=battleGuideStrike(b,'ally','near',R);
 assert.equal(strike.canHit,true);
 assert.equal(strike.damage,R.damage(b,ally,near));
 assert.ok(strike.retaliation>0);
 assert.match(strike.note,/Вблизи/);
 assert.equal(battleGuideStrike(b,'ally','far',R).damage,null);
 assert.match(battleGuideStrike(b,'ally','far',R).note,/связан/);
 near.retaliated=b.round;
 assert.equal(battleGuideStrike(b,ally,near,R).retaliation,0);
});

test('standalone guide lists six castles with playable upgrade stats plus neutral units',async()=>{
 const {battleGuideRoster,battleGuideRosterStrike}=await import('../dist/battle-guide.mjs');
 const {KINGDOMS}=await import('../dist/kingdoms.mjs');
 const sections=battleGuideRoster(R,KINGDOMS);
 assert.equal(sections.length,7);
 const knight=sections.find(f=>f.id==='knight');
 const peasants=knight.units.find(u=>u.key==='ward');
 const archers=knight.units.find(u=>u.key==='bow');
 const rangers=knight.units.find(u=>u.key==='bow~2');
 assert.equal(peasants.hpEach,2); // local game, not the original historical table
 assert.equal(archers.damageEach, R.unitSpec('bow',true,'knight').damage);
 assert.equal(rangers.name,R.unitSpec('bow~2',true,'knight').name);
 assert.equal(rangers.grade,2);
 assert.equal(sections.find(f=>f.id==='warlock').units.find(u=>u.key==='paladin~3').name,'Чёрный дракон');
 const slinger=sections.find(f=>f.id==='neutral').units.find(u=>u.key==='slinger');
 assert.equal(slinger.name,'Пращники');
 assert.equal(slinger.range,4);
 assert.equal(battleGuideRosterStrike(slinger,peasants,R).damage,30);
 assert.equal(battleGuideRosterStrike(slinger,peasants,R,{adjacent:true}).damage,19);
 assert.equal(battleGuideRosterStrike(peasants,slinger,R).canHit,false);
});
