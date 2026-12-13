import {unitGroupCount} from './knight-town.mjs?v=111';
import {kingdom} from './kingdoms.mjs?v=81';
// A low-noise guide. A direction follows known road segments, never secret content.
export function objectiveStep(map,s){
 const q=map.challenge??{id:'siege'},o=s.owned,c=s.caches;
 const atHome=s.hero.x===map.landmarks[0].x&&s.hero.y===map.landmarks[0].y;
 const anyRival=!!s.rival?.alive;
 const next={
  collect:()=>[q.cache,'Забери припасы'],
  construct:()=>['home','Построй нужное здание в замке'],
  recruit:()=>['home','Найми нужный отряд в замке'],
  arsenal:()=>['home','Построй кузницу и набери отряды'],
  visit:()=>[q.site,'Посети указанное место'],
  skirmish:()=>['camp','Одолей дозор'],
  siege:()=>['keep','Доберись до вражеской крепости'],
  race:()=>q.requiresCamp&&!o.camp?['camp','Сначала обеспечь переправу']:['keep','Успей к крепости до срока'],
  patrol:()=>!o.tower?['tower','Осмотри дозорную башню']:!s.shrine?['shrine','Посети монолит']:['port','Разведай причал'],
  muster:()=>!o.wood?['wood','Займи лесопилку']:['home','Вернись в замок и построй стрельбище'],
  riders:()=>unitGroupCount(s.army,'rider')>=q.riders?['tower','Приведи всадников к башне']:['home','Найми всадников в замке'],
  spell:()=>!s.shrine?['shrine','Выучи «Блик» у монолита']:q.requiresCamp&&!o.camp?['camp','Возьми заставу']:['keep','Примени «Блик» при штурме'],
  relief:()=>!o.camp?['camp','Освободи заставу']:['home','Вернись с вестями в замок'],
  frontier:()=>!o.wood?['wood','Возьми лесопилку']:['camp','Займи заставу и удержи оба места'],
  warfund:()=>!o.camp?['camp','Возьми заставу']:s.gold<q.amount?[null,'Дополни казну: нужно ещё '+(q.amount-s.gold)+' золота']:['home','Доставь золото в замок'],
  tribute:()=>s.gold<q.amount?[null,'Собери ещё '+(q.amount-s.gold)+' золота']:['home','Доставь золото в замок'],
  escort:()=>!o.camp?['camp','Разбей дозор на пути обоза']:!c.port?['port','Забери припасы на причале']:['home','Вернись с припасами'],
  convoy:()=>!o.camp?['camp','Разбей дозор на пути обоза']:!c.port?['port','Забери припасы на причале']:['home','Вернись с припасами до срока'],
  hold:()=>atHome?[null,'Удерживай замок: подготовь гарнизон и завершай ходы']:['home','Возвращайся оборонять замок'],
  charter:()=>!o.tower?['tower','Осмотри башню']:!s.shrine?['shrine','Посети монолит']:['home','Вернись в замок'],
  supply:()=>!o.wood?['wood','Займи лесопилку']:!c.port?['port','Забери припасы на причале']:s.wood<q.amount?[null,'Нужно ещё '+(q.amount-s.wood)+' дерева']:['home','Привези дерево в замок'],
  threefold:()=>!o.wood?['wood','Займи лесопилку']:!o.camp?['camp','Возьми заставу']:['keep','Теперь возьми крепость'],
  'grand-march':()=>!o.camp&&s.day<=3&&!c.chest?['chest','Начни с сундука у замка: золото на найм или опыт герою']:
   !o.camp&&!o.wood?['wood','Займи лесопилку для строительства']:
   !o.camp&&(!s.town?.built.range||!unitGroupCount(s.army,'bow'))?['home',s.faction&&s.faction!=='knight'?'Открой найм: '+kingdom(s.faction).dwellings[1]:'Построй стрельбище и найми лучников перед переправой']:
   !o.camp?['camp','Перейди реку и победи охрану заставы']:
   !o.keep?['keep','Доберись до восточной крепости']:['rival','Найди оставшегося вражеского героя'],
  duelkeep:()=>!o.keep?['keep','Возьми крепость']:['rival','Найди вражеского героя'],
  hunt:()=>['rival','Найди вражеского героя'],
  wardspell:()=>!o.tower?['tower','Забери артефакт у башни']:!s.shrine?['shrine','Выучи «Блик»']:['keep','Примени «Блик» при штурме'],
  armistice:()=>!o.camp?['camp','Возьми заставу']:anyRival?['rival','Разбей вражеского героя']:['home','Вернись в замок'],
  oaths:()=>!o.wood?['wood','Займи лесопилку']:!o.camp?['camp','Возьми заставу']:!o.keep?['keep','Возьми крепость']:['rival','Разбей вражеского героя'],
  onboarding:()=>!c.chest?['chest','Найди сундук рядом с замком']:['home','Вернись в замок'],
 }[q.id];
 return next?.()??[null,q.label??'Исследуй дорогу от замка'];
}
export function compass(from,to){
 const x=to.x-from.x,y=to.y-from.y;
 if(!x&&!y)return 'здесь';
 const h=Math.abs(x)>=Math.abs(y)*.6&&x?(x>0?'восток':'запад'):'';
 const v=Math.abs(y)>=Math.abs(x)*.6&&y?(y>0?'юг':'север'):'';
 return [v,h].filter(Boolean).join('о-');
}
export function surveyedWaypoint({hero,target,path,known,isBridge}){
 if(!path?.length)return null;
 const visible=[];
 for(const cell of path){if(!known(cell))break;visible.push(cell)}
 if(!visible.length)return null;
 const p=visible.at(-1);
 if(p.x===target.x&&p.y===target.y)return target;
 const crossing=visible.slice().reverse().find(isBridge);
 return crossing&&visible.indexOf(crossing)>=visible.length-3?{...crossing,name:'Переправа'}:{...p,name:'Край разведанной земли'};
}
export function visitResult(s,m,before,ground){
 if(!m.hint&&ground==='bridge')return ['Переправа','Мост пройден. Здесь нет отдельной награды: дорога ведёт на другой берег.'];
 if(m.artifact||m.obelisk)return [m.name,s.log];
 if(m.magicWell)return [m.name,s.log];
 if(m.scout)return [m.name,before.visited?'Эта башня уже открыла окрестности.':s.log];
 if(m.id==='tower')return [m.name,before.attack?'Янтарный перстень уже у героя.':before.ownedTower?'Перстень уже забрал другой герой.':'Найден Янтарный перстень: +1 к атаке отрядов. Он уже у героя.'];
 if(m.id==='wood')return [m.name,before.ownedWood?'Лесопилка уже твоя и даёт +2 дерева каждое утро.':'Лесопилка твоя: +2 дерева сейчас и ещё +2 каждое утро.'];
 if(m.id==='shrine')return [m.name,before.shrine?'Заклинание «Блик» уже в книге героя.':'Герой выучил «Блик». Его можно применить один раз за бой.'];
 if(m.training)return [m.name,before.visited?'Герой уже получил здесь опыт.':'+ '+m.training+' опыта герою.'];
 if(m.id==='port')return [m.name,before.visited?'Припасы здесь уже забраны.':'Ты забрал припасы с причала.'];
 if(m.strategic)return [m.name,s.log];
 if(m.resource==='crystal')return [m.name,before.visited?'Бонус этого источника уже получен.':s.log+' Источник остаётся на карте.'];
 if(m.shelter&&before.visited)return [m.name,'Припасы здесь уже забраны.'];
 if(m.resource&&!before.visited)return [m.name,s.log];
 return null;
}
