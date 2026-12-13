import {levelPrimary,STAT_NAMES} from './relics.mjs?v=111';
export const SKILLS={
 attack:{name:'Нападение',hint:'+5% к урону твоих войск за ранг'},
 defense:{name:'Защита',hint:'−5% к урону по твоим войскам за ранг'},
 logistics:{name:'Логистика',hint:'+100 очков движения в день за ранг'},
 wisdom:{name:'Мудрость',hint:'Открывает следующий круг заклинаний'}
};
export const xpForLevel=level=>150*(level-1)*level;
export const heroRank=(s,key)=>s.growth?.skills?.[key]??0;
export const heroGrowth=s=>s.growth??{xp:0,level:1,skills:{}};
export const availableSkills=s=>Object.keys(SKILLS).filter(key=>heroRank(s,key)<3);
export const canTrain=s=>!!s.growth&&s.growth.level<10&&s.growth.xp>=xpForLevel(s.growth.level+1);
export function grantXP(s,xp){
 if(!s.town||xp<=0)return;
 s.growth??={xp:0,level:1,skills:{}};
 s.growth.xp+=xp;
}
export function learnSkill(s,key){
 if(!canTrain(s)||!availableSkills(s).includes(key)||s.end)return false;
 const rank=s.growth.skills[key]=(s.growth.skills[key]??0)+1;
 s.growth.level++;
 const main=levelPrimary(s);
 if(key==='logistics')s.move+=100;
 s.log='Уровень '+s.growth.level+' · '+SKILLS[key].name+' '+['','I','II','III'][rank]+'. '+STAT_NAMES[main]+' +1.';
 return true;
}
