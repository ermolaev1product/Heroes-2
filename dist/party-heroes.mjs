import {heroRank} from './hero-growth.mjs';
export const HERO_COST=2500;
export const HERO_NAMES={captain:'Командир',scout:'Мира'};
const personal=['hero','army','move','destination','attack','shrine','growth','springDay','springBonus','magicLevel','magicBook','mana','primary','artifacts'];
const record=s=>Object.fromEntries([['id',s.activeHeroId??'captain'],...personal.filter(k=>s[k]!==undefined).map(k=>[k,s[k]])]);
function load(s,r){
 s.activeHeroId=r.id;
 for(const k of personal)if(Object.hasOwn(r,k))s[k]=r[k];else delete s[k];
}
export function heroHireQuote(s,home){
 const near=s.hero.x===home.x&&s.hero.y===home.y;
 const reason=!s.town?'Здесь пока нельзя нанять героя.':s.end?'Партия завершена.':!near?'Верни героя в замок.':s.heroReserve?'У тебя уже два героя.':s.gold<HERO_COST?'Не хватает '+(HERO_COST-s.gold)+' золотых.':'';
 return {ok:!reason,price:HERO_COST,reason,id:s.activeHeroId==='scout'?'captain':'scout'};
}
export function enlistHero(s,home){
 const q=heroHireQuote(s,home);
 if(!q.ok)return false;
 s.gold-=q.price;
 s.activeHeroId??='captain';
 s.heroReserve={id:q.id,hero:{x:home.x,y:home.y},army:{ward:6,bow:0,pike:0,sword:0,rider:0,paladin:0},
  move:1500,attack:0,shrine:false};
 return true;
}
export function switchPartyHero(s){
 if(!s.heroReserve||s.end||s.pendingTreasure)return false;
 const next=s.heroReserve;
 s.heroReserve=record(s);
 load(s,next);
 return true;
}
export function surviveWithReserve(s){
 if(!s.heroReserve)return false;
 const next=s.heroReserve;
 delete s.heroReserve;delete s.pendingTreasure;
 load(s,next);
 return true;
}
export function readyReserve(s){
 if(s.heroReserve)s.heroReserve.move=1500+100*heroRank(s.heroReserve,'logistics')+(s.heroReserve.springDay===s.day?s.heroReserve.springBonus??0:0);
}
