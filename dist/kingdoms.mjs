import {factions} from './troop-reference.mjs?v=41';
const slots=['ward','bow','pike','sword','rider','paladin'];
const rankSpeed={VERYSLOW:2,SLOW:2,AVERAGE:3,FAST:4,VERYFAST:5,ULTRAFAST:6};
const fly=new Set(['SPRITE','PHOENIX','GARGOYLE','GRIFFIN','GREEN_DRAGON','ROC','VAMPIRE','BONE_DRAGON']);
const noRetaliation=new Set(['SPRITE','VAMPIRE','HYDRA']);
const roles={
 knight:['Рыцарский замок','Янтарный замок','Быстрый найм пехоты и стрелков. Позднее — кавалерия и паладины.','#bd8f60','♜',['Хижина','Стрельбище','Кузница','Оружейная','Арена','Собор']],
 barbarian:['Замок варвара','Крепость Красного Кряжа','Недорогие гоблины, быстрые волки и метательные отряды.','#b86c45','⚒',['Хижина гоблинов','Башня орков','Волчий загон','Форт огров','Мост троллей','Пещера циклопа']],
 sorceress:['Замок волшебницы','Зелёные Чертоги','Феи обходят препятствия, за гномами ведут огонь эльфы и друиды.','#80ad83','❧',['Дерево фей','Дом гномов','Мастерская эльфов','Круг друидов','Поляна единорогов','Красная башня']],
 wizard:['Замок мага','Серебряная Цитадель','Подвижные кабаны, крепкие големы и дальний удар магов.','#95b7d1','✦',['Лачуга полуросликов','Загон кабанов','Литейная','Гнездо Рух','Башня магов','Дворец великанов']],
 warlock:['Замок чернокнижника','Цитадель Чёрных скал','Много летающих отрядов. Сильнейший, но дорогой боец — дракон.','#a5a377','♞',['Пещера кентавров','Башня горгулий','Гнездо грифонов','Лабиринт','Болото гидры','Пещера дракона']],
 necromancer:['Замок некроманта','Сумрачный Некрополь','Скелеты и мумии держат строй. Вампиры атакуют без ответного удара.','#a1a48d','☾',['Кладбище','Склеп зомби','Пирамида мумий','Особняк вампиров','Мавзолей личей','Свод костяного дракона']]
};
const order=['knight','sorceress','wizard','warlock','barbarian','necromancer'];
const arts={
 barbarian:['goblin','orc','wolf','ogre','troll','cyclops'],
 sorceress:['sprite','dwarf','elf','druid','unicorn','phoenix'],
 wizard:['halfling','boar','golem','roc','mage','giant'],
 warlock:['centaur','gargoyle','griffin','minotaur','hydra','dragon'],
 necromancer:['skeleton','zombie','mummy','vampire','lich','bone-dragon'],
};
export const KINGDOMS=Object.fromEntries(order.map(id=>{
 const [label,castle,summary,color,crest,dwellings]=roles[id];
 const source=factions.find(f=>f.key===id);
 const units=Object.fromEntries(source.tiers.map((line,i)=>{
  const mapRank=(record,grade)=>{
   const [type,name,,portrait,,,damage,hp,growth,cost,speed,shots]=record;
   return {type,name,portrait,hp,damage:Math.max(1,Math.round((damage[0]+damage[1])/2)),growth,grade,line:slots[i],
    speed:rankSpeed[speed],range:shots?5:1,price:cost.gold,flight:fly.has(type)||/(GREEN|RED|BLACK)_DRAGON|VAMPIRE/.test(type),
    noRetaliation:noRetaliation.has(type)||type==='VAMPIRE_LORD',art:arts[id]?.[i]};
  };
  return [slots[i],{...mapRank(line[0],1),variants:line.slice(1).map((r,j)=>mapRank(r,j+2))}];
 }));
 return [id,{id,label,castle,summary,color,crest,dwellings,units}];
}));
export const kingdom=id=>Object.hasOwn(KINGDOMS,id)?KINGDOMS[id]:KINGDOMS.knight;
export const kingdomScenario=id=>kingdom(id).id==='knight'?'grand-march':'grand-march-'+kingdom(id).id;
const foes={knight:'necromancer',necromancer:'knight',sorceress:'warlock',warlock:'sorceress',wizard:'barbarian',barbarian:'wizard'};
const enemySlots={knight:['ward','bow','pike'],barbarian:['ward','bow','pike'],sorceress:['ward','pike','bow'],
 wizard:['ward','sword','pike'],warlock:['ward','bow','pike'],necromancer:['ward','bow','sword']};
const enemyOrder={knight:['range','hall','yard'],barbarian:['range','yard','hall'],sorceress:['yard','range','hall'],
 wizard:['hall','range','yard'],warlock:['yard','hall','range'],necromancer:['range','yard','hall']};
export function nemesisProfile(id){
 const faction=foes[kingdom(id).id];
 return {faction,slots:enemySlots[faction],order:enemyOrder[faction],units:enemySlots[faction].map(k=>kingdom(faction).units[k])};
}
export const KINGDOM_DIFFICULTY=[
 {grace:6,fortune:550,ward:6,reserve:.35,cap:4,blurb:'Больше стартовых денег и пять дней на подготовку. Соперник медленно строится и нанимает.'},
 {grace:5,fortune:250,ward:3,reserve:.55,cap:5,blurb:'Четыре дня на подготовку. Компьютер нанимает активнее, но сражается проще.'},
 {grace:4,fortune:0,ward:0,reserve:1,cap:8,blurb:'Три дня на подготовку. Соперник развивает замок, пополняет войско и идёт за замеченным героем.'},
 {grace:3,fortune:-150,ward:-2,reserve:1.15,cap:10,blurb:'Два дня перед вылазками. Соперник раньше строится, оценивает силы и возвращается за пополнением.'},
 {grace:2,fortune:-300,ward:-3,reserve:1.4,cap:13,blurb:'Один день перед вылазками. Компьютер быстрее нанимает, собирает видимые ресурсы и ищет сильный ответ в бою.'},
];
