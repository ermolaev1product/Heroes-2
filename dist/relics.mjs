export const STAT_KEYS=['attack','defense','power','knowledge'];
export const STAT_NAMES={attack:'Атака',defense:'Защита',power:'Сила магии',knowledge:'Знание'};
export const BASE_STATS={
 knight:[2,2,1,1],barbarian:[3,1,1,1],sorceress:[0,0,2,3],
 wizard:[0,1,2,2],warlock:[0,0,3,2],necromancer:[1,0,2,2]
};
export const RELICS={
 blade:{name:'Клинок дозорного',bonus:{attack:1}},
 shield:{name:'Щит первого легиона',bonus:{defense:1}},
 lens:{name:'Линза буревестника',bonus:{power:1}},
 tome:{name:'Книга хранителя',bonus:{knowledge:1}},
 crown:{name:'Корона Семи Троп',bonus:{attack:2,defense:2,power:2,knowledge:2}}
};
export function primaryStats(hero,faction=hero.faction){
 const base=BASE_STATS[faction]??BASE_STATS.knight;
 return Object.fromEntries(STAT_KEYS.map((k,i)=>[k,base[i]+(hero.primary?.[k]??0)+
  (hero.artifacts??[]).reduce((n,id)=>n+(RELICS[id]?.bonus[k]??0),0)]));
}
export function levelPrimary(hero){
 const magical=['sorceress','wizard','warlock','necromancer'].includes(hero.faction);
 const order=magical?['power','knowledge','defense','power','attack','knowledge']:['attack','defense','attack','knowledge','defense','power'];
 const key=order[(hero.growth.level-2)%order.length];
 (hero.primary??={})[key]=(hero.primary[key]??0)+1;return key;
}
export const relicText=kind=>Object.entries(RELICS[kind]?.bonus??{}).map(([key,n])=>STAT_NAMES[key]+' +'+n).join(' · ');
export function collectRelic(s,m){
 if(!m?.artifact||s.caches[m.id])return false;
 s.caches[m.id]=true;
 (s.artifacts??=[]).push(m.artifact);
 s.log=RELICS[m.artifact].name+' · '+relicText(m.artifact)+'.';
 return true;
}
export function readObelisk(s,m,total){
 if(!m?.obelisk||s.caches[m.id])return false;
 s.caches[m.id]=true;
 (s.relicClues??=[]).push(m.obelisk);
 s.log='Открыт фрагмент '+s.relicClues.length+' из '+total+' карты-загадки.';
 return true;
}
export function digRelic(s,relic,budget){
 if(!relic||s.relicFound||s.end||s.move<budget||(s.relicClues??[]).length<relic.fragments)return false;
 if(s.hero.x!==relic.x||s.hero.y!==relic.y)return false;
 s.move=0;s.relicFound=true;(s.artifacts??=[]).push('crown');
 s.log='Найдена Корона Семи Троп. '+relicText('crown')+'.';return true;
}
