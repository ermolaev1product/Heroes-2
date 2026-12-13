import {nemesisProfile} from './kingdoms.mjs?v=81';
export const RIVAL_POLICY=[
 {buildEvery:4,readyDay:5,restock:4,buy:[1,0,0],order:['range','hall','yard'],retreat:0},
 {buildEvery:3,readyDay:4,restock:4,buy:[1,1,0],order:['range','yard','hall'],retreat:0},
 {buildEvery:2,readyDay:4,restock:3,buy:[2,1,1],order:['range','hall','yard'],retreat:1.85},
 {buildEvery:1,readyDay:4,restock:2,buy:[3,2,1],order:['hall','range','yard'],retreat:1.18},
 {buildEvery:1,readyDay:3,restock:2,buy:[3,3,2],order:['range','hall','yard'],retreat:1.04}
];
export const RIVAL_LEVEL_NOTES=[
 'Развивается поздно и выходит небольшим отрядом. В бою чаще бьёт ближайшего.',
 'Начинает найм раньше, добавляет стрелков и держится знакомых дорог.',
 'Развивает свой замок, пополняет войско и патрулирует. Преследует, только если заметил тебя.',
 'Сначала вкладывается в доход и найм. Выбирает цель по силам и отступает от слишком сильной армии.',
 'Рано выводит стрелков, подбирает замеченные припасы, взвешивает риск и возвращается за пополнением. Туман для него тот же.'
];
const troupe=['raider','slinger','guard'];
const price={raider:65,slinger:100,guard:135},growth={raider:9,slinger:6,guard:4};
const plans={hall:510,range:440,yard:480};
export const rivalStrength=army=>Math.round((army.raider??0)+1.4*(army.slinger??0)+2.15*(army.guard??0));
export function rivalArmy(region=0){
 return {raider:8,slinger:4,guard:region>=4?4:2};
}
export function newRival(reg, playerFaction){
 const state={v:1,gold:1450,army:rivalArmy(reg),stock:{raider:5,slinger:3,guard:2},built:{},lastDay:1,lastBuild:0,visits:{},seen:{},lastResupply:0};
 if(playerFaction){
  const p=nemesisProfile(playerFaction);
  state.playerFaction=playerFaction;state.faction=p.faction;state.gold=1150;
  state.army={raider:8,slinger:1,guard:1};
 }
 return state;
}
export function developRival(e,policyIndex,day,home,siteIncome=0){
 if(e.lastDay>=day)return;
 const p=RIVAL_POLICY[policyIndex]??RIVAL_POLICY[2], profile=e.playerFaction?nemesisProfile(e.playerFaction):null;
 const grow=profile?Object.fromEntries(troupe.map((k,i)=>[k,profile.units[i].growth])):growth;
 const prices=profile?Object.fromEntries(troupe.map((k,i)=>[k,profile.units[i].price])):price;
 e.lastDay=day;
 e.gold+=280+(e.built.hall?180:0)+siteIncome;
 if(day%7===1)for(const key of troupe)e.stock[key]=Math.min(grow[key]*2,e.stock[key]+grow[key]);
 if(home&&day>=2+Math.max(0,p.buildEvery-2)&&day-e.lastBuild>=p.buildEvery){
  const work=(profile&&policyIndex>=2?profile.order:p.order).find(k=>!e.built[k]&&e.gold>=plans[k]);
  if(work){e.gold-=plans[work];e.built[work]=true;e.lastBuild=day}
 }
 if(!home)return;
 let hired=0;
 for(const [i,k] of troupe.entries()){
  if(k==='slinger'&&!e.built.range||k==='guard'&&!e.built.yard)continue;
  const n=Math.min(p.buy[i],e.stock[k],Math.floor(e.gold/prices[k]));
  e.army[k]+=n;e.stock[k]-=n;e.gold-=prices[k]*n;hired+=n;
 }
 if(hired)e.lastResupply=day;
}
