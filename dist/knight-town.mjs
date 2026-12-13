import {kingdom} from './kingdoms.mjs?v=81';
export const RECRUITS={
 ward:{name:'Крестьяне',hp:2,damage:1,speed:2,range:1,price:20,growth:12},
 bow:{name:'Лучники',hp:10,damage:3,speed:2,range:5,price:150,growth:8},
 pike:{name:'Копейщики',hp:15,damage:4,speed:3,range:1,price:200,growth:5},
 sword:{name:'Мечники',hp:25,damage:5,speed:3,range:1,price:250,growth:4},
 rider:{name:'Кавалерия',hp:30,damage:6,speed:4,range:1,price:300,growth:3},
 paladin:{name:'Паладины',hp:50,damage:12,speed:4,range:1,price:600,growth:2}
};
// Gold, wood, ore, crystal. Classic Knight construction prerequisites.
export const WORKS={
 hut:{name:'Соломенная хижина',cost:[200],req:[],unit:'ward'},
 range:{name:'Стрельбище',cost:[1000],req:['hut'],unit:'bow'},
 well:{name:'Колодец',cost:[500],req:[],effect:'Каждую неделю даёт по два дополнительных бойца в каждом построенном жилище.'},
 tavern:{name:'Таверна',cost:[500,5],req:[],effect:'Открывает оружейную.'},
 forge:{name:'Кузница',cost:[1000,0,5],req:['hut','well'],unit:'pike'},
 armory:{name:'Оружейная',cost:[2000,10,10],req:['hut','tavern'],unit:'sword'},
 arena:{name:'Турнирная арена',cost:[3000,20],req:['range','forge','armory'],unit:'rider'},
 cathedral:{name:'Собор',cost:[5000,20,0,20],req:['range','forge','armory'],unit:'paladin'}
};
const dwellingKeys=['hut','range','forge','armory','arena','cathedral'];
const otherWorks=new Map();
export const rosterFor=id=>!id||id==='knight'?RECRUITS:kingdom(id).units;
export const baseUnit=key=>String(key).split('~')[0];
export const tierOf=key=>Number(String(key).split('~')[1])||1;
export const rankKey=(key,tier)=>tier>1?baseUnit(key)+'~'+tier:baseUnit(key);
export function localUnitSpec(id,key){
 if(key==='guest-peasants')return RECRUITS.ward;
 const base=baseUnit(key),tier=tierOf(key),unit=rosterFor(id)[base];
 if(!unit)return null;
 return tier===1?unit:kingdom(id).units[base]?.variants?.[tier-2]??null;
}
export const rankedRecruit=(s,k)=>rankKey(k,(s.town?.grades?.[baseUnit(k)]??1));
export const unitGroupCount=(army,key)=>Object.entries(army).reduce((n,[k,x])=>n+(baseUnit(k)===key?x:0),0);
export function dwellingUpgradeQuote(s,id,atHome=true){
 const w=townWorks(s)[id], key=w?.unit;
 if(!s.town||!key||!s.town.built[id])return null;
 const rank=s.town.grades?.[key]??1;
 const before=localUnitSpec(s.faction,rankKey(key,rank)),after=localUnitSpec(s.faction,rankKey(key,rank+1));
 if(!after)return null;
 const cost=[Math.max(350,Math.round((after.price-before.price)*after.growth*.18/50)*50),0,rank===1?2:5,id==='cathedral'?(rank===1?2:4):0];
 const need=shortage(s,cost);
 const reason=s.end?'Партия завершена.':!atHome?'Верни героя в замок.':s.town.workedDay===s.day?'Сегодня уже строили. Следующее улучшение завтра.':need?'Не хватает: '+need+'.':'';
 return {id,key,rank,before,after,cost,reason,ok:!reason};
}
export function upgradeDwelling(s,id,atHome=true){
 const q=dwellingUpgradeQuote(s,id,atHome);
 if(!q?.ok)return false;
 q.cost.forEach((n,i)=>{s[RES[i]]-=n;});
 s.town.grades??={};s.town.grades[q.key]=q.rank+1;s.town.workedDay=s.day;
 return true;
}
export function townWorks(s){
 const realm=kingdom(s?.faction);
 if(realm.id==='knight')return WORKS;
 if(otherWorks.has(realm.id))return otherWorks.get(realm.id);
 const data=Object.fromEntries(Object.entries(WORKS).map(([id,row])=>{
  const i=dwellingKeys.indexOf(id);
  if(i<0)return [id,row];
  const lastCost={barbarian:[4000,10,12,12],sorceress:[4200,20,0,16],wizard:[4300,10,18,16],warlock:[5200,10,20,19],necromancer:[4500,8,14,16]}[realm.id];
  const cost=i===5?lastCost:i===4?[2450,12,6]:i===3?[1650,7,7]:i===2?[950,0,4]:i===1?[850]:row.cost;
  return [id,{...row,name:realm.dwellings[i],cost}];
 }));
 otherWorks.set(realm.id,data);return data;
}
export const RES=['gold','wood','ore','crystal'];
export const RES_RU=['Золото','Дерево','Руда','Кристаллы'];
export const shortage=(s,cost)=>cost.map((n,i)=>[Math.max(0,n-(s[RES[i]]??0)),RES_RU[i]]).filter(([n])=>n>0).map(([n,label])=>label+': '+n).join(' · ');
export const startTown=()=>({built:{hut:true},workedDay:0});
export const emptyRanks=()=>Object.fromEntries(Object.keys(RECRUITS).map(k=>[k,0]));
export const openDwelling=(s,key)=>Object.entries(townWorks(s)).some(([id,b])=>b.unit===baseUnit(key)&&s.town?.built[id]);
export function dwellingPath(s,id){
 const works=townWorks(s),order=[],seen=new Set();
 function visit(key){
  if(seen.has(key)||!Object.hasOwn(works,key))return;
  seen.add(key);
  for(const req of works[key].req)visit(req);
  order.push({id:key,name:works[key].name,built:!!s.town?.built[key]});
 }
 visit(id);
 return order;
}
export function whyNotBuild(s,id){
 const works=townWorks(s),w=works[id];
 if(!s.town||s.end||!w||!Object.hasOwn(works,id))return 'Нет доступной постройки.';
 if(s.town.built[id])return 'Уже построено.';
 const missing=w.req.filter(k=>!s.town.built[k]);
 if(missing.length)return 'Нужно: '+missing.map(k=>works[k].name).join(', ')+'.';
 if(s.town.workedDay===s.day)return 'Сегодня уже строили. Новая постройка доступна завтра.';
 const need=shortage(s,w.cost);
 if(need)return 'Не хватает: '+need+(need.endsWith('.')?'':'.');
 return '';
}
export function buildWorks(s,id){
 if(whyNotBuild(s,id))return false;
 const works=townWorks(s),w=works[id];
 w.cost.forEach((n,i)=>{s[RES[i]]-=n});
 s.town.built[id]=true;s.town.workedDay=s.day;
 if(w.unit)s.rations[w.unit]=rosterFor(s.faction)[w.unit].growth;
 return true;
}
export function weeklyRecruitment(s){
 for(const [k,unit] of Object.entries(rosterFor(s.faction)))if(openDwelling(s,k))s.rations[k]=(s.rations[k]??0)+unit.growth+(s.town.built.well?2:0);
}
