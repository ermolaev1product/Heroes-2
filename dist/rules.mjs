import {primaryStats,collectRelic,readObelisk,digRelic} from './relics.mjs?v=111';
import {getSpell,canCast,spellList,magicDawn,studyGuild,prepareMagic,manaMax} from './magic.mjs?v=111';
import {battleOutlook} from './battle-outlook.mjs?v=86';
import {MILL_GUARD,GRAIN,PEASANTS,roadRelation,roadBlocks,grainShown,roadOffer,startRoadTalk,chooseRoad,gatherRoadGrain,expireRoadPromises,settleRoadParty,rivalRoadGoal,rivalRoadArrival} from './road-diplomacy.mjs?v=111';
export {roadRelation,grainShown};
import {chooseRivalGoal} from './rival-plan.mjs?v=81';
import {nemesisProfile,KINGDOM_DIFFICULTY} from './kingdoms.mjs?v=81';
import {readyReserve,switchPartyHero} from './party-heroes.mjs?v=111';
export * from './party-heroes.mjs?v=111';
import {grantXP,heroRank} from './hero-growth.mjs';
export * from './hero-growth.mjs';
import {FIRST_STEPS_ID,firstStepsStage} from './first-steps.mjs?v=60';
import {RIVAL_POLICY,rivalStrength,newRival,developRival} from './rival-development.mjs?v=111';
import {localUnitSpec,rankedRecruit,baseUnit,rankKey,unitGroupCount,rosterFor,RECRUITS,startTown,emptyRanks,openDwelling,buildWorks,weeklyRecruitment} from './knight-town.mjs?v=111';
import {MAPS,DEFAULT_SCENARIO,CONTRACTS,REGIONS,CHAPTERS,MARCH,CAMPAIGNS,catalogMap,campaignMap} from './scenarios.mjs?v=111';
export let W=24,H=16;
export const BW=9,BH=5;
export const LEVELS=['Новичок','Простак','Стандартный','Опытный','Бог'];
export const SPEC={
ward:{name:'Дружина',hp:12,damage:4,speed:2,range:1,price:18},
bow:{name:'Следопыты',hp:8,damage:3,speed:2,range:4,price:28},
rider:{name:'Всадники',hp:18,damage:6,speed:3,range:1,price:50},
raider:{name:'Налётчики',hp:10,damage:4,speed:2,range:1},
slinger:{name:'Пращники',hp:7,damage:3,speed:2,range:4},
guard:{name:'Стража вышки',hp:15,damage:5,speed:2,range:1}
};
export {MAPS,DEFAULT_SCENARIO,CONTRACTS,REGIONS,CHAPTERS,MARCH,CAMPAIGNS,catalogMap};
export const unitSpec=(key,classic=false,faction='knight')=>(classic?localUnitSpec(faction,key):null)??SPEC[key];
export const battleSpec=(u)=>unitSpec(u.key,u.classic,u.faction);
export {buildWorks};
export let scenario=MAPS.amber;
export const OLD_FORD_ROW=7;
export const CARAVAN_GOLD=600;
export let oldFordOpen=false;
const caravanStops=[{x:7,y:9},{x:9,y:8},{x:10,y:7},{x:9,y:6}];
export function syncLivingRoad(s){
 const open=scenario.livingRoad===true&&s?.scenarioId===scenario.id&&s.caravanDeal==='ford';
 if(open!==oldFordOpen){oldFordOpen=open;roadScenario=null}
}
export function caravanAt(s){
 const p=scenario.livingRoad&&s.scenarioId===scenario.id&&!s.caravanDeal&&caravanStops[s.day-1];
 return p?{...p,id:'royal-caravan',name:'Дорожный обоз',hint:'Следующим утром обоз уйдёт дальше'}:null;
}
export function decideCaravan(s,decision){
 const at=caravanAt(s);
 if(s.end||!at||!same(s.hero,at)||!['gold','ford'].includes(decision))return false;
 s.caravanDeal=decision;
 if(decision==='gold')s.gold+=CARAVAN_GOLD;
 syncLivingRoad(s);
 return true;
}
export let LANDMARKS=scenario.landmarks;
export function selectScenario(key,classicCatalog=false){scenario=(classicCatalog?(campaignMap(key,classicCatalog)??catalogMap(key,classicCatalog)):null)??MAPS[key]??MAPS.amber;LANDMARKS=scenario.landmarks;W=scenario.width??24;H=scenario.height??16;syncLivingRoad(null);return scenario;}
export const riverColumn=y=>scenario.river?.[Math.min(H-1,Math.max(0,y))]??11+Math.round(Math.sin((y+1)*.48)*1.2);
export function terrain(x,y,map=scenario){
 if(map.landmarks.some(m=>m.x===x&&m.y===y))return 'grass';
 const river=map===scenario?riverColumn(y):map.river?.[Math.min((map.height??16)-1,Math.max(0,y))]??11+Math.round(Math.sin((y+1)*.48)*1.2);
 if(x===river)return map.bridges.includes(y)||(map===scenario&&oldFordOpen&&y===OLD_FORD_ROW)?'bridge':'water';
 // A bridge includes a dry approach on each bank, not just a platform in water.
 if(map.bridges.includes(y)&&Math.abs(x-river)<=3)return 'grass';
 if(map.water(x,y))return 'water';
 // Keep the keep's actual front and skyline clear, not merely visually hidden.
 const home=map.landmarks[0],nearCastle=home?.id==='home'&&Math.abs(x-home.x)<=6&&y>=home.y-7&&y<=home.y+2;
 if(map.rocks(x,y)&&!nearCastle)return 'rock';
 if(map.pines(x,y)||((x*71+y*37+x*y*13)%23)<(map.look==='coast'?2:4))return 'pine';
 return 'grass';
}
export const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const same=(a,b)=>a.x===b.x&&a.y===b.y;
function around(p,w,h){return [[0,-1],[-1,0],[1,0],[0,1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>q.x>=0&&q.y>=0&&q.x<w&&q.y<h)}
function flatRoute(from,to,blocked=()=>false){if(same(from,to))return [];let q=[{...from,steps:[]}], seen=new Set([from.x+','+from.y]); for(let i=0;i<q.length;i++){const p=q[i];for(const n of around(p,W,H).sort((a,b)=>md(a,to)-md(b,to))){const k=n.x+','+n.y;if(seen.has(k)||blocked(n)||['water','rock'].includes(terrain(n.x,n.y)))continue;seen.add(k);let steps=[...p.steps,n];if(same(n,to))return steps;q.push({...n,steps})}}return null}
const id=p=>p.y*W+p.x;
let roadScenario, roads;
export function roadPaths(){
 if(roadScenario!==scenario){
  const pairs=[[0,2],[2,4],[4,6],[0,1],[1,3],[3,5],[5,6]];
  const paths=pairs.map(([a,b])=>[LANDMARKS[a],...(flatRoute(LANDMARKS[a],LANDMARKS[b])??[])]);
  if(scenario.wide)for(const [from,to] of [[LANDMARKS[1],'far-north-wood'],[LANDMARKS[5],'far-east-gold']]){
   const target=LANDMARKS.find(m=>m.id===to),path=target&&flatRoute(from,target);
   if(path?.length)paths.push([from,...path]);
  }
  const tiles=new Set(paths.flat().map(id));
  roads={paths,tiles};roadScenario=scenario;
 }
 return roads.paths;
}
export function roadAt(p){roadPaths();return roads.tiles.has(id(p))}
const clear=p=>p.x>=0&&p.x<W&&p.y>=0&&p.y<H&&!['water','rock'].includes(terrain(p.x,p.y));
const flatCost=p=>scenario.look==='snow'?150:100;
export function stepCost(a,b){
 if(!scenario.classic)return 1;
 const base=roadAt(a)&&roadAt(b)?75:flatCost(a);
 return a.x!==b.x&&a.y!==b.y?Math.floor(base*1.5):base;
}
// Remaining points can be positive but still not pay for a single legal step.
export function hasAdventureStep({hero,move},isKnown=()=>true){
 if(move<=0)return false;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy||dx&&dy&&!scenario.classic)continue;
  const q={x:hero.x+dx,y:hero.y+dy};
  if(clear(q)&&isKnown(q)&&(!dx||!dy||clear({x:hero.x+dx,y:hero.y})&&clear({x:hero.x,y:hero.y+dy}))&&stepCost(hero,q)<=move)return true;
 }
 return false;
}
export function route(from,to,blocked=()=>false){
 if(!scenario.classic)return flatRoute(from,to,blocked);
 if(same(from,to))return [];
 if(!clear(from)||!clear(to))return null;
 const q=[{p:from,cost:0,path:[]}], best=new Map([[id(from),0]]);
 while(q.length){
  q.sort((a,b)=>b.cost-a.cost);const c=q.pop();
  if(c.cost!==best.get(id(c.p)))continue;
  if(same(c.p,to))return c.path;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy)continue;
   const p={x:c.p.x+dx,y:c.p.y+dy};
   if(!clear(p)||blocked(p)||dx&&dy&&(!clear({x:p.x,y:c.p.y})||!clear({x:c.p.x,y:p.y})))continue;
   const cost=c.cost+stepCost(c.p,p);
   if(cost>=(best.get(id(p))??Infinity))continue;
   best.set(id(p),cost);q.push({p,cost,path:[...c.path,p]});
  }
 }
 return null;
}
export function routeHero(s,to,isKnown=()=>true){
 const hostile=scenario.peaceful||scenario.chapter===1?[]:LANDMARKS.filter(m=>['camp','keep'].includes(m.id)&&!s.owned[m.id]);
 if(heroCanSeeRival(s))hostile.push(s.rival);
 if(!scenario.peaceful&&scenario.chapter!==1)hostile.push(...LANDMARKS.filter(m=>isKnown(m)&&roadBlocks(s,m)));
 const blocked=p=>!isKnown(p)||!same(p,to)&&hostile.some(o=>same(p,o));
 // Travel to the selected destination without opening an unrelated chest
 // along the way when there is an explored detour of comparable length.
 const chest=s.town&&s.scenarioId!==FIRST_STEPS_ID&&!s.caches.chest
  ?LANDMARKS.find(m=>m.id==='chest'&&!same(m,to)&&isKnown(m)):null;
 if(chest){
  const direct=route(s.hero,to,blocked);
  if(!direct?.some(p=>same(p,chest)))return direct;
  const detour=route(s.hero,to,p=>blocked(p)||same(p,chest));
  if(detour&&routeCost(s.hero,detour)<=routeCost(s.hero,direct)+200)return detour;
  return direct;
 }
 return route(s.hero,to,blocked);
}
// Pick a frontier using only what the player has charted. The hero never walks into a
// hidden tile or takes a battle just because the player clicked through the fog.
export function knownFrontier(s,target,isKnown){
 const dangerous=new Set(LANDMARKS.filter(m=>m.neutral?roadBlocks(s,m):
  !scenario.peaceful&&scenario.chapter!==1&&['camp','keep'].includes(m.id)&&!s.owned[m.id]).map(id));
 if(heroCanSeeRival(s))dangerous.add(id(s.rival));
 const queue=[s.hero],seen=new Set([id(s.hero)]),edges=[];
 for(let i=0;i<queue.length;i++){
  const p=queue[i];
  const neighbors=around(p,W,H);
  if(!same(p,s.hero)&&neighbors.some(q=>!isKnown(q)))edges.push(p);
  for(const q of neighbors){
   const key=id(q);
   if(seen.has(key)||dangerous.has(key)||!isKnown(q)||!clear(q))continue;
   seen.add(key);queue.push(q);
  }
 }
 // Keep advancing in the chosen direction; don't send a failed route backwards.
 return edges.filter(p=>md(p,target)<md(s.hero,target))
  .sort((a,b)=>md(a,target)-md(b,target)||md(a,s.hero)-md(b,s.hero))[0]??null;
}
// Offer a reachable crossing or only the surveyed approach, never a route into fog.
export function crossingRoute(s,isKnown=()=>true){
 const choices=[];
 for(const row of scenario.bridges){
  const bridge={x:riverColumn(row),y:row}, east=s.hero.x>riverColumn(s.hero.y);
  const landing={x:bridge.x+(east?-1:1),y:row};
  const other=routeHero(s,landing,isKnown);
  if(other?.some(p=>same(p,bridge))){choices.push({p:landing,path:other,across:true});continue;}
  for(const p of [bridge,{x:bridge.x+(east?1:-1),y:row}]){
   const path=routeHero(s,p,isKnown);
   if(path?.length){choices.push({p,path,across:false});break;}
  }
 }
 if(choices.length)return choices.sort((a,b)=>Number(b.across)-Number(a.across)||routeCost(s.hero,a.path)-routeCost(s.hero,b.path))[0];
 const east=s.hero.x>riverColumn(s.hero.y);
 for(const row of [...scenario.bridges].sort((a,b)=>Math.abs(a-s.hero.y)-Math.abs(b-s.hero.y))){
  const landing={x:riverColumn(row)+(east?1:-1),y:row};
  const path=routeHero(s,landing), seen=[];
  for(const p of path??[]){if(!isKnown(p))break;seen.push(p);}
  if(seen.length)return {p:seen.at(-1),path:seen,across:false,frontier:true};
 }
 return null;
}
export const dayBudget=(s)=>scenario.classic?1500+100*heroRank(s??{},'logistics')+(s?.springDay===s?.day?s?.springBonus??0:0):10;
export function walkBudget(from,path,budget){
 let n=0,spent=0;
 for(const p of path){
  let cost=stepCost(from,p);
  if(scenario.classic&&cost>budget-spent&&budget-spent>=(roadAt(from)?75:flatCost(from)))cost=budget-spent;
  if(cost>budget-spent)break;
  spent+=cost;n++;from=p;
 }
 return {n,spent};
}
export function routeCost(from,path){let cost=0;for(const p of path){cost+=stepCost(from,p);from=p}return cost;}

export function fresh(level=2,scenarioId='amber',classicCatalog=false){selectScenario(scenarioId,classicCatalog);const s={schema:1,...(scenario.catalog||scenario.campaignSize?{catalogClassic:scenario.catalogSize??scenario.campaignSize??true}:{}),...(scenario.challenge?{rival:{x:LANDMARKS[6].x,y:LANDMARKS[6].y,alive:true,level:0,delay:0},firstDay:true}:{}),scenarioId,level:scenario.level??level,day:1,gold:scenario.chapter===1?250:340,wood:2,move:10,hero:{x:LANDMARKS[0].x,y:LANDMARKS[0].y},army:{ward:8,bow:4,rider:0},garrison:{ward:2,bow:0,rider:0},caches:{},owned:{},stable:false,attack:0,shrine:false,rations:{ward:7,bow:5,rider:3},end:null,log:'Герой у ворот. Набери отряд или отправься за сундуком.'};
 if(scenarioId===FIRST_STEPS_ID){s.guide={};s.log='Учебная партия: здесь нет соперника и ограничений по времени.';}
 if(scenario.catalog&&s.rival)s.rival.development=newRival(scenario.challenge?.regionIndex,scenario.challenge?.id==='grand-march'?scenario.faction:undefined);
 if(scenario.classic)Object.assign(s,{...(scenario.faction?{faction:scenario.faction}:{}),town:startTown(),gold:scenario.supply?.gold??5000,wood:scenario.supply?.wood??10,ore:scenario.supply?.ore??10,crystal:5,move:dayBudget(),army:{...emptyRanks(),ward:scenario.supply?.ward??30},garrison:{...emptyRanks(),ward:10},rations:{...emptyRanks(),ward:rosterFor(scenario.faction).ward.growth},log:'Герой у ворот. Открой замок и выбери первую постройку или наметь путь по тракту.'});if(scenario.peaceful||scenario.challenge?.patrol)delete s.rival;
 if(scenario.challenge?.id==='grand-march'){const p=KINGDOM_DIFFICULTY[s.level]??KINGDOM_DIFFICULTY[2];s.gold+=p.fortune;s.army.ward+=p.ward;}
 if(scenario.livingRoad)s.log='Дорожный обоз под знаком охры ждёт неподалёку. На пятый день он уйдёт.';
 if(scenario.march){
  const n=scenario.march, supply=scenario.supply??{};s.log=scenario.intro;s.campaignLevel=level;
  const act=Math.floor((n-1)/5),base=Math.min(4,Math.max(0,level));
  const curve={march:[-1,0,0,1],winter:[0,0,1,1],tide:[0,1,1,2],crown:[0,1,2,2]}[scenario.collection];
  s.level=Math.min(4,Math.max(0,base+(curve?.[act]??0)));
  if(scenario.peaceful)s.level=Math.min(s.level,(scenario.collection==='march'&&n<=6)?1:base);
  s.campaignProgression=2;
  if(scenario.challenge.id==='hold'){
   // Start the raiding party on the road so defending is a real task.
   const home=LANDMARKS[0],path=route(LANDMARKS[6],home);
   if(path?.length){const edge=path[Math.max(0,path.length-4)];Object.assign(s.rival,{x:edge.x,y:edge.y});}
  }
  if(supply.garrison!=null)s.garrison.ward=supply.garrison;
  for(const work of supply.built??[]){
   s.town.built[work]=true;
   const key={range:'bow',forge:'pike',armory:'sword',arena:'rider',cathedral:'paladin'}[work];
   if(key)s.rations[key]=rosterFor(s.faction)[key].growth;
  }
  if(supply.bow)s.army.bow=supply.bow;
 }
 return s;
}
export function hireQuote(s,k){
 const home=same(s.hero,LANDMARKS[0]), target=s.town&&!home?'garrison':'army';
 const resolved=s.town?rankedRecruit(s,k):k;
 const troops=s[target]??{}, known=s.town?!!localUnitSpec(s.faction,resolved):['ward','bow','rider'].includes(k);
 if(!known)return {target,stock:0,price:0,max:0,reason:'Этот отряд здесь не нанимается.'};
 const price=unitSpec(resolved,!!s.town,s.faction).price, stock=Math.max(0,s.rations[baseUnit(k)]??0), gold=Math.max(0,s.gold??0);
 const affordable=Math.floor(gold/price), hasRoom=!s.town||troops[resolved]>0||Object.values(troops).filter(Boolean).length<5;
 const available=s.town?openDwelling(s,k):k!=='rider'||s.stable;
 let reason='';
 if(s.end)reason='Партия завершена.';
 else if(!s.town&&!home)reason='Верни героя в замок для найма.';
 else if(!available)reason='Сначала построй здание для найма.';
 else if(!stock)reason=s.town?'Бойцов не осталось. Пополнение: день '+(s.day+7-(s.day-1)%7)+'.':'Бойцов не осталось. Дождись новой недели.';
 else if(!hasRoom)reason='Все 5 ячеек заняты. Нужна свободная ячейка или отряд этого типа.';
 else if(!affordable)reason='Не хватает '+(price-gold)+' золотых на одного бойца.';
 return {target,stock,price,affordable,built:available,max:reason?0:Math.min(stock,affordable),reason,unit:resolved};
}
export function canHire(s,k){return hireQuote(s,k).max>0}
export function hireMany(s,k,n){
 const q=hireQuote(s,k);
 if(!Number.isSafeInteger(n)||n<1||n>q.max)return false;
 const troops=s[q.target];
 troops[q.unit]=(troops[q.unit]??0)+n;s.rations[baseUnit(k)]-=n;s.gold-=q.price*n;
 return true;
}
export function hire(s,k){return hireMany(s,k,1)}
export function transferQuote(s,k,from){
 const target=from==='army'?'garrison':'army', here=from==='army'||from==='garrison';
 const count=here?s[from]?.[k]??0:0;
 if(s.end||!count||!(s.town?localUnitSpec(s.faction,k):Object.hasOwn(s.army,k)))return {target,max:0,reason:'Этот отряд недоступен.'};
 if(!same(s.hero,LANDMARKS[0]))return {target,max:0,reason:'Верни героя в замок для перевода бойцов.'};
 if(s.town&&!s[target][k]&&Object.values(s[target]).filter(Boolean).length>=5)return {target,max:0,reason:'Все 5 ячеек назначения заняты.'};
 const max=from==='army'?Math.min(count,Math.max(0,Object.values(s.army).reduce((a,b)=>a+b,0)-1)):count;
 return {target,max,reason:max?'':'В армии должен остаться хотя бы один боец.'};
}
export function transfer(s,k,from,n){
 const q=transferQuote(s,k,from);
 if(!Number.isSafeInteger(n)||n<1||n>q.max)return false;
 s[from][k]-=n;s[q.target][k]=(s[q.target][k]??0)+n;
 return true;
}
export function moveTroopStack(s,from,k,to,targetKey=null){
 const validRow=row=>row==='army'||row==='garrison';
 if(!validRow(from)||!validRow(to)||from===to||s.end)return {ok:false,reason:'Выбери клетку в другом ряду.'};
 if(!same(s.hero,LANDMARKS[0]))return {ok:false,reason:'Герой должен быть в замке.'};
 const source=s[from],target=s[to],amount=source?.[k];
 if(!source||!target||!Object.hasOwn(source,k)||!amount)return {ok:false,reason:'В этой клетке уже нет отряда.'};
 const swap=targetKey!==null&&targetKey!==k;
 if(swap){
  if(!Object.hasOwn(target,targetKey)||!target[targetKey]||!(s.town?localUnitSpec(s.faction,targetKey):Object.hasOwn(source,targetKey)))return {ok:false,reason:'Выбери существующий отряд или пустую клетку.'};
  const back=target[targetKey];
  source[k]=0;target[targetKey]=0;
  source[targetKey]=(source[targetKey]??0)+back;target[k]=(target[k]??0)+amount;
  return {ok:true,amount,swap:true};
 }
 const q=transferQuote(s,k,from);
 if(q.max<amount)return {ok:false,reason:q.reason||'В армии героя должен остаться хотя бы один боец.'};
 transfer(s,k,from,amount);
 return {ok:true,amount,swap:false};
}
export function buildStable(s){if(s.town||!same(s.hero,LANDMARKS[0])||s.stable||s.gold<90||s.wood<4)return false;s.stable=true;s.gold-=90;s.wood-=4;return true}
const spellSiege=()=>['spell','wardspell'].includes(scenario.challenge?.id);
const needsSupplyPost=s=>!!(s.campaignProgression>=2&&scenario.challenge?.requiresCamp);
export function canAssault(s){return (!needsSupplyPost(s)||!!s.owned.camp)&&(!spellSiege()||s.shrine)}
export function assaultReason(s){
 if(needsSupplyPost(s)&&!s.owned.camp)return 'Сначала займи заставу: без неё не удержать путь снабжения.';
 return 'Герой не знает «Блик». Сначала посетить монолит.';
}
export function evaluateQuest(s){
 const c=scenario.challenge;if(!c||s.end)return s.end;
 let win=false;
 switch(c.id){
  case 'onboarding':win=firstStepsStage(s)===4;break;
  case 'collect':win=!!s.caches[c.cache];break;
  case 'construct':win=!!s.town?.built[c.work];break;
  case 'recruit':win=unitGroupCount(s.army,c.unit)>=c.amount;break;
  case 'visit':win=!!s.owned[c.site];break;
  case 'skirmish':win=!!s.owned.camp;break;
  case 'warfund':win=!!s.owned.camp&&s.gold>=c.amount&&same(s.hero,LANDMARKS[0]);break;
  case 'escort':win=!!(s.owned.camp&&s.caches.port&&same(s.hero,LANDMARKS[0]));break;
  case 'threefold':win=!!(s.owned.wood&&s.owned.camp&&s.owned.keep);break;
  case 'grand-march':win=!!s.owned.camp&&!!s.owned.keep&&s.rival?.alive===false;break;
  case 'duelkeep':win=s.rival?.alive===false&&!!s.owned.keep;break;
  case 'muster':win=!!(s.owned.wood&&s.town?.built.range&&same(s.hero,LANDMARKS[0]));break;
  case 'siege':win=!!s.owned.keep;break;
  case 'race':win=s.day<=c.limit&&!!s.owned.keep&&(!needsSupplyPost(s)||!!s.owned.camp);break;
  case 'patrol':win=!!(s.owned.tower&&s.shrine&&s.caches.port);break;
  case 'relief':win=!!(s.owned.camp&&same(s.hero,LANDMARKS[0]));break;
  case 'tribute':win=s.gold>=c.amount&&same(s.hero,LANDMARKS[0]);break;
  case 'frontier':win=!!(s.owned.wood&&s.owned.camp);break;
  case 'hold':win=s.day>=c.limit&&(!s.campaignProgression||!!s.raidRepelled||s.rival?.alive===false);break;
  case 'riders':win=(s.town?s.town.built.arena:s.stable)&&unitGroupCount(s.army,'rider')>=c.riders&&same(s.hero,LANDMARKS[3]);break;
  case 'hunt':win=s.rival?.alive===false;break;
  case 'spell':win=!!s.crownSpell&&(!needsSupplyPost(s)||!!s.owned.camp);break;
  case 'supply':win=s.owned.wood&&s.caches.port&&s.wood>=c.amount&&same(s.hero,LANDMARKS[0]);break;
  case 'charter':win=s.owned.tower&&s.shrine&&same(s.hero,LANDMARKS[0]);break;
  case 'arsenal':win=s.town?.built.forge&&unitGroupCount(s.army,'bow')>=3&&unitGroupCount(s.army,'pike')>=3;break;
  case 'convoy':win=s.day<=c.limit&&s.owned.camp&&s.caches.port&&same(s.hero,LANDMARKS[0]);break;
  case 'wardspell':win=s.owned.tower&&s.owned.keep&&s.crownSpell;break;
  case 'armistice':win=s.rival?.alive===false&&s.owned.camp&&same(s.hero,LANDMARKS[0]);break;
  case 'oaths':win=s.rival?.alive===false&&s.owned.wood&&s.owned.camp&&s.owned.keep;break;
 }
 if(win){s.end='won';s.log='Задача выполнена: '+c.label+'.'}
 else if((c.id==='race'||c.id==='convoy')&&s.day>c.limit){s.end='lost';s.log=c.id==='convoy'?'Срок вышел. Обоз не вернулся.':'Срок вышел. Крепость осталась у противника.'}
 return s.end;
}
// A silhouette is visible near a hero, owned castle or captured observation tower.
export const inSight=(from,target,radius=4)=>!!from&&!!target&&Math.max(Math.abs(from.x-target.x),Math.abs(from.y-target.y))<=radius;
// Adventure-map exploration is permanent: what moves along charted roads
// stays visible. The rival's own live vision is calculated separately.
function localRivalSight(s,e){
 return (inSight(s.hero,e)||!!s.heroReserve&&inSight(s.heroReserve.hero,e)||inSight(LANDMARKS[0],e,3)||!!s.owned.tower&&inSight(LANDMARKS[3],e));
}
export function heroCanSeeRival(s,e=s.rival){
 if(!e?.alive||scenario.chapter===1)return false;
 if(typeof s.scouted==='string'&&s.scouted.length===W*H)
  return e.x>=0&&e.y>=0&&e.x<W&&e.y<H&&s.scouted[e.y*W+e.x]==='1';
 return localRivalSight(s,e); // Legacy states without a chart.
}
// Last-known position is player knowledge, never an alias of the rival's live state.
export function recordRivalSight(s,observed=s.rival){
 if(!s.rival?.alive){delete s.rivalSight;return null;}
 if(heroCanSeeRival(s,observed)){
  s.rivalSight={x:observed.x,y:observed.y,day:s.day};
 }else if(observed===s.rival&&s.rivalSight&&localRivalSight(s,s.rivalSight)){
  delete s.rivalSight; // The player can see the old tile and confirm it is empty.
 }
 return s.rivalSight??null;
}
export const landmarkStays=m=>!!(m?.shelter||m?.resource==='crystal');
function rivalTarget(s){
 const e=s.rival;
 if(!e?.alive)return null;
 const seen=hero=>inSight(e,hero)||!s.owned.keep&&inSight(LANDMARKS[6],hero,3);
 if(seen(s.hero))return s;
 return s.heroReserve&&seen(s.heroReserve.hero)?s.heroReserve:null;
}
export function rivalCanSeeHero(s){return !!rivalTarget(s)}
function enemyContact(s,e){
 if(same(e,s.hero))return true;
 if(s.heroReserve&&same(e,s.heroReserve.hero))return switchPartyHero(s);
 return false;
}
export const scoutingUntilDay=(level,size)=> ([20,17,14,9,5][level]??14)+({large:4,huge:8,epic:11,world:15}[size]??0);
const eastBank=p=>p.x>riverColumn(p.y);
export const strategicOwner=(s,m)=>s.siteOwners?.[m.id]??null;
export const sharedGoldIncome=(s,side)=>LANDMARKS.reduce((n,m)=>n+(m.strategic==='mine'&&strategicOwner(s,m)===side?m.value:0),0);
export function visitSharedSite(s,m,side='player'){
 const actor=side==='rival'?s.rival:s;
 if(!actor)return null;
 if(m.strategic==='mine'){
  if(strategicOwner(s,m)===side)return side==='player'?'Прииск уже твой: +'+m.value+' золотых каждый день.':null;
  (s.siteOwners??={})[m.id]=side;
  return side==='player'?'Прииск твой: +'+m.value+' золотых с завтрашнего дня.':'Соперник занял золотой прииск.';
 }
 if(m.strategic==='spring'){
  if(actor.springDay===s.day+1)return side==='player'?'Бонус родника уже получен.':'';
  actor.springDay=s.day+1;actor.springBonus=m.value;
  return side==='player'?'Завтра запас движения увеличится на '+m.value+'.':'Соперник отдохнул у родника.';
 }
 if(side==='rival'&&m.sharedCamp&&!s.caches[m.id]&&actor.development){
  s.caches[m.id]=true;actor.development.gold+=m.value;
  return 'Соперник забрал дорожные припасы.';
 }
 return null;
}
function developingRivalTurn(s,e,c,onStep){
 const dev=e.development, level=s.level, p=RIVAL_POLICY[level]??RIVAL_POLICY[2];
 const fort=LANDMARKS[6],camp=LANDMARKS[4],mill=LANDMARKS[1],home=LANDMARKS[0],shrine=LANDMARKS[5];
 if(dev.lastDay>=s.day)return null;
 if(c.id==='grand-march'&&s.day<(KINGDOM_DIFFICULTY[level]?.grace??4)&&!s.owned.camp){developRival(dev,level,s.day,true,sharedGoldIncome(s,'rival'));return null;}
 developRival(dev,level,s.day,same(e,fort)&&!s.owned.keep,sharedGoldIncome(s,'rival'));
 const notice=(x,y)=>Math.max(Math.abs(e.x-x),Math.abs(e.y-y))<=4;
 for(const item of LANDMARKS)if(item.resource==='gold'&&notice(item.x,item.y))dev.seen[item.id]=true;
 const detected=rivalTarget(s),visible=!!detected;
 if(visible)e.lastSeen={x:detected.hero.x,y:detected.hero.y,day:s.day};
 else if(e.lastSeen&&(s.day-e.lastSeen.day>2||same(e,e.lastSeen)))delete e.lastSeen;
 const known=visible?detected.hero:e.lastSeen;
 const strength=rivalStrength(dev.army);
 const playerForce=visible?Object.entries(detected.army).reduce((n,[k,v])=>n+v*(({ward:1,bow:1.55,pike:1.22,sword:1.8,rider:2.05,paladin:2.7})[k]??1),0):null;
 const needsCover=visible&&p.retreat&&playerForce>strength*p.retreat;
 if(e.delay){e.delay--;return null}
 // Occupation is a strategic objective, not information about the hero's hidden position.
 const targets=c.id==='hunt'?[camp,shrine,LANDMARKS[3],fort]:c.id==='frontier'?[camp,mill,fort]:[camp,shrine,fort];
 const preferred=targets.filter(g=>!same(e,g)).sort((a,b)=>{
  const score=g=>(s.day-(dev.visits[g.id]??-3))*(level>=2?2:1)-md(e,g)*(level>=3?.65:.22);
  return score(b)-score(a);
 });
 const stock=dev.stock.raider+(dev.built.range?dev.stock.slinger:0)+(dev.built.yard?dev.stock.guard:0);
 let goal=preferred[0]??fort;
 const grand=c.id==='grand-march';
 let action=null;
 if(grand){
  // Known fort, public landmarks and only troops inside this rival's field of view.
  const weigh=army=>Object.entries(army).reduce((n,[key,count])=>{
   const unit=unitSpec(key,true,s.faction);
   return n+count*(unit?(.51*unit.hp+.8*unit.damage+.9*unit.range)/8:1);
  },0);
  const sighted=[s,s.heroReserve].filter(p=>p&&(notice(p.hero.x,p.hero.y)||!s.owned.keep&&inSight(fort,p.hero,3)))
   .map(q=>({...q.hero,id:q===s?'active':'reserve',power:weigh(q.army)}));
  const power=rivalStrength(dev.army);
  const visits=dev.visits;
  const knownMark=(mark,kind)=>({...mark,kind,owner:notice(mark.x,mark.y)?(s.owned[mark.id]?'player':dev.captured?.[mark.id]?'rival':'neutral'):'unknown',lastVisit:visits[mark.id]});
  const homeSight=notice(home.x,home.y);
  const raidDay=[Infinity,24,16,11,8][level];
  const approach=s.day<raidDay?undefined:[[3,0],[-3,0],[0,3],[0,-3]].map(([dx,dy])=>({x:home.x+dx,y:home.y+dy}))
   .filter(q=>terrain(q.x,q.y)!=='mountain'&&q.x>=0&&q.y>=0&&q.x<W&&q.y<H&&route(e,q))
   .sort((a,b)=>md(a,e)-md(b,e))[0];
  const locations=[
   {...fort,kind:'fort',owner:s.owned.keep?(notice(fort.x,fort.y)?'player':'unknown'):'rival'},
   knownMark(camp,'outpost'),knownMark(mill,'outpost'),knownMark(shrine,'site'),
   ...(s.day>=raidDay?[{...home,kind:'castle',owner:'player',visible:homeSight,guardPower:homeSight?weigh(s.garrison):undefined,stagingPoint:approach}]:[]),
   ...LANDMARKS.filter(q=>q.resource==='gold'&&notice(q.x,q.y)&&!s.caches[q.id]).map(q=>({...q,kind:'supply',owner:'neutral',visible:true})),
  ];
  const decision=chooseRivalGoal({day:s.day,level,rival:{...e,power},targets:locations,
   visibleEnemies:sighted,lastSeen:e.lastSeen,readyStock:stock,lastResupply:dev.lastResupply,previousIntent:dev.intent});
  const pursuitBudget=([190,270,390,510,670][level]??390)+(e.springDay===s.day?e.springBonus??0:0);
  const shields=LANDMARKS.filter(m=>m.neutral&&roadBlocks(s,m,'rival'));
  // On its own turn the rival takes a favorable reachable fight before shopping
  // for an objective. Do not use a hidden hero or override the opening grace period.
  const intercept=level<2?null:[s,s.heroReserve].filter(member=>member&&!same(member.hero,home)&&notice(member.hero.x,member.hero.y))
   .flatMap(member=>{
    const point={...member.hero,id:member===s?'active':'reserve'};
    if(sighted.some(t=>t.id!==point.id&&inSight(t,point,1)&&t.power>power*1.5))return [];
    const ratio=battleOutlook(battle({...s,...member,faction:s.faction,rival:e},'rival'),battleSpec,count).ratio;
    if(ratio>.8)return [];
    const path=route(e,point,q=>shields.some(m=>same(m,q)));
    return path?.length&&walkBudget(e,path,pursuitBudget).n===path.length?[{point,cost:routeCost(e,path),ratio}]:[];
   }).sort((a,b)=>a.cost-b.cost||a.ratio-b.ratio)[0]?.point;
  goal=intercept??decision.point;action=intercept?'chase':decision.action;dev.intent=decision.nextIntent;
 }else if(c.id==='hold'){goal=home}
 else if(needsCover&&!s.owned.keep){
  // Don't cower indefinitely inside the castle: a hunter at the gates can still fight.
  goal=fort;
  if(same(e,fort)&&md(e,detected.hero)<=2)goal=detected.hero;
 }else if(visible&&(level>=2||md(e,detected.hero)<=4))goal=detected.hero;
 else if(known&&level>=2)goal=known;
 else if(!s.owned.keep&&same(e,fort)&&s.day<(c.id==='grand-march'?(KINGDOM_DIFFICULTY[level]?.grace??4):p.readyDay))goal=fort;
 else if(!s.owned.keep&&!same(e,fort)&&level>=2&&stock>=4&&s.day-dev.lastResupply>=p.restock+2&&md(e,fort)<=(level===2?7:12)){
  goal=fort;
 }else if(level===4){
  const crate=LANDMARKS.filter(q=>q.resource==='gold'&&dev.seen[q.id]&&!s.caches[q.id]&&md(e,q)<=5)
   .sort((a,b)=>b.value/(1+md(e,b))-a.value/(1+md(e,a)))[0];
  if(crate)goal=crate;
 }
 const millGuard=grand?roadMarker(MILL_GUARD):null, grain=grand?roadMarker(GRAIN):null;
 const ePower=grand?partyPower(dev.army,undefined):0;
 const millPower=millGuard?neutralPower(millGuard):0;
 const localGoal=!visible&&grand?rivalRoadGoal(s,millGuard,grain,ePower,millPower):null;
 if(localGoal){goal=localGoal;action='road-diplomacy';}
 const guards=LANDMARKS.filter(m=>m.neutral&&roadBlocks(s,m,'rival'));
 const crossesGate=p=>guards.some(m=>same(p,m)&&!(action==='road-diplomacy'&&m===millGuard&&same(p,goal)));
 // An early expedition east can choose to meet the rival; it does not
 // bring a fully developed army to the player's starting shore on day three.
 const opening=s.catalogClassic&&eastBank(e)&&s.day<scoutingUntilDay(level,scenario.catalogSize);
 const blockedOpening=p=>opening&&!eastBank(p);
 const budget=([190,270,390,510,670][level]??390)+(e.springDay===s.day?e.springBonus??0:0);
 if(!visible&&s.day>=p.readyDay&&(!action||['patrol','gather','scout','hold'].includes(action))){
  const priorities=LANDMARKS.filter(m=>!blockedOpening(m)&&notice(m.x,m.y)&&!same(e,m)).flatMap(m=>{
   const score=m.strategic==='mine'&&strategicOwner(s,m)!=='rival'?46:m.sharedCamp&&!s.caches[m.id]?31:
    m.strategic==='spring'&&s.day-(dev.lastSpringVisit??-5)>=6?24:0;
   if(!score)return [];
   const path=route(e,m,q=>blockedOpening(q)||crossesGate(q));
   return path?.length&&walkBudget(e,path,budget).n===path.length?[{m,score:score-routeCost(e,path)/110}]:[];
  }).sort((x,y)=>y.score-x.score);
  if(priorities[0]){goal=priorities[0].m;action='use-shared-site';}
 }
 let path=route(e,goal,p=>blockedOpening(p)||crossesGate(p));
 if(!path&&grand){path=route(e,goal,p=>blockedOpening(p)||guards.some(m=>same(p,m)&&ePower<neutralPower(m)*1.7));}
 if(opening&&!path){
  const patrol=[fort,shrine,camp].filter(q=>!same(q,e)).sort((a,b)=>(dev.visits[a.id]??0)-(dev.visits[b.id]??0));
  for(const q of patrol){path=route(e,q,p=>blockedOpening(p)||crossesGate(p));if(path?.length){goal=q;action='patrol';break}}
 }
 if(!path)return null;
 if(grand&&action==='road-diplomacy'&&same(e,goal)){
  const msg=rivalRoadArrival(s,e,millGuard,grain);if(msg&&heroCanSeeRival(s))s.roadNotice=msg;return null;
 }
 const n=walkBudget(e,path,budget).n;
 for(const q of path.slice(0,n)){
  const guard=guards.find(m=>same(q,m));
  if(guard&&!(action==='road-diplomacy'&&guard===millGuard&&same(q,goal))){
   if(ePower<neutralPower(guard)*1.7)break;
   const slot=['raider','slinger','guard'].find(k=>(dev.army[k]??0)>1);
   if(slot)dev.army[slot]-=Math.min(dev.army[slot]-1,Math.max(1,Math.round(neutralPower(guard)/15)));
   const wasAlly=roadRelation(s,guard).ally==='player';
   settleRoadParty(s,guard);
   if(wasAlly)s.roadNotice='Соперник пробился через союзный дозор, но потерял часть войска.';
  }
  e.x=q.x;e.y=q.y;onStep?.({...q,alive:true});
  if(grand&&action==='road-diplomacy'&&same(q,goal)){
   const msg=rivalRoadArrival(s,q,millGuard,grain);if(msg&&heroCanSeeRival(s))s.roadNotice=msg;
  }
  for(const mark of LANDMARKS){
   if(mark.resource==='gold'&&notice(mark.x,mark.y))dev.seen[mark.id]=true;
   if(same(e,mark)){
    dev.visits[mark.id]=s.day;
    if(level===4&&mark.resource==='gold'&&!s.caches[mark.id]){s.caches[mark.id]=true;dev.gold+=mark.value}
   }
  }
  if(enemyContact(s,e))return 'rival';
 }
 if(action==='use-shared-site'&&same(e,goal)){
  const msg=visitSharedSite(s,goal,'rival');
  if(goal.strategic==='spring')dev.lastSpringVisit=s.day;
  if(msg&&heroCanSeeRival(s))s.roadNotice=msg;
 }
 if(same(e,home)&&c.id==='hold'){
  if(Object.values(s.garrison).reduce((a,b)=>a+b,0)<8){s.end='lost';s.log='Враг взял замок: гарнизон оказался слишком мал.'}
  else{ s.raidRepelled=true;e.x=fort.x;e.y=fort.y;e.delay=2;s.log='Гарнизон отбил вылазку. Соперник отступил на два дня.'; }
 }
 if(grand&&action==='raid'&&same(e,home)){
  if(Object.values(s.garrison).reduce((a,b)=>a+b,0)<Math.max(8,Math.floor(rivalStrength(dev.army)*.45))){
   s.end='lost';s.log='Вражеский герой взял замок: гарнизон не удержал оборону.';
  }else{
   e.x=fort.x;e.y=fort.y;e.delay=2;s.log='Гарнизон отбил штурм. Соперник отступил.';
  }
 }
 if(grand&&action==='gather'&&same(e,goal))for(const mark of LANDMARKS)
  if(mark.resource==='gold'&&same(e,mark)&&!s.caches[mark.id]){s.caches[mark.id]=true;dev.gold+=mark.value;}
 if(c.id==='frontier'||grand&&action==='capture')for(const mark of [camp,mill])if(same(e,mark)&&s.owned[mark.id]){
  delete s.owned[mark.id];(dev.captured??={})[mark.id]=true;s.log='Вражеский герой отбил: '+mark.name+'.';
 }
 return null;
}
export function worldTurn(s,onStep){
 const e=s.rival,c=scenario.challenge;
 if(scenario.catalog&&e?.alive&&e.development&&c&&!s.end)return developingRivalTurn(s,e,c,onStep);
 if(!e?.alive||!c||s.end||scenario.classic&&s.day<3||c.story===1||c.story===2&&s.day<4)return null;
 if(s.day%7===1)e.level=Math.min(4,e.level+1);
 if(e.delay){e.delay--;return null}
 const strong=s.level>=3,easy=s.level<2,enemyStrength=(14+e.level*3);
 const rivalFort=LANDMARKS[6],camp=LANDMARKS[4],mill=LANDMARKS[1],home=LANDMARKS[0],shrine=LANDMARKS[5];
 const detected=rivalTarget(s),visible=!!detected;
 if(visible)e.lastSeen={x:detected.hero.x,y:detected.hero.y,day:s.day};
 else if(e.lastSeen&&(s.day-e.lastSeen.day>2||same(e,e.lastSeen)))delete e.lastSeen;
 const known=(visible?detected.hero:e.lastSeen),playerStrength=visible?detected.army.ward+1.2*detected.army.bow+1.65*detected.army.rider:0;
 const frontier=s.owned.camp?camp:s.owned.wood?mill:camp;
 const roaming=['hunt','duelkeep','armistice','oaths'].includes(c.id);
 const patrol=[camp,shrine,LANDMARKS[3],rivalFort];
 let goal=c.id==='hold'?home:c.id==='oaths'&&s.campaignProgression===2&&s.owned[frontier.id]&&!visible&&!known?frontier:roaming?(known??patrol[Math.floor((s.day-3)/3+4)%patrol.length]):frontier;
 if(visible&&c.id!=='hold')goal=strong&&playerStrength>enemyStrength*1.55?rivalFort:detected.hero;
 if(c.id==='siege'&&strong&&known&&md(rivalFort,known)<6)goal=rivalFort;
 if(scenario.march&&c.id==='spell'){
  goal=visible&&md(e,detected.hero)<=5&&playerStrength<enemyStrength*2.5?detected.hero:md(e,shrine)>2?shrine:rivalFort;
 }
 if(scenario.march&&c.id==='hunt'&&strong&&visible&&playerStrength>enemyStrength*2.4&&md(e,detected.hero)<=4){
  const refuge=[rivalFort,camp,shrine].filter(p=>!same(p,e)).sort((a,b)=>md(b,detected.hero)-md(a,detected.hero))[0];
  if(refuge)goal=refuge;
 }
 const path=route(e,goal);
 if(!path)return null;
 const travel=scenario.classic?walkBudget(e,path,scenario.catalog?[190,270,390,510,670][s.level]:easy?200:strong?475:300).n:easy?2:strong?5:3;
 for(const p of path.slice(0,travel)){e.x=p.x;e.y=p.y;onStep?.({...p,alive:true});if(same(e,s.hero)||s.heroReserve&&same(e,s.heroReserve.hero))break}
 if(same(e,home)&&c.id==='hold'&&s.campaignProgression&&Object.values(s.garrison).reduce((a,b)=>a+b,0)>=8){
  s.raidRepelled=true;e.x=rivalFort.x;e.y=rivalFort.y;e.delay=2;s.log='Гарнизон отбил налёт. Соперник отступил.';return null;
 }
 if(enemyContact(s,e))return 'rival';
 if(same(e,home)&&c.id==='hold'){
  if(!Object.values(s.garrison).some(Boolean)){s.end='lost';s.log='Пока герой был в пути, враг захватил пустой замок.'}
  else if(Object.values(s.garrison).reduce((a,b)=>a+b,0)<8){s.end='lost';s.log='Враг взял замок: гарнизон оказался слишком мал.'}
  else {s.raidRepelled=true;e.x=rivalFort.x;e.y=rivalFort.y;e.delay=2;s.log='Гарнизон отбил вылазку. Соперник отступил на два дня.'}
 }
 if((c.id==='frontier'||c.id==='oaths'&&s.campaignProgression===2)&&same(e,frontier)&&s.owned[frontier.id]){delete s.owned[frontier.id];s.log='Вражеский герой отбил: '+frontier.name+'.'}
 return null;
}
export function nextDay(s){if(s.end)return false;s.day++;if(s.town){magicDawn(s,s.faction,LANDMARKS[0],s.town.guild);if(s.heroReserve)magicDawn(s.heroReserve,s.faction,LANDMARKS[0],s.town.guild);}s.roadNotice=null;if(expireRoadPromises(s,roadMarker(MILL_GUARD)))s.roadNotice='Срок поручения истёк. Крестьяне ещё пропустят тебя, но больше не доверят груз.';s.move=dayBudget(s);readyReserve(s);if(s.town){s.gold+=(scenario.catalog&&scenario.challenge.id==='tribute'?650:1000)+(s.owned.camp?35:0)+sharedGoldIncome(s,'player');if(s.owned.wood)s.wood+=2;if(s.day%7===1)weeklyRecruitment(s);return true;}s.gold+=(scenario.challenge?.id==='tribute'?55:100)+(s.owned.camp?35:0);if(s.owned.wood)s.wood+=2;if(s.day%7===1)s.rations={ward:7,bow:5,rider:3};return true}
export const sealedTreasure=(s,m)=>Boolean(s.town&&s.scenarioId!==FIRST_STEPS_ID&&!s.caches[m?.id]&&(m?.id==='chest'||m?.icon==='chest'&&m.resource==='gold'));
export function treasureAt(s){
 const m=LANDMARKS.find(p=>p.id===s.pendingTreasure);
 return sealedTreasure(s,m)?(m.id==='chest'?{gold:scenario.march?420:400,xp:300}:{gold:m.value,xp:Math.max(50,Math.round(m.value*.75/5)*5)}):null;
}
export function chooseTreasure(s,choice){
 const offer=treasureAt(s);
 if(!offer||s.end||!['gold','xp'].includes(choice))return false;
 s.caches[s.pendingTreasure]=true;
 delete s.pendingTreasure;
 if(choice==='gold'){s.gold+=offer.gold;s.log='Из сундука в казну: +'+offer.gold+' золотых.';}
 else{grantXP(s,offer.xp);s.log='Герой получил из сундука '+offer.xp+' опыта.';}
 return true;
}
const roadMarker=id=>LANDMARKS.find(p=>p.id===id);
export const roadEncounterAt=(s,point)=>LANDMARKS.find(m=>m.neutral&&same(m,point)&&!roadRelation(s,m).gone)??null;
const partyPower=(army,faction)=>Object.entries(army).reduce((total,[k,n])=>{
 const u=unitSpec(k,true,faction);
 return total+(u?n*(u.hp*.45+u.damage*1.4+(u.range>1?2:0)+(u.flight?2:0)+(u.noRetaliation?2:0)):0);
},0);
const neutralPower=m=>partyPower(Object.fromEntries(m.units),'knight');
const roadContext=(s,m)=>{
 const key=!s.faction||s.faction==='knight'?'ward':PEASANTS;
 return {key,power:partyPower(s.army,s.faction)*(1+heroRank(s,'attack')*.05),
  guardPower:neutralPower(m),room:!!s.army[key]||Object.values(s.army).filter(n=>n>0).length<5};
};
export function roadDialog(s){
 const m=roadEncounterAt(s,s.hero);
 if(!m||m.id!==s.roadTalk?.id)return null;
 const actions=roadOffer(s,m,roadContext(s,m));
 return actions.length?{site:m,actions,relation:roadRelation(s,m)}:null;
}
export function roadDecision(s,action){
 const offer=roadDialog(s);
 if(!offer||s.end)return null;
 const ctx=roadContext(s,offer.site),result=chooseRoad(s,offer.site,action,ctx);
 if(!result)return null;
 if(result.joined)s.army[ctx.key]=(s.army[ctx.key]??0)+result.joined;
 s.log=result.log;return result.attack?{...result,target:offer.site.id}:result;
}
export function digHere(s){return digRelic(s,scenario.relic,dayBudget(s));}
export function routeFind(s,m){
 if(!m)return false;
 if(m.strategic==='mine')return strategicOwner(s,m)!=='player';
 if(m.strategic==='spring')return s.springDay!==s.day+1;
 if(m.id==='wood')return !s.owned.wood;
 if(m.magicWell)return s.caches[m.id]!==s.day;
 return !s.caches[m.id]&&Boolean(m.resource||m.training||m.scout||m.artifact||m.obelisk);
}
export function arrival(s,m,approach){if(!m||s.pendingTreasure)return 'map';
 if(sealedTreasure(s,m)){s.pendingTreasure=m.id;s.log='В сундуке золото. Взять его или получить опыт?';return 'treasure';}
 if(m.artifact){if(!collectRelic(s,m))s.log='Артефакт уже забрали.';return 'map';}
 if(m.obelisk){if(!readObelisk(s,m,scenario.relic?.fragments??6))s.log='Этот фрагмент уже открыт.';return 'map';}
 if(m.magicWell){prepareMagic(s);s.mana=manaMax(s);s.caches[m.id]=s.day;s.log='Колодец восстановил ману: '+s.mana+' из '+manaMax(s)+'.';return 'map';}
 if(m.scout){s.caches[m.id]=true;s.log='С башни видны новые земли по обе стороны реки.';return 'map';}
 if(m.crossingSign){s.log=m.hint;return 'map';}
 if(m.strategic){s.log=visitSharedSite(s,m,'player')??m.hint;return 'map';}
 if(m.neutral){
  const actual=roadEncounterAt(s,s.hero);
  if(!actual||actual.id!==m.id||!same(actual,m))return 'map';
  m=actual;
  if(roadRelation(s,m).ally==='player'){s.log='Союзники приветствуют тебя и пропускают дальше.';return 'map';}
  if(startRoadTalk(s,m,approach))return 'road-talk';
  return 'map';
 }
 if(m.id===GRAIN){const guard=roadMarker(MILL_GUARD);if(guard&&gatherRoadGrain(s,guard,m))s.log='Мука найдена. Вернись к крестьянам у мельничной тропы.';return 'map';}
if(m.training){if(!s.caches[m.id]){s.caches[m.id]=true;grantXP(s,m.training);s.log=m.name+': +'+m.training+' опыта.';}return 'map';}if(m.resource){if(!s.caches[m.id]){s.caches[m.id]=true;s[m.resource]+=m.value;s.log=(m.resource==='crystal'?'Бонус источника':m.name)+': +'+m.value+' '+({gold:'золотых',wood:'дерева',ore:'руды',crystal:m.value%100>=11&&m.value%100<=14?'кристаллов':m.value%10===1?'кристалл':m.value%10>=2&&m.value%10<=4?'кристалла':'кристаллов'}[m.resource]??'')+'.';}return 'map';}if(m.id==='home'){studyGuild(s);return 'castle';}if(m.id==='wood'&&!s.owned.wood){s.owned.wood=true;s.wood+=2;s.log='Лесопилка твоя. +2 дерева сейчас, ещё по 2 каждое утро.'}
 if(m.id==='chest'&&!s.caches.chest){
  s.caches.chest=true;s.gold+=140;s.log='Ты нашёл 140 золотых.';
 }
 if(m.id==='tower'&&!s.owned.tower){s.owned.tower=true;s.attack=1;s.log='На башне найден Янтарный перстень. +1 к атаке отрядов.'}
 if(m.id==='shrine'&&!s.shrine){s.shrine=true;s.log='Изучено заклинание «Блик»: один удар магией за бой.'}
 if((scenario.chapter===1||scenario.peaceful)&&(m.id==='keep'||m.id==='camp')){s.log='Дозор можно обойти. Цель этой главы — разведка.';return 'map'}
 if(m.id==='keep'&&!canAssault(s)){s.log=assaultReason(s);return 'map'}
 if((m.id==='camp'||m.id==='keep')&&!s.owned[m.id])return 'battle';return 'map'}
export function enemyAt(key){return roadMarker(key)?.units??(key==='camp'?[['raider',9],['slinger',3]]:[['raider',13],['slinger',6],['guard',6]])}
export function battle(s,target){
 const allies=Object.entries(s.army).filter(([,n])=>n>0);
 const c=scenario.challenge;
 const pressure=scenario.id==='march-4'?3:0, level=KINGDOM_DIFFICULTY[s.level]??KINGDOM_DIFFICULTY[2], grandReserve=c?.id==='grand-march'?Math.min(level.cap,Math.floor(Math.max(0,s.day-level.grace+1)*level.reserve)):0;
 const enemies=roadMarker(target)?.neutral?enemyAt(target):c?.patrol&&target==='camp'?[['raider',c.patrol],['slinger',2]]:target==='rival'?(s.rival?.development?Object.entries(s.rival.development.army):[['raider',8+(s.rival?.level??0)*2],['slinger',4],['guard',c?.regionIndex>=4?4:2]]):enemyAt(target).map(([k,n])=>[k,n+(!c?0:target==='keep'?Math.floor(c.regionIndex/3)+(c.id==='siege'?Math.floor((s.day-1)/7):0)+(c.story===8?4:pressure)+(c.fortBonus??0)+grandReserve:Math.floor(c.regionIndex/5))]);
 const rivalDev=target==='rival'&&s.rival?.development, opponent=rivalDev?.playerFaction?nemesisProfile(rivalDev.playerFaction):null;
 const rivalSlots={raider:0,slinger:1,guard:2};
 const battleEnemies=opponent?enemies.map(([key,n])=>[opponent.slots[rivalSlots[key]]??key,n]):enemies;
 const unit=(team,x,y,[key,n])=>{const faction=team==='p'?s.faction:opponent?.faction;return {id:team+'-'+key,team,key,x,y,hp:n*unitSpec(key,!!s.town,faction).hp,classic:!!s.town,initial:n,faction};};
 const campaign=!!(scenario.march||scenario.catalog);
 const units=[...allies.map((v,i)=>unit('p',0,(allies.length>=3?Math.round(i*4/(allies.length-1)):i*2+1),v)),...battleEnemies.map((v,i)=>unit('e',8,(battleEnemies.length===3?i*2:i*2+1),v))];
 if(campaign)units.sort((a,b)=>battleSpec(b).speed-battleSpec(a).speed);
 return {campaign,target,level:s.level,bonus:s.attack,heroAttack:heroRank(s,'attack'),heroDefense:heroRank(s,'defense'),primary:s.town?primaryStats(s):null,spell:s.shrine,guildSpells:spellList(s).filter(p=>p.level).map(p=>p.id),mana:s.mana??0,used:false,round:1,idx:0,units,log:'Выбери клетку для шага или противника в радиусе атаки.'}
}
export const count=u=>Math.ceil(Math.max(0,u.hp)/battleSpec(u).hp);
export const active=b=>b.units[b.idx];
export const outcome=b=>!b.units.some(u=>u.team==='p'&&u.hp>0)?'lost':!b.units.some(u=>u.team==='e'&&u.hp>0)?'won':null;
export const hexDist=(a,b)=>{const q=p=>p.x-(p.y-(p.y&1))/2;const dx=q(a)-q(b),dz=a.y-b.y;return (Math.abs(dx)+Math.abs(dz)+Math.abs(dx+dz))/2};
function battleNeighbors(p){const side=p.y&1;return [[-1,0],[1,0],[side-1,-1],[side,-1],[side-1,1],[side,1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>q.x>=0&&q.y>=0&&q.x<BW&&q.y<BH)}
const battleCellKey=p=>p.y*BW+p.x;
function groundBattleMoves(b,u,parents){
 const queue=[{x:u.x,y:u.y,d:0}], seen=new Set([battleCellKey(u)]);
 const occupied=new Set(b.units.filter(v=>v.hp>0).map(battleCellKey));
 const speed=battleSpec(u).speed;
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(p.d>=speed)continue;
  for(const n of battleNeighbors(p)){
   const k=battleCellKey(n);if(seen.has(k)||occupied.has(k))continue;
   seen.add(k);parents?.set(k,p);queue.push({...n,d:p.d+1});
  }
 }
 return queue.slice(1);
}
export function moves(b,u){
 if(battleSpec(u).flight){
  const result=[];
  for(let y=0;y<BH;y++)for(let x=0;x<BW;x++){
   const p={x,y},d=hexDist(u,p);
   if(d&&d<=battleSpec(u).speed&&!b.units.some(v=>v.hp>0&&same(v,p)))result.push({...p,d});
  }
  return result;
 }
 return groundBattleMoves(b,u);
}
// Use the same hex search as legal moves; ground troops never go through a stack.
export function battleMovePath(b,u,to){
 const from={x:u.x,y:u.y};
 if(battleSpec(u).flight)return moves(b,u).some(p=>same(p,to))?[from,{x:to.x,y:to.y}]:null;
 const parents=new Map();
 let p=groundBattleMoves(b,u,parents).find(p=>same(p,to));
 if(!p)return null;
 const path=[];
 while(p){path.push({x:p.x,y:p.y});p=parents.get(battleCellKey(p))}
 return path.reverse();
}
export function targets(b,u){
 const enemies=b.units.filter(v=>v.team!==u.team&&v.hp>0);
 const range=battleSpec(u).range;
 if(b.campaign&&range>1&&!enemies.some(v=>hexDist(u,v)===1))return enemies;
 return enemies.filter(v=>hexDist(u,v)<=(b.campaign?1:range));
}
export function damage(b,a,t){const adjacent=hexDist(a,t)===1&&battleSpec(a).range>1;return Math.max(1,Math.floor(count(a)*(battleSpec(a).damage+(a.team==='p'?b.bonus:0))*(adjacent?.65:1)*(a.team==='p'?1+.05*(b.heroAttack??0):1-.05*(b.heroDefense??0))*(t.magicWard>=b.round?.67:1)*(a.team==='p'?1+.04*(b.primary?.attack??0):Math.max(.7,1-.04*(b.primary?.defense??0)))))}
function rotate(b){if(outcome(b))return;do{b.idx=(b.idx+1)%b.units.length;if(b.idx===0)b.round++}while(b.units[b.idx].hp<=0)}
export function canBattleSpell(b,id,t){
 if(!t||t.hp<=0)return false;
 return canCast(b,id,{...t,wounded:count(t)*battleSpec(t).hp-t.hp});
}
export function battleAction(b,action){
 const a=active(b);if(outcome(b)||!a||a.hp<=0)return false;let t=b.units.find(u=>u.id===action.id&&u.hp>0);
 if(action.type==='hit'&&targets(b,a).includes(t)){
  const d=damage(b,a,t);t.hp=Math.max(0,t.hp-d);
  b.log=battleSpec(a).name+' → '+battleSpec(t).name+': '+d+' урона.';b.lastBloodRound=b.round;
  if(t.hp&&!battleSpec(a).noRetaliation&&hexDist(a,t)===1&&(b.campaign?t.retaliated!==b.round:battleSpec(t).range===1)){if(b.campaign)t.retaliated=b.round;const back=Math.max(1,Math.floor(damage(b,t,a)*.5));a.hp=Math.max(0,a.hp-back);b.log+=' Ответ: '+back+'.'}
 }else if(action.type==='move'&&moves(b,a).some(p=>same(p,action))){a.x=action.x;a.y=action.y;b.log=battleSpec(a).name+' меняет позицию.'}
 else if(action.type==='wait'){b.log=battleSpec(a).name+' держит позицию.'}
 else if(action.type==='spell'&&a.team==='p'&&canBattleSpell(b,action.spell??'blik',t)){
  const spell=getSpell(action.spell??'blik'), id=spell.id;
  if(id==='blik')b.used=true;
  else{b.mana-=spell.cost;b.magicRound=b.round;}
  if(id==='mend'){
   const room=count(t)*battleSpec(t).hp-t.hp,healed=Math.min(room,22+4*Math.max(0,(b.primary?.power??1)-1));
   t.hp+=healed;b.log='«Лечение»: восстановлено '+healed+' здоровья.';
  }else if(id==='ward'){t.magicWard=b.round+1;b.log='«Каменная кожа»: отряд укрыт до конца следующего раунда.';}
  else{
   const power=Math.max(0,(b.primary?.power??1)-1);
   const hit={blik:24,bolt:18,fire:36,meteor:54}[id]+(id==='blik'?0:power*6),splash=id==='fire'?16+power*3:id==='meteor'?24+power*3:0;
   t.hp=Math.max(0,t.hp-hit);b.lastBloodRound=b.round;
   if(splash)for(const u of b.units)if(u.team==='e'&&u!==t&&u.hp>0&&hexDist(u,t)===1)u.hp=Math.max(0,u.hp-splash);
   b.log='«'+spell.name+'»: '+hit+' урона'+(splash?', '+splash+' соседним врагам.':'.');
  }
  return true;
 }
 else return false;
 rotate(b);return true;
}
const rangeOf=u=>battleSpec(u).range;
function strength(u){return u.hp*(battleSpec(u).range>1?1.14:1)}
function scoreBoard(b,team){
 return b.units.reduce((v,u)=>v+(u.team===team?1:-1)*strength(u),0);
}
function rawActions(b){
 const a=active(b);return [...targets(b,a).map(t=>({type:'hit',id:t.id})),...moves(b,a).map(p=>({type:'move',x:p.x,y:p.y})),{type:'wait'}];
}
export function aiMove(b){
 const a=active(b), level=b.level, enemies=b.units.filter(t=>t.team!==a.team&&t.hp>0), options=targets(b,a);
 const value=(t,p=a)=>{const d=damage(b,a,t),kill=d>=t.hp;return level===0?-hexDist(p,t):level===1?d:level===2?Math.min(d,t.hp)+(kill?12:0):Math.min(d,t.hp)+(kill?22+count(t)*2:0)+(battleSpec(t).range>1?7:0)-(hexDist(p,t)===1&&battleSpec(t).range===1&&!kill?count(t)*1.8:0)};
 const ps=moves(b,a);
 const approach=p=>Math.max(...enemies.map(t=>-Math.max(0,hexDist(p,t)-battleSpec(a).range)*14+(level>=3?value(t,p)*.25:0)));
 if(level<2&&b.campaign&&options.length&&rangeOf(a)>1&&options.every(t=>hexDist(a,t)>1)){
  return {type:'hit',id:options.slice().sort((x,y)=>value(y)-value(x))[0].id};
 }
 if(level<2){
  if(options.length){const t=options.sort((x,y)=>value(y)-value(x))[0];return {type:'hit',id:t.id}}
  ps.sort((x,y)=>approach(y)-approach(x));return ps.length?{type:'move',x:ps[0].x,y:ps[0].y}:{type:'wait'};
 }
 // Keep short tactical withdrawals, but once the battle has gone two rounds
 // without a hit, make a melee stack commit rather than swap the same hexes.
 if(b.round-(b.lastBloodRound??1)>=2&&rangeOf(a)===1){
  if(options.length)return {type:'hit',id:options.slice().sort((x,y)=>value(y)-value(x))[0].id};
  const proximity=p=>Math.min(...enemies.map(t=>hexDist(p,t)));
  const p=ps.filter(p=>proximity(p)<proximity(a)).sort((x,y)=>proximity(x)-proximity(y)||approach(y)-approach(x))[0];
  if(p)return {type:'move',x:p.x,y:p.y};
 }
 const clone=o=>JSON.parse(JSON.stringify(o));
 function score(action){
  const after=clone(b);battleAction(after,action);
  if(!after.units.some(u=>u.team!==a.team&&u.hp>0))return 1e6;
  if(!after.units.some(u=>u.team===a.team&&u.hp>0))return -1e6;
  const moved=after.units.find(u=>u.id===a.id);
  const liveOpp=after.units.filter(u=>u.team!==a.team&&u.hp>0);
  const now=scoreBoard(after,a.team);
  let likely=now;
  if(active(after).team!==a.team){
   // Compare credible immediate replies, then penalize a position the next
   // opposing stack can punish. Future reinforcements aren't simulated.
   const answer=active(after);
   for(const t of targets(after,answer)){
    const reply=clone(after);battleAction(reply,{type:'hit',id:t.id});
    likely=Math.min(likely,scoreBoard(reply,a.team));
   }
  }
  const d=Math.min(...liveOpp.map(t=>hexDist(moved,t)));
  const range=battleSpec(a).range;
  let positional=range>1?(d>range?-5*(d-range):d<2?-12:4):(-4*Math.max(0,d-1));
  if(moved.hp<=0)positional-=13;
  if(action.type==='wait')positional-=6;
  if(action.type==='hit')positional+=b.campaign?20:14;
  // A wounded ranged stack often does better if it keeps distance rather
  // than trading blows in melee; don't overvalue retreat for healthy stacks.
  if(action.type==='move'&&range>1&&count(a)<=3&&d>=3&&d<=range)positional+=6;
  if(range===1&&action.type==='move'&&level>=2){
   const shooters=after.units.filter(u=>u.team===a.team&&u.id!==a.id&&u.hp>0&&rangeOf(u)>1);
   const cover=shooters.some(u=>liveOpp.some(e=>rangeOf(e)===1&&hexDist(u,e)<=battleSpec(e).speed+2&&
    hexDist(moved,u)<=2&&hexDist(moved,e)<hexDist(u,e)));
   if(cover)positional+=level===2?3:5;
  }
  const caution=level===2?.24:level===3?.4:.56;
  return now*(1-caution)+likely*caution+positional;
 }
 const all=rawActions(b), direct=all.filter(x=>x.type!=='move');
 const advanceMoves=all.filter(x=>x.type==='move').sort((x,y)=>approach(y)-approach(x));
 const saferMoves=rangeOf(a)>1?advanceMoves.slice().sort((x,y)=>Math.min(...enemies.map(u=>hexDist(y,u)))-Math.min(...enemies.map(u=>hexDist(x,u)))).slice(0,4):[];
 const selected=level>=4?all:[...new Set([...direct,...advanceMoves.slice(0,level===2?8:14),...saferMoves])];
 return selected.map(action=>({action,score:score(action)})).sort((x,y)=>y.score-x.score)[0].action;
}
export function settle(s,b){
 const result=outcome(b);if(!result)return false;
 if(Number.isFinite(b.mana)&&s.town)s.mana=b.mana;
 for(const k of Object.keys(s.army))s.army[k]=count(b.units.find(u=>u.id==='p-'+k)??{key:k,hp:0,classic:!!s.town,faction:s.faction});
 if(result==='lost'){s.end='lost';s.log='Твой отряд разбит. Сценарий окончен.';return result}
 const neutral=roadMarker(b.target);
 if(neutral?.neutral){settleRoadParty(s,neutral);s.log='Отряд разбит. Дорога свободна.';if(neutral.loot){s.gold+=neutral.loot;s.log+=' Найдено '+neutral.loot+' золотых.';}}else s.owned[b.target]=true;
 if(neutral?.neutral){}
 else if(b.target==='rival'){if(s.rival)s.rival.alive=false;s.gold+=100;s.log='Вражеский герой разбит. +100 золотых.'}
 else if(b.target==='keep'){
  if(!scenario.challenge){s.end='won';s.log='Крепость взята. Рубеж снова под твоим знаменем.'}
  else if(spellSiege()&&!b.used){delete s.owned.keep;s.log='Для победы нужно применить «Блик». Гарнизон перегруппировался.'}
  else {s.crownSpell=!!b.used;s.log='Крепость взята.'}
 }
 else{s.gold+=110;s.log='Брод взят. +110 золотых и +35 к доходу со следующего дня.'}
 if(s.town){
  const xp=b.units.filter(u=>u.team==='e').reduce((n,u)=>n+(u.initial??1)*Math.max(1,Math.floor(battleSpec(u).hp*.7)),0);
  grantXP(s,xp);s.log+=' +'+xp+' опыта.';
 }
 evaluateQuest(s);return result;
}
