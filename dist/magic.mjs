import {primaryStats} from './relics.mjs?v=111';
import {heroRank} from './hero-growth.mjs';
import {RES,shortage} from './knight-town.mjs?v=111';
export const ROMAN=['—','I','II','III','IV','V'];
export const MAGIC=[
 {id:'bolt',level:1,name:'Молния',cost:3,team:'enemy',effect:'18 базового урона одному вражескому отряду.'},
 {id:'mend',level:2,name:'Лечение',cost:5,team:'ally',effect:'Лечит до 22 здоровья, но не возвращает погибших.'},
 {id:'ward',level:3,name:'Каменная кожа',cost:7,team:'ally',effect:'На треть меньше урона до конца следующего раунда.'},
 {id:'fire',level:4,name:'Огненный шар',cost:9,team:'enemy',effect:'36 урона цели и 16 соседним врагам.'},
 {id:'meteor',level:5,name:'Метеоритный дождь',cost:13,team:'enemy',effect:'54 урона цели и 24 соседним врагам.'}
];
export const BLIK={id:'blik',level:0,name:'Блик',cost:0,team:'enemy',effect:'24 урона одному вражескому отряду, один раз за бой.'};
export const getSpell=id=>id==='blik'?BLIK:MAGIC.find(x=>x.id===id);
const grades=[[0],[850,4,2],[1100,3,3],[1450,4,4,2],[1850,5,5,4],[2500,6,6,6]];
const mage=faction=>['sorceress','wizard','warlock','necromancer'].includes(faction);
export const hasBook=(hero,faction=hero.faction)=>hero.magicBook??mage(faction);
export const manaMax=(hero,faction=hero.faction)=>primaryStats(hero,faction).knowledge*10;
export const mageLimit=(hero,faction=hero.faction)=>Math.min(5,(mage(faction)?3:2)+heroRank(hero,'wisdom'));
export function prepareMagic(hero,faction=hero.faction){
 hero.magicBook=hasBook(hero,faction);
 hero.magicLevel??=hero.magicBook&&mage(faction)?1:0;
 hero.mana=Math.min(manaMax(hero,faction),hero.mana??manaMax(hero,faction));
 return hero;
}
export function studyGuild(s,{refill=false}={}){
 if(!s.town)return;
 prepareMagic(s);
 if(!s.magicBook)return;
 s.magicLevel=Math.max(s.magicLevel,Math.min(s.town.guild??0,mageLimit(s)));
 if(refill&&(s.town.guild??0)>0)s.mana=manaMax(s);
}
export function guildQuote(s,atHome){
 const level=s.town?.guild??0,next=level+1,cost=grades[next]??[],need=shortage(s,cost);
 const reason=!s.town||s.end?'Гильдия недоступна.':!atHome?'Для строительства зайди в свой замок.':level===5?'Все этажи построены.':s.town.workedDay===s.day?'Сегодня уже строили. Следующий этаж можно построить завтра.':need?'Не хватает: '+need+'.':'';
 return {level,next,cost,need,reason,ok:!reason};
}
export function raiseGuild(s,atHome){
 const q=guildQuote(s,atHome);
 if(!q.ok)return false;
 q.cost.forEach((n,i)=>s[RES[i]]-=n);
 s.town.guild=q.next;s.town.workedDay=s.day;studyGuild(s);
 return true;
}
export const BOOK_PRICE=500;
export function buyBook(s,atHome){
 if(!atHome||!s.town?.guild||s.end||hasBook(s)||s.gold<BOOK_PRICE)return false;
 s.gold-=BOOK_PRICE;s.magicBook=true;studyGuild(s);s.mana=manaMax(s);
 return true;
}
export function magicDawn(hero,faction,home,guild){
 prepareMagic(hero,faction);
 if(!hero.magicBook)return;
 const inside=home.x===hero.hero.x&&home.y===hero.hero.y;
 hero.mana=Math.min(manaMax(hero,faction),inside&&guild>0?manaMax(hero,faction):(hero.mana??0)+1);
}
export function spellList(hero){
 if(!hero.town)return hero.shrine?[BLIK]:[];
 prepareMagic(hero);
 return [...(hero.shrine?[BLIK]:[]),...MAGIC.filter(p=>hero.magicBook&&p.level<=hero.magicLevel)];
}
export function canCast(b,id,target){
 const p=getSpell(id);
 if(!p||target?.hp===0||!target||target.team!==(p.team==='ally'?'p':'e'))return false;
 if(p.id==='blik')return b.spell&&!b.used;
 if(!(b.guildSpells??[]).includes(id)||b.mana<p.cost||b.magicRound===b.round)return false;
 return p.id!=='mend'||target.wounded>0;
}
