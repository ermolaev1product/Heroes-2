// Adventure AI chooses one goal from information actually known to the rival.
// It has no access to game state, the real player position, or hidden garrisons.
const policy=Object.freeze([
 //                     first raid, threat range, retreat ratio, resupply wait
 Object.freeze({capture:30,hunt:39,raid:0, raidDay:Infinity,threat:2,retreat:2.25,restock:6,stock:8,memory:0,reach:4,chase:1.27,risk:3.5}),
 Object.freeze({capture:38,hunt:44,raid:52,raidDay:11,threat:3,retreat:1.8,restock:5,stock:7,memory:1,reach:5,chase:1.19,risk:3.0}),
 Object.freeze({capture:53,hunt:54,raid:68,raidDay:8,threat:4,retreat:1.52,restock:4,stock:5,memory:2,reach:7,chase:1.14,risk:2.4}),
 Object.freeze({capture:62,hunt:68,raid:86,raidDay:6,threat:5,retreat:1.32,restock:3,stock:4,memory:2,reach:10,chase:1.09,risk:1.9}),
 Object.freeze({capture:70,hunt:76,raid:104,raidDay:4,threat:6,retreat:1.2,restock:3,stock:3,memory:3,reach:13,chase:1.04,risk:1.5})
]);
export const RIVAL_MAP_POLICY=policy;
const pkey=p=>p.x+':'+p.y;
const isPoint=p=>Number.isInteger(p?.x)&&Number.isInteger(p?.y);
const finite=n=>Number.isFinite(n);
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const near=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
export const rivalDistance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const present=(n,fallback)=>finite(n)?n:fallback;
const bounded=(n,min,max)=>Math.max(min,Math.min(max,n));
const FORT_RANGE=15;
const validKind=new Set(['fort','castle','outpost','supply','site']);
const validOwner=new Set(['rival','player','neutral','unknown']);

// distance receives two points (not a mutable game object); return Infinity for a
// known unreachable/cut-off point. It should be cheap. If absent, use Manhattan.
export function chooseRivalGoal({
 day,level,rival,targets=[],visibleEnemies=[],lastSeen=null,readyStock=0,lastResupply=0,previousIntent=null,distance=rivalDistance
}){
 if(!isPoint(rival))throw new TypeError('rival requires integral x and y');
 const d0=Number.isInteger(day)?Math.max(1,day):1, ix=Number.isInteger(level)&&policy[level]?level:2, p=policy[ix];
 const power=Math.max(1,present(rival.power,1)), own={x:rival.x,y:rival.y};
 const enemy=visibleEnemies.filter(e=>isPoint(e)&&finite(e.power)&&e.power>0);
 const weak=enemy.filter(e=>e.power<=power*p.chase);
 const strong=enemy.filter(e=>e.power>power*p.retreat);
 const threatened=strong.some(e=>near(own,e)<=p.threat);
 const usable=targets.filter(t=>isPoint(t)&&validKind.has(t.kind)&&typeof t.id==='string'&&validOwner.has(t.owner??'unknown')&&(t.kind!=='supply'||t.visible===true||t.observed===true));
 const fort=usable.find(t=>t.kind==='fort'&&t.owner==='rival');
 const safeDistance=(a,b)=>{
  const n=distance(a,b);
  return typeof n==='number'&&n>=0?n:Infinity;
 };
 const fortDist=fort?safeDistance(own,fort):Infinity;
 const choices=[];
 function rank(t,action,base){
  const dst=safeDistance(own,t);
  if(!finite(dst))return;
  if(threatened&&action!=='retreat'&&action!=='defend'&&strong.some(e=>near(e,t)<=2))return;
  const danger=strong.reduce((n,e)=>near(e,t)<=2?n+30:near(e,t)<=3?n+11:n,0);
  const stick=previousIntent?.targetId===t.id&&previousIntent.day>=d0-2&&previousIntent.day<d0&&dst>0?5:0;
  choices.push({t,action,score:base-p.risk*dst-danger+stick,dst});
 }
 for(const t of usable){
  const owner=t.owner??'unknown', dst=safeDistance(own,t);
  if(!finite(dst)||dst===0||same(t,own))continue;
  const absence=bounded(d0-present(t.lastVisit,d0-3),0,12);
  // A guarded player objective is only judged from data actually observed.
  // Omit guardPower if its garrison is unknown.
  const guardKnown=t.visible===true&&finite(t.guardPower);
  const guard=guardKnown?Math.max(0,t.guardPower):null;
  const defeatingGuard=guard===null||guard<=power*(ix>=3?.93:1.11);
  switch(t.kind){
   case 'fort':
    if(owner==='rival')break;
    if(ix>=2&&owner==='player'&&guardKnown&&defeatingGuard)rank(t,'capture',p.capture+23+absence*.65);
    else if(owner!=='rival'&&defeatingGuard)rank(t,'scout',32+absence);
    break;
   case 'castle': {
    if(owner!=='player'||!defeatingGuard)break;
    const immediateDefenders=enemy.filter(e=>same(e,t)).reduce((n,e)=>n+e.power,0);
    if((guard??0)+immediateDefenders>power*(ix<2?1.15:1.03))break;
    if(d0>=p.raidDay&&guardKnown&&!threatened)rank(t,'raid',p.raid+bounded(d0-p.raidDay,0,9)*2+Math.max(0,16-((guard??0)+immediateDefenders)/power*15));
    else if(d0>=p.raidDay&&dst>2&&!threatened&&isPoint(t.stagingPoint)&&!same(own,t.stagingPoint)&&near(t,t.stagingPoint)>=2){
     rank({...t.stagingPoint,id:t.id},'scout',p.capture+8+Math.min(15,absence));
    }
    break;
   }
   case 'outpost':
    if(owner==='rival')rank(t,'patrol',24+absence*1.3);
    else if(defeatingGuard)rank(t,owner==='unknown'?'scout':'capture',p.capture+(owner==='player'?15:owner==='unknown'?-10:0)+absence);
    break;
   case 'supply':
    if(ix>=1&&defeatingGuard)rank(t,'gather',20+ix*7+bounded(present(t.value,0)/45,0,18)+(power<22?9:0));
    break;
   case 'site':
    if(defeatingGuard)rank(t,'patrol',29+absence*1.8);
    break;
  }
 }
 for(const e of weak){
  const dst=safeDistance(own,e);
  if(dst>p.reach||threatened)continue;
  const id=String(e.id??'hero:'+pkey(e));
  rank({...e,id},'chase',p.hunt+bounded((power-e.power)/power*22,-6,17));
 }
 if(!enemy.length&&p.memory&&isPoint(lastSeen)&&finite(lastSeen.day)&&lastSeen.day<=d0&&d0-lastSeen.day<=p.memory&&!same(own,lastSeen)&&
    (!finite(lastSeen.power)||lastSeen.power<=power*p.chase)){
  const dst=safeDistance(own,lastSeen);
  if(dst<=p.reach)rank({...lastSeen,id:String(lastSeen.id??'last:'+pkey(lastSeen))},'scout',p.hunt-15-(d0-lastSeen.day)*6);
 }
 if(fort&&finite(fortDist)){
  const closeEnemy=enemy.some(e=>near(e,fort)<=2&&near(own,fort)<=near(e,fort)+3);
  if(closeEnemy)rank(fort,'defend',88);
  if(fortDist>0&&fortDist<=FORT_RANGE&&readyStock>=p.stock&&d0-lastResupply>=p.restock)
   rank(fort,'resupply',p.capture+25+bounded(readyStock*2,0,18)+(power<28?8:0));
 }
 if(threatened){
  // Refuge is measured against visible threat only. No hidden pursuit knowledge.
  const fromDanger=t=>Math.min(...strong.map(e=>near(e,t)));
  const here=fromDanger(own);
  for(const t of [fort,...usable]){
   if(!t||same(own,t)||!['fort','outpost','site'].includes(t.kind)||(t.owner==='player'&&t.kind!=='site'))continue;
   const away=fromDanger(t)-here, dst=safeDistance(own,t);
   if(!finite(dst)||away<=1||dst>p.threat+7)continue;
   rank(t,'retreat',95+bounded(away*4,0,27)+(fort===t?9:0));
  }
 }
 choices.sort((a,b)=>b.score-a.score||a.dst-b.dst||(a.t.id<b.t.id?-1:a.t.id>b.t.id?1:0));
 const choice=choices[0], t=choice?.t??own;
 return {
  point:{x:t.x,y:t.y},targetId:choice?.t.id??null,action:choice?.action??'hold',score:choice?Math.round(choice.score*100)/100:0,
  nextIntent:choice?{targetId:choice.t.id,day:d0}:null
 };
}
