import {RELICS,relicText} from './relics.mjs?v=111';
import {placeRoadParties} from './road-diplomacy.mjs?v=111';
import {KINGDOMS,kingdom} from './kingdoms.mjs?v=81';
import {addNearbyLoot,addStarterJourney} from './nearby-loot.mjs?v=111';
import {campaignChapters} from './campaign-chapters.mjs?v=41';
const mk=(id,x,y,name,hint,icon)=>({id,x,y,name,hint,icon});
const old=[
 mk('home',3,11,'Янтарный замок','Набрать войско и построить конюшню','castle'),
 mk('wood',5,7,'Сосновая лесопилка','Даёт 2 дерева каждое утро','wood'),
 mk('chest',6,12,'Сундук с золотом','Здесь спрятано 140 золотых','chest'),
 mk('tower',9,4,'Сторожевая башня','Занять высоту. Экипировка: +1 к атаке','tower'),
 mk('camp',15,10,'Брод у мельницы','Отряд налётчиков охраняет южную дорогу','camp'),
 mk('shrine',18,5,'Янтарный камень','При касании герой выучит «Блик»','shrine'),
 mk('keep',21,3,'Крепость Серый Зуб','Захватить крепость, чтобы выиграть','keep')
];
const rename=(from,entries)=>from.map((m,i)=>({...m,x:entries[i][0],y:entries[i][1],name:entries[i][2]??m.name}));
export const MAPS={
 coast:{title:'Соль и золото',goal:'Медный Мыс',land:'Ветровое побережье',look:'coast',description:'Два пути к крепости: северная переправа через сухие холмы и южная дорога вдоль бухты.',landmarks:rename(old,[[4,10],[3,5,'Лесопилка Чайки'],[7,12,'Сундук с золотом'],[9,3,'Дозор на утёсе'],[15,10,'Пикет в Солёной бухте'],[17,6,'Медный обелиск'],[21,4,'Крепость Медный Мыс']]),river:[12,12,11,11,10,10,10,11,11,12,12,12,13,13,14,14],bridges:[4,10],water:(x,y)=>y>=7&&x>=Math.max(17,24-(y-7)*.85+Math.sin(y*1.12)*1.05)||((x-15.1)**2/4+(y-1.8)**2/1.6<1),rocks:(x,y)=>((x-5)**2/7+(y-1.2)**2/2<1)||((x-19.5)**2/5+(y-1.2)**2/2<1)||(x<2&&y>11),pines:(x,y)=>((x-3.6)**2/10+(y-4.2)**2/9<1)||((x-14.8)**2/4+(y-6.5)**2/7<1)||((x-19.5)**2/3+(y-4)**2/2<1),earth:(x,y)=>x<8&&y>8||Math.sin(x*.62+y*.72)>0.43},
 snow:{title:'Седой перевал',goal:'Инейный Караул',land:'Седые хребты',look:'snow',description:'На севере путь вдоль крепостных застав, на юге обход по еловой долине мимо замёрзшего озера.',landmarks:rename(old,[[2,11],[4,5,'Лесопилка в ельнике'],[6,12,'Сундук под снегом'],[8,4,'Башня Воронова Стога'],[14,10,'Дозор на Ледяном мосту'],[17,6,'Голубой монолит'],[20,3,'Крепость Инейный Караул']]),river:[10,10,11,11,11,11,12,12,12,12,11,11,11,10,10,10],bridges:[5,10],water:(x,y)=>((x-17)**2/8+(y-12)**2/4<1)||((x-6)**2/3+(y-0.8)**2/1.8<1),rocks:(x,y)=>((x-3.7)**2/7+(y-1.5)**2/3.4<1)||((x-15)**2/12+(y-1)**2/3<1)||((x-21.2)**2/3+(y-9.6)**2/7<1)||(x>21&&y<6),pines:(x,y)=>((x-5)**2/11+(y-7.8)**2/6.5<1)||((x-17.4)**2/13+(y-6.6)**2/5<1)||((x-7.6)**2/9+(y-14)**2/2.8<1),earth:(x,y)=>y>10.3+2.15*Math.sin(x*.36)||y>5.6&&x<3.1+Math.sin(y*.85)*1.1},
 amber:{title:'Серый Зуб',goal:'Серый Зуб',land:'Янтарная марка',look:'amber',description:'Собери отряд в Янтарном замке и возьми крепость за рекой. Северный путь идёт через башню, южный — через охраняемый брод.',landmarks:old,bridges:[6,11],water:(x,y)=>(x-20)**2+(y-12)**2<9||((x-13)**2/2+(y-3)**2)<2.1,rocks:(x,y)=>(x-3)**2+(y-2)**2<13||((x-17)**2/2+(y-1)**2)<7||(x===23&&y<=8),pines:(x,y)=>((x-4)**2+(y-5)**2<10)||((x-16)**2+(y-13)**2<8),earth:()=>false},
};
export const DEFAULT_SCENARIO='knight';

const stores={
 coast:[[2,8,'Склад у мыса','wood',2],[6,6,'Солёная жила','gold',55],[8,9,'Торговый обоз','gold',65],[14,4,'Старый причал','wood',2],[17,7,'Клад ныряльщика','gold',80],[19,5,'Береговой лагерь','gold',50]],
 snow:[[3,8,'Вязанка в снегу','wood',2],[6,3,'Застава в ельнике','gold',55],[8,10,'Зимний обоз','gold',65],[13,4,'Клад под скалой','gold',60],[16,8,'Поленница у тракта','wood',2],[19,5,'Запас дозорных','gold',55]],
};
for(const [id,items] of Object.entries(stores)){
 MAPS[id].landmarks.push(...items.map(([x,y,name,resource,value],i)=>({...mk('cache-'+i,x,y,name,'Разовая находка',resource==='wood'?'logs':'coins'),resource,value})));
}

// New slot: leave the legacy campaign maps and their saves intact.
MAPS.knight={...MAPS.coast,classic:true,title:'Рыцарский рубеж',challenge:{id:'siege',label:'Разбей гарнизон и возьми Медный Мыс',regionIndex:0},description:'Классический ход: тракт экономит очки пути. Построй колодец или стрельбище, затем выведи героя к лесопилке и через реку к крепости.',
 landmarks:MAPS.coast.landmarks.map(m=>m.id==='home'?{...m,hint:'Выбрать постройку и пополнить гарнизон'}:m.id==='chest'?{...m,name:'Сундук с сокровищами',hint:'Выбор: золото или опыт герою'}:m)};

// One self-contained experiment; none of the 150 maps or 80 chapters is changed.
MAPS['living-road']={...MAPS.knight,id:'living-road',title:'Обоз на старом тракте',livingRoad:true,
 description:'Обоз меняет стоянку каждое утро и уйдёт на пятый день. Догони его по карте: возьми 600 золотых для найма или отдай груз плотникам, чтобы открыть Старый брод для обеих армий. Главная цель прежняя: взять Медный Мыс.',
 landmarks:MAPS.knight.landmarks.map(m=>m.id==='cache-2'?{...m,name:'Придорожный тайник'}:{...m})};

// Isolated onboarding; it is not one of the scored 80 campaign chapters.
MAPS['first-steps']={...MAPS.knight,id:'first-steps',title:'Первые шаги',peaceful:true,
 description:'Познакомься с героем, возьми сундук, загляни в замок и заверши день. Без соперника и лимита времени.',
 landmarks:MAPS.knight.landmarks.map(m=>m.id==='chest'?{...m,name:'Сундук с золотом',hint:'Разовая находка: 140 золотых'}:{...m}),challenge:{id:'onboarding',label:'Познакомься с управлением',regionIndex:0}};

for(const id of ['amber','coast','snow','knight','living-road'])addStarterJourney(MAPS[id]);

export const CONTRACTS=[
 {id:'siege',label:'Осада',rule:'Победа: взять крепость. Её гарнизон крепнет каждую неделю.'},
 {id:'race',label:'Наперегонки',rule:'Взять крепость к указанному дню включительно. После срока партия проиграна.'},
 {id:'patrol',label:'Разведка',rule:'Найти башню, монолит и причал. Штурмовать крепость не нужно.'},
 {id:'relief',label:'Освободить заставу',rule:'Разбить отряд на заставе и вернуться в замок. Безопасный путь домой тоже важен.'},
 {id:'tribute',label:'Казна',rule:'Привезти в замок указанную сумму золотом. Доход казны меньше обычного.'},
 {id:'frontier',label:'Захват рубежа',rule:'Владеть лесопилкой и заставой одновременно. Вражеский герой может отобрать их обратно.'},
 {id:'hold',label:'Оборона',rule:'Удержать свой замок до указанного дня. Вражеский герой идёт к воротам.'},
 {id:'riders',label:'Конный полк',rule:'Построить конюшню, нанять всадников и привести их к дозорной башне.'},
 {id:'hunt',label:'Охота за героем',rule:'Найти и разбить вражеского героя. Крепость не является целью.'},
 {id:'spell',label:'Сила монолита',rule:'Выучить «Блик» и применить его в победном бою у крепости.'}
];
export const REGIONS=[
 ['Кедровый берег','coast','Открытая дорога вдоль воды соединяет южные рынки.',4,11,1],
 ['Пояс инея','snow','Северное озеро оставляет узкий проход между скалами.',3,8,2],
 ['Гранитные ворота','amber','Перевалы выводят к центральной переправе.',6,11,3],
 ['Медная бухта','coast','Южный берег разрезан двумя глубокими заливами.',5,12,4],
 ['Вороньи высоты','snow','Обе переправы на севере; северный путь спорят оба героя.',3,7,5],
 ['Синий тракт','amber','Один нижний мост проходит мимо богатого обоза.',7,12,6],
 ['Солёные острова','coast','Озёра подходят с двух сторон; награды на дальнем берегу.',5,9,7],
 ['Снежная чаша','snow','Горная дуга защищает замок, но удлиняет вылазки.',4,12,8],
 ['Бархатный лес','amber','Густой лес окружает башню и скрывает подход к монолиту.',6,10,9],
 ['Дальний мыс','coast','Дальний замок и сдвинутая на восток река требуют длинных переходов.',8,12,10],
 ['Ивовая топь','coast','Северный разлив и крупное южное озеро разделяют дорогу на короткие вылазки.',4,12,11],
 ['Зуб зимы','snow','Переправы близко друг к другу: оба героя могут быстро сменить направление.',5,8,12],
 ['Рыжие кряжи','amber','Один мост далеко на юге, второй — у северного края области.',2,13,13],
 ['Три бухты','coast','Узкие дороги между водой и скалами ведут к восточной крепости.',5,10,14],
 ['Высокая застава','snow','Южные мосты отдают весь север реки дозорным и разведчикам.',8,13,15],
];
const rng=s=>()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296;
for(const [ri,[region,look,feature,b1,b2,h]] of REGIONS.entries()){
 for(const [ci,contract] of CONTRACTS.entries()){
  const id='c-'+(ri*10+ci+1), rand=rng(4999+(ri*10+ci)*29921), bridges=[b1,b2];
  const river=Array.from({length:16},(_,y)=>Math.round(11+(h===10?2:0)+Math.sin(y*.39+h*.71+ci*.19)*1.8+Math.cos(y*.26+h)*.85));
  const occupied=new Set(), landmarks=[];
  const bounds=(x,y)=>x>=1&&x<=22&&y>=1&&y<=14;
  const l1={x:5+ri%3,y:2+ri%4,rx:1.80+ci%3*.46,ry:1.45+ri%2*.3};
  const l2={x:17+ri%4,y:11+(ri%3),rx:1.6+ri%3*.39,ry:1.6+ci%3*.28};
  const ellipse=(x,y,o)=>((x-o.x)/o.rx)**2+((y-o.y)/o.ry)**2<1;
  const l3=ri===13?{x:2.5,y:12,rx:1.5,ry:2.7}:null;
  const water=(x,y)=>ellipse(x,y,l1)||(look!=='amber'&&ellipse(x,y,l2))||(l3&&ellipse(x,y,l3));
  const rocks=(x,y)=>((x-(20+ri%3))/2.5)**2+((y-(2+ri%3))/2.2)**2<1;
  const pines=(x,y)=>Math.sin(x*.55+ri)+Math.cos(y*.72-ci*.25)+Math.sin(x*.26+y*.42+h)>.83;
  const spot=(x,y,east)=>{
   const opts=[];
   for(let yy=1;yy<=14;yy++)for(let xx=1;xx<=22;xx++){
    if(!bounds(xx,yy)||rocks(xx,yy)||water(xx,yy)||Math.abs(xx-river[yy])<2||(xx>river[yy])!==east||occupied.has(xx+','+yy))continue;
    opts.push([xx,yy,Math.abs(x-xx)+Math.abs(y-yy)+rand()*.78]);
   }
   const [a,b]=opts.sort((m,n)=>m[2]-n[2])[0];occupied.add(a+','+b);return [a,b];
  };
  const loc=(key,x,y,east,name,hint,icon,ext={})=>{
   const [a,b]=spot(x,y,east);landmarks.push({...mk(key,a,b,name,hint,icon),...ext});
  };
  const homeX=2+ri%4, homeY=9+ci%5, keepX=20+(ri+ci)%3, keepY=3+(ci*2+ri)%6;
  loc('home',homeX,homeY,false,'Янтарный замок','Найм и гарнизон','castle');
  loc('wood',3+ci%5,5+ri%6,false,'Лесопилка','Дерево и ежедневный доход','wood');
  loc('chest',5+ri%3,12-ci%4,false,'Сундук с сокровищами','Выбор: золото или опыт герою','chest');
  loc('tower',8+(ci%3),2+(ci+ri)%6,false,'Дозорная башня','Янтарный перстень: +1 к атаке','tower');
  loc('camp',river[b2]+3,b2,true,'Пограничная застава','Бой за заставу','camp');
  loc('shrine',16+ci%4,3+(ri+ci)%6,true,'Монолит','Изучить заклинание «Блик»','shrine');
  loc('keep',keepX,keepY,true,'Крепость противника','Вражеский гарнизон','keep');
  loc('port',18+ci%4,b1+2,true,'Старый причал','Разведка и 60 золотых','coins',{resource:'gold',value:60});
  const cacheNames=['Купеческий обоз','Склад у тракта','Шахтный отвал','Припасы под скалой','Лесной склад','Тайник дозорных','Старое кострище','Запас на переправе'];
  for(let j=0;j<cacheNames.length;j++){
   const timber=j%3===1;
   loc('cache-'+j,2+Math.floor(rand()*20),2+Math.floor(rand()*12),j>=4,cacheNames[j],timber?'Разовая находка: дерево':'Разовая находка: золото',timber?'logs':'coins',{resource:timber?'wood':'gold',value:timber?2+j%2:45+(j+ci+ri)%7*10});
  }
  const limit=ci===1?9+ri%4:ci===6?7+ri%3:null;
  const amount=ci===4?610+ri*35:null, riders=ci===7?2+ri%2:null;
  const twist=ci===1?'Срок: до дня '+limit+'.':ci===6?'Удержи замок до дня '+limit+'.':ci===4?'Сумма: '+amount+' золотых.':ci===7?'К башне нужно привести '+riders+(riders===2?' всадников.':' всадников.'):'Переправы на '+b1+'-й и '+b2+'-й линиях от верхнего края.';
  MAPS[id]={id,region,look,title:region+' · '+contract.label,goal:contract.label,land:region,description:feature+' '+contract.rule+' '+twist,
   challenge:{...contract,limit,amount,riders,regionIndex:ri},landmarks,river,bridges,water,rocks,pines,earth:(x,y)=>Math.sin(x*.55+y*.49+h)+Math.cos(y*.46-ci*.7)>.46};
 }
}

// Compact catalog definitions remain available for pre-existing saves and story chapters.
// Give each quadrant a reason to leave the main road on the larger maps.
function addFarCountry(map){
 const {width:w,height:h}=map, tone=map.challenge.regionIndex??0;
 const sites=[
  ['far-north-wood',.22,.22,false,'Лесной склад у северной дороги','logs','wood',5],
  ['far-south-ore',.28,.77,false,'Рудная жила у южного тракта','ore','ore',5],
  ['far-east-gold',.76,.23,true,'Дальняя торговая стоянка','coins','gold',220],
  ['far-south-crystal',.73,.71,true,'Кристальный источник в долине','crystal','crystal',4],
  ['far-border-purse',.39,.48,false,'Кошель у переправы','coins','gold',130],
  ['far-eastern-timber',.77,.43,true,'Запас дерева у старой дороги','logs','wood',4],
 ];
 if(w>=100)sites.push(
  ['far-west-border-cache',.14,.53,false,'Припасы лесных дозорных','logs','wood',5],
  ['far-northern-crag',.37,.13,false,'Руда у дальнего перевала','ore','ore',6],
  ['far-east-ridge-cache',.87,.49,true,'Сундук у восточных скал','chest','gold',290],
  ['far-southern-farm-cache',.8,.85,true,'Золото у покинутого хутора','coins','gold',260],
 );
 if(w>=140)sites.push(
  ['far-north-east-cache',.85,.11,true,'Кристальный источник у северных скал','crystal','crystal',5],
  ['far-deep-west-cache',.08,.81,false,'Припасы на опушке','logs','wood',6],
  ['far-south-delta-cache',.36,.92,false,'Золото у речной излучины','coins','gold',270],
  ['far-cold-estate-cache',.9,.63,true,'Склад руды у студёного озера','ore','ore',7],
 );
 for(const [id,px,py,east,name,icon,resource,value] of sites){
  const x0=Math.round(px*w)+tone%4-2,y0=Math.round(py*h)+(tone%5)-2;
  const candidates=[];
  for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
   const x=x0+dx,y=y0+dy;
   if(x<2||x>w-3||y<2||y>h-3||(x>map.river[y])!==east||Math.abs(x-map.river[y])<2||
    map.water(x,y)||map.rocks(x,y)||map.landmarks.some(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<3))continue;
   candidates.push({x,y,d:Math.abs(dx)+Math.abs(dy)});
  }
  const p=candidates.sort((a,b)=>a.d-b.d)[0];
  if(!p)continue;
  map.landmarks.push({id,x:p.x,y:p.y,name,icon,resource,value,
   hint:'+'+value+' '+({gold:'золотых',wood:'дерева',ore:'руды',crystal:'кристалла'}[resource])});
 }
}
function addSharedSites(map){
 const w=map.width,h=map.height,home=map.landmarks[0],keep=map.landmarks[6];
 for(const [bank,base,dir] of [['west',home,1],['east',keep,-1]]){
  for(const [role,dy,ideal,label,icon] of [
   ['spring',-1,3,'Родник путников','spring-site'],
   ['mine',1,5,'Золотой прииск','gold-mine'],
   ['camp',0,4,'Дорожные припасы','shelter'],
  ]){
   const starts=[[base.x,base.y,0]],seen=new Set([base.y*w+base.x]),spots=[];
   for(let i=0;i<starts.length;i++){
    const [x,y,d]=starts[i],near=map.landmarks.some(m=>Math.max(Math.abs(m.x-x),Math.abs(m.y-y))<2);
    if(d>=2&&d<=7&&!near&&x>0&&y>0&&x<w-1&&y<h-1)spots.push({x,y,d});
    if(d>=7)continue;
    for(const [dx,dyy] of [[0,1],[0,-1],[1,0],[-1,0]]){
     const X=x+dx,Y=y+dyy,key=Y*w+X;
     if(X<=0||Y<=0||X>=w-1||Y>=h-1||seen.has(key)||Math.abs(X-map.river[Y])<2||
        (X>map.river[Y])!==(bank==='east')||map.water(X,Y)||map.rocks(X,Y)||map.landmarks.some(m=>m.x===X&&m.y===Y&&(m.neutral||m.id==='camp')))continue;
     seen.add(key);starts.push([X,Y,d+1]);
    }
   }
   const quality=p=>Math.abs(p.d-ideal)*2+(dy&&(p.y-base.y)*dy<=0?1.4:0)+
    ((p.x-base.x)*dir<0?.5:0)+(map.pines(p.x,p.y)?.45:0)+(p.x*11+p.y*7)%13*.015;
   const p=spots.sort((a,b)=>quality(a)-quality(b))[0];
   if(!p)continue;
   const site={id:'shared-'+bank+'-'+role,x:p.x,y:p.y,name:label,icon};
   if(role==='spring')Object.assign(site,{strategic:'spring',value:300,hint:'Следующий день: +300 очков движения. Бонус не складывается.'});
   if(role==='mine')Object.assign(site,{strategic:'mine',value:100,hint:'Владельцу +100 золотых в день. Соперник может перехватить.'});
   if(role==='camp')Object.assign(site,{resource:'gold',value:120,shelter:true,sharedCamp:true,hint:'Разовые припасы: 120 золотых. Забирает тот, кто пришёл первым.'});
   map.landmarks.push(site);
  }
 }
}
// Three directions from each castle: develop, take treasure, or risk an optional fight.
function addOutlyingEncounters(map,grand){
 const w=map.width,h=map.height;
 for(const [side,home] of [['west',map.landmarks[0]],['east',map.landmarks[6]]]){
  const east=side==='east', steps=[{x:home.x,y:home.y,d:0}], seen=new Set([home.y*w+home.x]);
  const excluded=new Set(map.landmarks.filter(m=>m.neutral||m.id==='camp').map(m=>m.y*w+m.x));
  for(let i=0;i<steps.length;i++){
   const {x,y,d}=steps[i];if(d===16)continue;
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const X=x+dx,Y=y+dy,k=Y*w+X;
    if(X<1||X>=w-1||Y<1||Y>=h-1||seen.has(k)||excluded.has(k)||
       (X>map.river[Y])!==east||Math.abs(X-map.river[Y])<2||map.water(X,Y)||map.rocks(X,Y))continue;
    seen.add(k);steps.push({x:X,y:Y,d:d+1});
   }
  }
  const options=[
   [8,-1,{id:'practice',name:'Камень ветеранов',icon:'shrine',training:180,hint:'+180 опыта герою, один раз.'}],
   [11,1,{id:'treasure',name:'Забытый клад',icon:'chest',resource:'gold',value:230,hint:'Золото или опыт, на выбор.'}],
   ...(!grand?[[13,0,{id:'watch',name:'Дозор у старой дороги',icon:'road-watch',units:[['raider',13],['slinger',4]],neutral:true,loot:260,hint:'Обойди дозор или рискни сразиться за 260 золотых.'}]]:[]),
  ];
  for(const [distance,dir,site] of options){
   const score=p=>Math.abs(p.d-distance)*2+(dir&&(p.y-home.y)*dir<2?2.7:0)+(map.pines(p.x,p.y)?.45:0)+(p.x*7+p.y*13)%17*.018;
   const p=steps.filter(p=>p.d>=6&&map.landmarks.every(m=>Math.max(Math.abs(m.x-p.x),Math.abs(m.y-p.y))>=2)).sort((a,b)=>score(a)-score(b))[0];
   if(p)map.landmarks.push({...site,x:p.x,y:p.y,id:'outer-'+side+'-'+site.id});
  }
 }
}
function dressCrossings(map){
 for(const [i,y] of map.bridges.entries())for(const dir of [-1,1]){
  const side=dir<0?'west':'east', bridgeX=map.river[y];
  const specs=[
   {id:'sign',name:'Указатель на мост',icon:'signpost',crossingSign:true,hint:'Показывает подход к мосту и путь на другой берег.'},
   i%2===0?{id:'outlook',name:'Башня разведчиков',icon:'tower',scout:9,hint:'Открывает окрестности, включая часть другого берега.'}:
    {id:'supplies',name:'Стоянка у переправы',icon:'shelter',resource:'gold',value:210,shelter:true,hint:'Припасы для войска: 210 золотых.'},
  ];
  for(const [j,site] of specs.entries()){
   const candidates=[];
   for(const [dx,dy] of j===0?[[3,0],[3,1],[3,-1],[2,0],[4,0]]:[[5,1],[4,2],[5,0],[4,-2],[3,2],[4,0],[2,0]]){
    const X=bridgeX+dir*dx,Y=y+dy;
    if(X<=0||X>=map.width-1||Y<=0||Y>=map.height-1||(X>map.river[Y])!==(dir>0)||Math.abs(X-map.river[Y])<2||
       map.landmarks.some(m=>m.x===X&&m.y===Y)||!(dy===0&&dx<=3)&&(map.water(X,Y)||map.rocks(X,Y)))continue;
    candidates.push({x:X,y:Y});
   }
   const spot=candidates[0];if(spot)map.landmarks.push({...site,...spot,id:'crossing-'+i+'-'+side+'-'+site.id});
  }
 }
}
// Give the large empty sectors their own destinations without cluttering the gates.
function populateFrontier(map){
 const {width:w,height:h}=map, spacing=w>=100?15:12;
 const access=new Uint8Array(w*h), frontier=[];
 const dry=(x,y)=>x>=1&&x<w-1&&y>=1&&y<h-1&&Math.abs(x-map.river[y])>1&&!map.water(x,y)&&!map.rocks(x,y);
 for(const [n,home] of [map.landmarks[0],map.landmarks[6]].entries()){
  const base=w*home.y+home.x;access[base]=n+1;frontier.push([home.x,home.y,n+1]);
 }
 for(let i=0;i<frontier.length;i++){
  const [x,y,bank]=frontier[i];
  for(const [X,Y] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
   const k=w*Y+X;
   if(!dry(X,Y)||access[k]||(X>map.river[Y])!==(bank===2))continue;
   access[k]=bank;frontier.push([X,Y,bank]);
  }
 }
 const options=[
  {name:'Старый торговый двор',icon:'shelter',resource:'gold',value:190,shelter:true,hint:'Караван оставил здесь 190 золотых.'},
  {name:'Камень странствующих рыцарей',icon:'shrine',training:175,hint:'За посещение герой получает 175 опыта.'},
  {name:'Лесная дозорная вышка',icon:'tower',scout:8,hint:'С вышки можно разведать окрестности.'},
  {name:'Родник у старого тракта',icon:'spring-site',strategic:'spring',value:300,hint:'На следующий день даёт +300 очков движения.'},
  {name:'Забытая казна',icon:'chest',resource:'gold',value:240,hint:'Золото или опыт герою на выбор.'},
  {name:'Капище с кристаллами',icon:'crystal',resource:'crystal',value:3,hint:'Один раз даёт 3 кристалла, остаётся на карте.'},
  {name:'Дозор на заброшенном тракте',icon:'road-watch',neutral:true,units:[['raider',16],['slinger',5]],loot:380,hint:'Можно обойти или сразиться за 380 золотых.'},
 ];
 const seed=(map.challenge.regionIndex??0)*29+(Number(map.id.slice(2))||0), placed=[];
 for(let gy=0;gy<h;gy+=spacing)for(let gx=0;gx<w;gx+=spacing){
  const row=gy/spacing,col=gx/spacing, order=(col*11+row*13+seed)%options.length;
  const spec=map.peaceful&&options[order].neutral?options[0]:options[order];let best=null, bestScore=Infinity;
  const cx=gx+spacing/2,cy=gy+spacing/2;
  if(map.landmarks.some(a=>Math.max(Math.abs(a.x-cx),Math.abs(a.y-cy))<spacing*.46))continue;
  for(let y=gy+1;y<Math.min(h-1,gy+spacing);y++)for(let x=gx+1;x<Math.min(w-1,gx+spacing);x++){
   if(!access[y*w+x]||map.landmarks.some(a=>Math.max(Math.abs(a.x-x),Math.abs(a.y-y))<6))continue;
   if(spec.neutral&&[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>!dry(a,b)))continue;
   const score=Math.abs(x-cx)+Math.abs(y-cy)+(map.pines(x,y)?.6:0)+((x*11+y*7+seed)%13)*.024;
   if(score<bestScore){bestScore=score;best={x,y}}
  }
  if(best){const site={...spec,...best,id:'frontier-'+row+'-'+col};map.landmarks.push(site);placed.push(site);}
 }
 for(const bank of map.peaceful?[]:[1,2]){
  const here=placed.filter(p=>access[p.y*w+p.x]===bank);
  if(here.some(p=>p.neutral))continue;
  const guard=here.filter(p=>!p.scout&&!p.training&&[[p.x-1,p.y],[p.x+1,p.y],[p.x,p.y-1],[p.x,p.y+1]].every(([x,y])=>dry(x,y))).at(-1);
  if(guard){for(const key of ['strategic','resource','value','shelter'])delete guard[key];Object.assign(guard,options.at(-1));}
 }
}
function placeWatchCompanies(map){
 const {width:w,height:h}=map;
 const walkable=(x,y,east)=>x>0&&y>0&&x<w-1&&y<h-1&&(x>map.river[y])===east&&
  Math.abs(x-map.river[y])>=2&&!map.water(x,y)&&!map.rocks(x,y);
 const keep=map.landmarks[6],home=map.landmarks[0];
 for(const [east,start] of [[false,home],[true,keep]]){
  const reachable=[{x:start.x,y:start.y,d:0}],seen=new Set([start.y*w+start.x]);
  for(let j=0;j<reachable.length;j++){
   const {x,y,d}=reachable[j];if(d>=24)continue;
   for(const [X,Y] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
    const k=Y*w+X;if(seen.has(k)||!walkable(X,Y,east))continue;
    seen.add(k);reachable.push({x:X,y:Y,d:d+1});
   }
  }
  const side=east?'east':'west',toward=east?-1:1;
  const rosters=map.look==='snow'
   ?[['Дозор у ельника',[['raider',5],['slinger',2]],90],['Северный караул',[['raider',10],['slinger',4]],160],['Стража перевала',[['guard',7],['slinger',5]],250]]
   :map.look==='coast'
   ?[['Дозор берега',[['raider',6],['slinger',2]],90],['Налётчики у тропы',[['raider',10],['slinger',4]],160],['Стража старой гавани',[['guard',7],['slinger',5]],250]]
   :[['Дорожный караул',[['raider',6],['slinger',2]],90],['Дозор у камней',[['raider',10],['slinger',4]],160],['Стража дальнего тракта',[['guard',7],['slinger',5]],250]];
  for(const [i,[name,units,loot]] of rosters.entries()){
   const distance=[5,11,18][i],dir=(i%2===0?1:-1)*(start.y<h/2?1:-1);
   const narrow=p=>[[p.x-1,p.y],[p.x+1,p.y],[p.x,p.y-1],[p.x,p.y+1]].every(([x,y])=>walkable(x,y,east));
   const score=p=>Math.abs(distance-p.d)*1.65+(dir*(p.y-start.y)<2?3:0)+(toward*(p.x-start.x)<0?2:0)
     +(map.pines(p.x,p.y)?.82:0)+(p.x*7+p.y*11)%13*.012;
   const pick=gap=>reachable.filter(p=>p.d>=4&&p.d<=distance+6&&narrow(p)&&map.landmarks.every(m=>{
    const near=Math.max(Math.abs(p.x-m.x),Math.abs(p.y-m.y));
    return near>=(m.neutral?Math.max(3,gap):gap);
   })).sort((a,b)=>score(a)-score(b))[0];
   const p=pick(3)??pick(2);if(!p)continue;
   map.landmarks.push({id:'company-'+side+'-'+i,x:p.x,y:p.y,name,units,loot,neutral:true,company:true,
    icon:'road-watch',hint:'Отряд можно обойти или сразиться за '+loot+' золотых.'});
  }
 }
}
function placeManaWells(map){
 for(const [side,b] of [['west',map.landmarks[0]],['east',map.landmarks[6]]]){
  const slots=[];
  for(let dx=-8;dx<=8;dx++)for(let dy=-8;dy<=8;dy++){
   const x=b.x+dx,y=b.y+dy,d=Math.abs(dx)+Math.abs(dy);
   if(d<4||d>9||x<2||y<2||x>=map.width-2||y>=map.height-2||(x>map.river[y])!==(side==='east')||
      Math.abs(x-map.river[y])<2||map.water(x,y)||map.rocks(x,y)||map.landmarks.some(m=>Math.max(Math.abs(x-m.x),Math.abs(y-m.y))<2))continue;
   slots.push({x,y,score:Math.abs(d-6)+(map.pines(x,y)?.75:0)});
  }
  const p=slots.sort((a,b)=>a.score-b.score)[0];
  if(p)map.landmarks.push({...p,id:'mana-well-'+side,name:'Колодец маны',icon:'magic-well',magicWell:true,hint:'Восстанавливает ману при посещении.'});
 }
}
function placeRelics(map){
 const {width:w,height:h}=map, seed=Array.from(map.id).reduce((n,x)=>n+x.codePointAt(0),0), reach=new Uint8Array(w*h), queue=[];
 const dry=(x,y)=>x>=2&&x<w-2&&y>=2&&y<h-2&&Math.abs(x-map.river[y])>=2&&!map.water(x,y)&&!map.rocks(x,y);
 for(const [i,home] of [map.landmarks[0],map.landmarks[6]].entries()){
  reach[home.y*w+home.x]=i+1;queue.push([home.x,home.y,i+1]);
 }
 for(let i=0;i<queue.length;i++){
  const [x,y,k]=queue[i];
  for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
   if(!dry(a,b)||reach[b*w+a]||(a>map.river[b])!==(k===2))continue;
   reach[b*w+a]=k;queue.push([a,b,k]);
  }
 }
 const find=(cx,cy,bank,min=2)=>{
  let best=null,score=Infinity;
  for(const [x,y,k] of queue){
   if(k!==bank)continue;
   const found=Math.abs(x-cx)+Math.abs(y-cy)+((13*x+7*y+seed)%19)*.013;
   if(found<score&&dry(x,y)&&!map.landmarks.some(m=>Math.max(Math.abs(m.x-x),Math.abs(m.y-y))<min)){score=found;best={x,y};}
  }
  return best;
 };
 const [home,keep]=[map.landmarks[0],map.landmarks[6]];
 for(const [kind,dx,dy,bank,base] of [['blade',8,-2,1,home],['tome',-7,-7,1,home],['shield',-8,5,2,keep],['lens',6,7,2,keep]]){
  const p=find(base.x+dx,base.y+dy,bank);
  if(p)map.landmarks.push({...p,id:'artifact-'+kind,artifact:kind,name:RELICS[kind].name,icon:'relic-token',hint:relicText(kind)+'.'});
 }
 const slots=[[.23,.22,1],[.74,.18,2],[.21,.52,1],[.79,.49,2],[.24,.82,1],[.77,.84,2]];
 for(const [i,[x,y,bank]] of slots.entries()){
  const p=find(w*x,h*y,bank,3)??find(w*x,h*y,bank,1);
  if(p)map.landmarks.push({...p,id:'riddle-obelisk-'+i,obelisk:i+1,name:'Обелиск '+(i+1),icon:'obelisk',hint:'Открывает фрагмент карты-загадки.'});
 }
 const bank=seed%2+1,p=find(w*(bank===1?.29:.74),h*(.36+(seed%6)*.046),bank,3);
 const fragments=map.landmarks.filter(m=>m.obelisk).length;
 if(p&&fragments===6)map.relic={...p,fragments};
}
export const CATALOG_SIZES=Object.freeze({
 small:{label:'Компактная',side:48},medium:{label:'Старая средняя',side:72},
 large:{label:'Малая',side:108},huge:{label:'Средняя',side:144},
 epic:{label:'Большая',side:168},world:{label:'Очень большая',side:192}
});
const paceBySize={
 small:'Компактная карта из сохранения.',
 medium:'Карта прежнего размера.',
 large:'Короче остальных: разведка, развитие и две переправы.',
 huge:'Есть время развить замок и изучить оба берега.',
 epic:'На несколько заходов: разведка и длинные походы.',
 world:'На несколько дней: самый большой мир, удобно играть с перерывами.',
};
export function scenarioScale(map,selected=map?.catalogSize){
 const width=map?.width??24,height=map?.height??16,side=Math.max(width,height);
 const size=Object.hasOwn(CATALOG_SIZES,selected)?selected:side<=48?'large':side<=72?'medium':side<=108?'large':side<=144?'huge':side<=168?'epic':'world';
 return {size,label:CATALOG_SIZES[size].label,width,height,pace:paceBySize[size]};
}
export const NEW_MAP_SIZES=['large','huge','epic','world'];
export const catalogDefaultSize=id=>String(id).startsWith('grand-march')?'epic':/^(march-|story-)/.test(id)?'large':'huge';
const expandedCatalog=new Map();
export function catalogMap(id,mode=true){
 const size=Object.hasOwn(CATALOG_SIZES,mode)?mode:null,wide=!!size,cacheKey=String(id)+':'+(size??'legacy');
 if(expandedCatalog.has(cacheKey))return expandedCatalog.get(cacheKey);
 const key=id==='grand-march'?'knight':typeof id==='string'&&id.startsWith('grand-march-')?id.slice(12):null;
 const grand=!!key&&Object.hasOwn(KINGDOMS,key),old=MAPS[grand?'c-1':id];if(!grand&&!/^c-\d+$/.test(id)||!old)return null;
 const width=wide?CATALOG_SIZES[size].side:grand?48:36, height=wide?CATALOG_SIZES[size].side:grand?32:24;
 const sx=width/24,sy=height/16, stretchX=x=>Math.round(x*sx),stretchY=y=>Math.round(y*sy);
 const river=Array.from({length:height},(_,y)=>{
  const i=Math.floor(y/sy),f=y/sy-i;
  return Math.round(sx*(old.river[i]*(1-f)+(old.river[Math.min(i+1,15)])*f));
 });
 const bridges=old.bridges.map(stretchY);
 const minerals={
  'cache-3':{id:'mineral-crystal-west',name:'Кристаллы под скалой',hint:'Забрать 7 кристаллов',icon:'crystal',resource:'crystal',value:7},
  'cache-6':{id:'mineral-crystal-east',name:'Кристальный тайник',hint:'Забрать 8 кристаллов',icon:'crystal',resource:'crystal',value:8},
  'cache-7':{id:'mineral-ore-east',name:'Руда у переправы',hint:'Забрать 5 руды',icon:'ore',resource:'ore',value:5}
 };
 const landmarks=old.landmarks.map(({x,y,...m})=>({...m,...minerals[m.id],x:stretchX(x),y:stretchY(y)}));
 const challenge={...old.challenge};
 if(challenge.id==='tribute')challenge.amount=10500+challenge.regionIndex*250;
 if(challenge.id==='hold')challenge.limit=({small:39,medium:45,large:58,huge:72,epic:82,world:95}[size]??32)+old.challenge.regionIndex%3;
 if(challenge.id==='race')challenge.limit+=({small:12,medium:18,large:25,huge:34,epic:41,world:50}[size]??7);
 const description=old.description.replace(/Срок: до дня \d+\.|Удержи замок до дня \d+\.|Сумма: \d+ золотых\.|Переправы на \d+-й и \d+-й линиях от верхнего края\./, '').trim();
 const objectiveDetail=challenge.id==='tribute'?' Казна: '+challenge.amount+' золотых.':challenge.limit?' Срок: до дня '+challenge.limit+'.':'';
 const newMap={...old,id,width,height,wide,catalogSize:size,classic:true,catalog:true,challenge,
  description:description+objectiveDetail,landmarks,river,bridges,
  water:(x,y)=>old.water(x/sx,y/sy),rocks:(x,y)=>old.rocks(x/sx,y/sy),
  earth:(x,y)=>old.earth(x/sx,y/sy),
  pines:(x,y)=>old.pines(x/sx,y/sy),
  supply:{gold:5000,wood:16,ore:14,ward:38}};
 if(grand){
  const realm=kingdom(key);newMap.faction=realm.id;
  newMap.title='Два берега'+(realm.id==='knight'?'':' · '+realm.label);newMap.goal='Переправа и восточная крепость';newMap.land='Два берега';
  newMap.description='Большая карта '+width+' × '+height+'. На западном берегу собери припасы и пополни войско. Затем возьми заставу у переправы. На восточном берегу действует вражеский герой, а в его крепости стоит усиленный гарнизон.';
  const [home]=landmarks;home.name=realm.castle;
  const chest=landmarks.find(m=>m.id==='chest');
  const used=new Set(landmarks.filter(m=>m!==chest).map(m=>m.x+','+m.y));
  const offsets=[[3,1],[2,2],[4,0],[2,-1],[3,-2]];
  const slot=offsets.map(([dx,dy])=>({x:home.x+dx,y:home.y+dy})).find(p=>!used.has(p.x+','+p.y)&&Math.abs(p.x-river[p.y])>1&&!newMap.water(p.x,p.y)&&!newMap.rocks(p.x,p.y));
  if(slot)Object.assign(chest,slot);
  Object.assign(newMap.challenge,{id:'grand-march',label:'Возьми заставу, разбей вражеского героя и захвати восточную крепость',fortBonus:4});
  newMap.supply={gold:3200,wood:10,ore:9,ward:{knight:28,barbarian:24,sorceress:23,wizard:20,warlock:16,necromancer:19}[realm.id]};
 }
 addNearbyLoot(newMap);
 if(grand)newMap.landmarks.push(...placeRoadParties(newMap));
 addStarterJourney(newMap);
 if(wide){addFarCountry(newMap);addSharedSites(newMap);addOutlyingEncounters(newMap,grand);dressCrossings(newMap);placeWatchCompanies(newMap);populateFrontier(newMap);placeManaWells(newMap);placeRelics(newMap);}
 expandedCatalog.set(cacheKey,newMap);
 if(grand&&!wide)MAPS[id]=newMap;
 return newMap;
}

const story=[
 ['c-3','Письмо под печатью','После смерти наместника ты находишь карту с тремя пометками. Башня, монолит и старый причал помогут понять, кто перекрыл торговый путь. Осмотри их: сражаться не обязательно.',0],
 ['c-14','Дым за перевалом','Разведчики указывают дорогу к заставе, где заперли гонцов. Освободи переход и вернись в замок с вестями.',0],
 ['c-25','Цена перемирия','Пограничным семьям нужна зерновая помощь. Собери указанное золото и привези его домой, не позволяя врагу навязать ненужный бой.',1],
 ['c-38','Дорога для всадников','Купцы соглашаются открыть путь, но просят вооружённое сопровождение. Построй конюшню и приведи отряд к дозорной башне.',2],
 ['c-56','Два знамени','Старые союзники вернутся, только если увидят оба знамени. Удерживай лесопилку и заставу одновременно: противник пытается отнять их.',2],
 ['c-67','Ночь осады','Ложное письмо заманивает тебя к берегу. Враг идёт на замок: вернись к воротам или оставь в них достаточно сильный гарнизон.',3],
 ['c-89','След полководца','Вражеский полководец бросает обоз, чтобы уйти через переправу. Перехвати его на карте. Гарнизон его замка можно обойти.',3],
 ['c-100','Последняя печать','Полководец побеждён, но крепость предателей держится. Добудь «Блик» у монолита и примени его в последнем победном бою. Гарнизон усилен, а вражеский герой перекрывает подходы.',4],
];
export const CHAPTERS=story.map(([base,title,intro,level],i)=>{
 const id='story-'+(i+1),source=MAPS[base];
 return MAPS[id]={...source,id,chapter:i+1,title,intro,level,description:intro+' '+source.description,challenge:{...source.challenge,story:i+1}};
});

const legacyMarch=[
 ['coast','Письмо из Медного Мыса','В гавани три дня не горят огни. Собери людей для похода: возьми лесопилку, вернись в замок и построй стрельбище.',
  {id:'muster',label:'Лесопилка и стрельбище. Затем вернись к воротам.',regionIndex:0}, {gold:3000,wood:8,ward:26},true],
 ['snow','Лёд под копытами','Гонцы застряли за обледеневшим мостом. Сними вражеский дозор на заставе и доставь гонцов обратно в замок. По снежной целине идти медленнее, чем по тракту.',
  {id:'relief',label:'Разбей дозор у Ледяного моста и вернись в замок.',regionIndex:1}, {gold:4700,wood:10,ward:32},false],
 ['c-89','Знамя перебежчика','Полководец переправил обоз и пытается перехватить тебя на марше. Найди его и разбей. Брать крепость в этой главе не нужно.',
  {id:'hunt',label:'Перехвати и разбей вражеского героя.',regionIndex:3}, {gold:5700,wood:13,ward:36},false],
 ['c-100','Последняя печать','Пора вернуться за ключом от Медного Мыса. Монолит хранит «Блик»: освой заклинание и примени его в победном бою у крепости.',
  {id:'spell',label:'Выучи «Блик» и возьми крепость, применив его в решающем бою.',regionIndex:5}, {gold:6900,wood:14,ward:40,ore:12},false],
];

// Stable save IDs for the original four missions. New lessons are interleaved, not grafted after the finale.
const lesson=(base,title,intro,id,label,extra={},supply={},peaceful=false)=>[base,title,intro,{id,label,regionIndex:MAPS[base].challenge?.regionIndex??0,...extra},supply,peaceful];
const marchStory=[
 lesson('coast','Первый выезд','Найди сундук и выбери: золото на войско или опыт герою. Неподалёку есть камень наставника. В этой главе нет боёв.','collect','Открой сундук и выбери награду.',{cache:'chest'},{gold:2500,ward:22},true),
 lesson('snow','Колодец у ворот','В город пришли новобранцы. Открой замок, выбери «Строительство» и возведи колодец. Он увеличивает еженедельный прирост войск.','construct','Построй колодец.',{work:'well'},{gold:2500,ward:22},true),
 legacyMarch[0],
 lesson('c-13','Первый залп','Теперь нужны бойцы, которые атакуют издали. Построй стрельбище, выбери его в списке строений и найми четырёх лучников в свою армию.','recruit','Найми 4 лучников в свой отряд.',{unit:'bow',amount:4},{gold:3000,ward:25},true),
 lesson('c-23','Перстень дозорного','Вышка над долиной держит старую печать. Возьми Янтарный перстень: он прибавляет к атаке всех твоих отрядов.','visit','Получить перстень в дозорной башне.',{site:'tower'},{gold:3200,ward:26},true),
 lesson('c-33','Дорога через реку','Разведчики за рекой ждут проводника. Найди мост, доберись по тракту до старого причала и забери припасы. Если путь не помещается в день, закончи день и продолжи маршрут.','collect','Забери припасы у старого причала.',{cache:'port'},{gold:3600,ward:26},true),
 lesson('c-44','Дозор в овраге','На переправе засели налётчики. Построй стрельбище или возьми имеющихся лучников. В бою держи стрелков за пехотой, чтобы к ним не подошли вплотную.','skirmish','Разбей дозор на заставе.',{patrol:4},{gold:4400,ward:28,bow:6,built:['range']}),
 legacyMarch[1],
 lesson('c-58','Конный разъезд','Построй арену из готовых предпосылок и найми кавалерию. Отведи хотя бы двух всадников к башне. Кавалерия первой входит в бой благодаря инициативе.','riders','Доведи двух кавалеристов до дозорной башни.',{riders:2},{gold:5300,wood:23,ward:28,built:['range','well','forge','tavern','armory']},true),
 lesson('c-63','Свет монолита','Разведай башню, монолит и старый причал. У монолита можно выучить «Блик», который позже можно применить один раз за бой.','patrol','Разведай башню, монолит и причал.',{},{gold:4800,ward:30},true),
 lesson('c-67','Гарнизон до рассвета','Укрепи замок и не оставляй гарнизон без бойцов. Нападение можно отбить гарнизоном или перехватить врага в поле. К пятому дню враг подойдёт к воротам. Отбей налёт и удержи замок до шестого дня.','hold','Отбей налёт и удержи замок до шестого дня.',{limit:6},{gold:5100,ward:32,garrison:5}),
 lesson('c-76','Два знамени','Лесопилка и застава обеспечат безопасный тракт. Владей обеими одновременно: вражеский герой может отбить одну, пока ты идёшь к другой.','frontier','Владей лесопилкой и заставой одновременно.',{},{gold:5500,ward:34,bow:5,built:['range']}),
 lesson('c-81','Первый штурм','Возьми крепость. Не торопись: воспользуйся кузницей, лучниками и приростом новой недели. Гарнизон соперника тоже набирает силу.','siege','Захвати крепость.',{},{gold:5800,ward:34,bow:5,built:['range']}),
 legacyMarch[2],
 lesson('c-95','Казна и переправа','Подчинить заставу недостаточно. Набери припасы и вернись в замок с 9000 золотых. Лесопилка и брод дают дополнительный доход, а наём уменьшает остаток казны.','warfund','Возьми заставу и вернись в замок с 9000 золотых.',{amount:9000},{gold:5900,ward:36,bow:6,built:['range']}),
 lesson('c-106','Обоз за линией фронта','Сопроводи обоз за реку: сначала сними дозор, затем забери запасы с причала и вернись к воротам. Вражеский герой продолжит вылазки.','escort','Возьми заставу, забери припасы на причале и вернись в замок.',{},{gold:6400,ward:37,bow:7,built:['range']}),
 lesson('c-112','День последнего моста','У тебя восемь дней, включая сегодняшний. Разведай путь и возьми крепость до того, как перевал перекроет вражеское подкрепление.','race','Захвати крепость не позднее восьмого дня.',{limit:8},{gold:6800,ward:36,bow:8,built:['range','well']}),
 lesson('c-126','Рубежи клятвы','Возьми лесопилку и заставу, затем штурмуй крепость. Простого наскока на столицу недостаточно: нужна линия снабжения.','threefold','Возьми лесопилку, заставу и крепость.',{},{gold:7000,ward:37,bow:8,built:['range','well']}),
 lesson('c-139','Перед последней печатью','Полководец скрывается за дозором, а его крепость прикрывает отступление. Победи героя и возьми его крепость в любом порядке.','duelkeep','Разбей вражеского героя и захвати крепость.',{},{gold:7400,ward:39,bow:8,built:['range','well']}),
 legacyMarch[3],
];
export const MARCH=marchStory.map(([base,title,intro,challenge,supply,peaceful],i)=>{
 const source=MAPS[base], chapter=i+1, old=[3,8,14,20].indexOf(chapter);
 const id=old>=0?'march-'+(old+1):'march-lesson-'+chapter;
 const landmarks=source.landmarks.map(m=>({...m,...(m.id==='home'?{hint:'Строительство, найм и гарнизон'}:m.id==='chest'?{name:'Сундук с сокровищами',hint:'Выбор: золото или опыт герою'}:{})}));
 return MAPS[id]={...source,id,landmarks,classic:true,march:chapter,peaceful,title,intro,supply,description:intro,challenge,legacyMarch:old>=0,collection:'march'};
});


const actBriefs={
 march:['Сундук, лесопилка и первые стрелки.','Переправа, дозор, всадники и первое заклинание.','Защита замка, борьба за тракт и первая осада.','Поход со сроком, несколько целей и решающий штурм.'],
 winter:['Первые вылазки по снегу и работа с городом.','Где переходить реку и как вернуться с дозором.','Защита замка, снабжение и перехват героя.','Последний перевал: застава, крепость и ограниченный срок.'],
 tide:['Склады, дерево и первые стрелки.','Защити обоз и оставь деньги на следующий поход.','Торговый путь под угрозой: разведка, погоня и сроки.','Удержи путь снабжения и проведи магический штурм маяка.'],
 crown:['Разведка и набор сбалансированного отряда.','Собери кавалерию и защити замок на два фронта.','Свяжи осаду, казну, магию и снабжение.','Победи героя и одновременно удержи три ключевые точки.']
};
// Collections are independent save streams although they use the same adventure mechanics.
export const CAMPAIGNS=[
 {id:'march',pressure:'Знакомство с замком, дорогой и первым боем.',title:'Янтарный поход',actBriefs:actBriefs.march,summary:'Первый сундук, найм в замке и поход за Янтарной печатью.',acts:['У ворот','По ту сторону реки','Война за тракт','Последняя печать'],chapters:MARCH},
 ...campaignChapters.map(({id,title,summary,acts,chapters},packIndex)=>({id,title,summary,acts,actBriefs:actBriefs[id],
  pressure:['Снег замедляет вылазки; усиленные крепости в конце.','Меньше стартового золота, жёстче сроки, сильнее гарнизоны.','Новый поход начинается с меньшей армией. В финале предстоят герой и три удерживаемые точки.'][packIndex],
  chapters:chapters.map(([number,name,intro,[objective,label,extra={}],config={}],i)=>{
   const source=MAPS['c-'+number],chapter=i+1,key='march-'+id+'-'+chapter;
   const {peaceful=i<6,fortBonus=0,...supply}=config;
   const grade=packIndex+1, late=Math.floor(i/5);
   const built=supply.built??(i>=16?['range','well','forge']:i>=6?['range']:[]);
   return MAPS[key]={...source,id:key,look:id==='winter'?'snow':id==='tide'?'coast':source.look,landmarks:source.landmarks.map(m=>({...m})),classic:true,march:chapter,collection:id,peaceful,title:name,intro,
    description:intro,supply:{gold:3900+i*230-grade*400,wood:10+Math.floor(i*.65),ore:10+Math.floor(i/4),ward:26+i-grade*2,
    bow:i>=6?Math.min(8,5+Math.floor((i-6)/3)):0,built,...supply},
    challenge:{id:objective,label,regionIndex:source.challenge.regionIndex,...extra,fortBonus:grade+Math.max(0,late-1)+fortBonus}};
  })
 }))
];

for(const campaign of CAMPAIGNS)for(const chapter of campaign.chapters){addNearbyLoot(chapter);addStarterJourney(chapter);}

// New chapter geometry keeps every authored local objective and timer intact. Old saves have no
// chapter-size string and keep their old coordinates. Only the outer districts are new.
const extendedChapters=new Map();
export function campaignMap(id,size){
 const base=MAPS[id];
 if(!(base?.march||base?.chapter)||!NEW_MAP_SIZES.includes(size))return null;
 const key=id+':'+size;if(extendedChapters.has(key))return extendedChapters.get(key);
 const width=CATALOG_SIZES[size].side,height=width,ow=base.width??24,oh=base.height??16;
 const dx=Math.floor((width-ow)*.43),dy=Math.floor((height-oh)*.64);
 const baseX=y=>base.river?.[y]??11+Math.round(Math.sin((y+1)*.48)*1.2);
 const river=Array.from({length:height},(_,y)=>{
  const inner=y-dy,clamped=Math.max(0,Math.min(oh-1,inner));
  return dx+baseX(clamped)+(inner===clamped?0:Math.round(3*Math.sin((inner-clamped)/8)));
 });
 const inCore=(x,y)=>x>=dx&&x<dx+ow&&y>=dy&&y<dy+oh;
 const pines=(x,y)=>Math.sin(x*.19+y*.09)+Math.cos(y*.22-x*.05)+Math.sin((x+y)*.11)>.67;
 const bridges=[...base.bridges.map(y=>y+dy),Math.floor(height*.27),Math.floor(height*.87)].filter((n,i,a)=>a.indexOf(n)===i);
 const map={...base,width,height,wide:true,campaignSize:size,river,bridges,
  landmarks:base.landmarks.map(m=>({...m,x:m.x+dx,y:m.y+dy})),
  water:(x,y)=>inCore(x,y)&&base.water(x-dx,y-dy),
  rocks:(x,y)=>inCore(x,y)?base.rocks(x-dx,y-dy):Math.sin(x*.15-y*.12)+Math.cos(y*.117+x*.098)>1.8,
  pines:(x,y)=>inCore(x,y)?base.pines(x-dx,y-dy):pines(x,y),
  earth:(x,y)=>inCore(x,y)?base.earth(x-dx,y-dy):Math.sin(x*.11+y*.07)>.45,
 };
 dressCrossings(map); if(!map.peaceful&&map.chapter!==1)placeWatchCompanies(map);
 populateFrontier(map);placeManaWells(map);placeRelics(map);
 extendedChapters.set(key,map);
 return map;
}
