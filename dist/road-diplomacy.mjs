export const MILL_GUARD='road-millers', GRAIN='road-grain', PEASANTS='guest-peasants';
const sites=[
 [MILL_GUARD,8,16,'Крестьяне у мельничной тропы',[[PEASANTS,20]],true,true],
 ['road-east-farm',31,12,'Крестьяне восточного хутора',[[PEASANTS,16]],false,true],
 ['road-stone-watch',15,7,'Дозор у камней',[['raider',12],['slinger',4]],false,false],
 ['road-south-watch',14,27,'Стража нижнего тракта',[['raider',19],['slinger',6]],false,false],
 ['road-woods',28,17,'Отряд у лесной дороги',[['guard',12],['slinger',7]],false,false],
 ['road-east-watch',39,18,'Дозор пустоши',[['raider',19],['guard',10]],false,false],
];
const key=p=>p.x+','+p.y;
const equal=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
export function placeRoadParties(map){
 const used=new Set(map.landmarks.map(key));
 const place=(baseX,baseY)=>{
  const x=map.wide?Math.round(baseX*map.width/48):baseX,y=map.wide?Math.round(baseY*map.height/32):baseY;
  const nearby=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]];
  if(map.wide)for(let radius=2;radius<=6;radius++)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)
   if(Math.max(Math.abs(dx),Math.abs(dy))===radius)nearby.push([dx,dy]);
  const p=nearby.map(([dx,dy])=>({x:x+dx,y:y+dy}))
   .find(p=>p.x>0&&p.y>0&&p.x<map.width-1&&p.y<map.height-1&&!used.has(key(p))&&!map.water(p.x,p.y)&&!map.rocks(p.x,p.y)&&p.x!==map.river[p.y]);
  if(!p)throw Error('No neutral encounter location near '+x+','+y);
  used.add(key(p));return p;
 };
 return [...sites.map(([id,x,y,name,units,diplomacy,surrender])=>({...place(x,y),id,name,units,diplomacy,surrender,icon:'road-watch',neutral:true,hint:'Подойти к отряду'})),
  {...place(10,14),id:GRAIN,name:'Мешки с мукой',hint:'Забрать для мельницы',icon:'road-grain'}];
}
export const roadRelation=(s,m)=>s.roadRelations?.[m.id]??{};
const relation=(s,m)=>(s.roadRelations??={})[m.id]??={};
export const roadBlocks=(s,m,side='player')=>{
 if(!m?.neutral)return false;
 const t=roadRelation(s,m);
 return !t.gone&&t.ally!==side&&!(side==='player'&&t.pass&&!t.ally&&!t.hostile);
};
export const grainShown=(s,m)=>m.id!==GRAIN||!!s.roadRelations?.[MILL_GUARD]?.promise&&!s.roadRelations[MILL_GUARD].ally&&!s.roadRelations[MILL_GUARD].gone&&!s.roadRelations[MILL_GUARD].cargo;
export function roadOffer(s,m,{power,guardPower,room=true}){
 const t=roadRelation(s,m);
 if(!m.neutral||t.gone||t.ally==='player')return [];
 if(t.ally==='rival'||t.hostile)return ['attack','leave'];
 const overpower=guardPower>0&&power>=2.65*guardPower;
 const options=[];
 if(m.diplomacy){
  if(!t.pass)options.push('pact');
  if(!t.missed&&!t.promise)options.push('promise');
  if(t.promise&&t.cargo==='player')options.push('deliver');
  if(t.promise&&t.cargo!=='player')options.push('later');
 }
 if(overpower){if(room&&m.surrender)options.push('surrender');options.push('yield');}
 return [...options,'attack','leave'];
}
export function startRoadTalk(s,m,from){
 if(!equal(s.hero,m)||!m.neutral||roadRelation(s,m).gone)return false;
 s.roadTalk={id:m.id,from:from&&Math.max(Math.abs(from.x-m.x),Math.abs(from.y-m.y))===1?{x:from.x,y:from.y}:null};
 return true;
}
export function chooseRoad(s,m,action,context){
 if(!s.roadTalk||s.roadTalk.id!==m.id||!equal(s.hero,m)||!roadOffer(s,m,context).includes(action))return null;
 const t=relation(s,m),from=s.roadTalk.from;delete s.roadTalk;
 if(action==='leave'){
  if(from)s.hero=from;
  return {log:'Разговор окончен. Отряд остался на своём месте.'};
 }
 if(action==='pact'){t.pass=true;return {log:'Заключено перемирие. Крестьяне пропустят твоих героев, но не вступят в войну.'};}
 if(action==='promise'){
  t.pass=true;t.promise=s.day+3;return {log:'Крестьяне ждут муку до конца дня '+t.promise+'. Мешки отмечены рядом на карте.'};
 }
 if(action==='later')return {log:t.cargo==='rival'?'Муку уже забрал соперник.':'Принеси мешки с мукой к мельнице.'};
 if(action==='deliver'){
  t.pass=true;t.ally='player';delete t.promise;delete t.cargo;
  return {log:'Мука вернулась к мельнице. Крестьяне подняли твоё знамя и будут держать тропу.'};
 }
 if(action==='yield'||action==='surrender'){
  t.gone=true;delete t.promise;delete t.cargo;
  return {joined:action==='surrender'?m.units[0][1]:0,log:action==='yield'?'Отряд уступил дорогу и разошёлся.':'Крестьяне попросились к тебе и вступили в войско.'};
 }
 t.hostile=true;delete t.pass;delete t.promise;delete t.cargo;
 return {attack:true,log:'Переговоры сорвались. Отряд взялся за оружие.'};
}
export function gatherRoadGrain(s,guard,grain){
 const t=roadRelation(s,guard);
 if(!t.promise||t.cargo||t.gone||t.ally||!equal(s.hero,grain))return false;
 relation(s,guard).cargo='player';return true;
}
export function expireRoadPromises(s,guard){
 if(!guard)return false;
 const t=roadRelation(s,guard);
 if(!t.promise||s.day<=t.promise||t.ally||t.gone)return false;
 t.missed=true;delete t.promise;if(t.cargo==='player')delete t.cargo;
 return true;
}
export function settleRoadParty(s,m){
 const t=relation(s,m);t.gone=true;
 delete t.ally;delete t.promise;delete t.cargo;delete t.rivalQuest;
}
export function rivalRoadGoal(s,guard,grain,power,defense){
 if(!guard||!grain||s.level<2)return null;
 const t=roadRelation(s,guard),r=s.rival;
 if(t.gone||t.hostile||t.ally||t.cargo==='player'||power>defense*3.2)return null;
 if(t.rivalQuest&&s.day<=t.rivalQuest)return t.cargo==='rival'?guard:grain;
 if(!t.rivalQuest&&Math.max(Math.abs(r.x-guard.x),Math.abs(r.y-guard.y))<=4)return guard;
 return null;
}
export function rivalRoadArrival(s,m,guard,grain){
 const t=relation(s,guard);
 if(t.ally||t.gone||t.hostile||t.cargo==='player')return;
 if(equal(m,grain)&&t.rivalQuest>=s.day)t.cargo='rival';
 if(!equal(m,guard))return;
 if(t.cargo==='rival'&&t.rivalQuest>=s.day){
  t.ally='rival';delete t.rivalQuest;delete t.cargo;delete t.promise;
  return 'Соперник вернул муку мельнице. Крестьяне подняли его знамя.';
 }
 if(!t.rivalQuest)t.rivalQuest=s.day+4;
}
