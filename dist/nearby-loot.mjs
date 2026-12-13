// Small optional detours; coordinates of authored objects never change.
export function addNearbyLoot(map){
 const home=map.landmarks[0], w=map.width??24, h=map.height??16;
 const occupied=new Set(map.landmarks.map(({x,y})=>y*w+x));
 const river=y=>map.river?.[y]??11+Math.round(Math.sin((y+1)*.48)*1.2);
 const pass=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&(occupied.has(y*w+x)||
  (x===river(y)?map.bridges.includes(y):!map.water(x,y)&&!map.rocks(x,y)));
 const seen=new Set([home.y*w+home.x]), q=[{x:home.x,y:home.y,d:0}], spots=[];
 for(let i=0;i<q.length;i++){
  const {x,y,d}=q[i];
  if(d>=2&&d<=10&&x>0&&y>0&&x<w-1&&y<h-1&&Math.abs(x-river(y))>1&&!occupied.has(y*w+x))spots.push({x,y,d});
  if(d===10)continue;
  for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
   const i=ny*w+nx;
   if(!pass(nx,ny)||seen.has(i))continue;
   seen.add(i);q.push({x:nx,y:ny,d:d+1});
  }
 }
 const offset=Array.from(map.id??map.title).reduce((s,c)=>s+c.codePointAt(0),0);
 const near=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 const jitter=({x,y})=>((x*17+y*21+offset*13)%17)/28;
 const sites=[];
 const pick=(kind,extra,sign)=>{
  const elig=spots.filter(p=>(kind==='training'?p.d<=7:kind.startsWith('trail-')?p.d>=5:p.d<=5)&&sites.every(a=>near(p,a)>1));
  const score=p=>Math.abs(p.d-(kind==='training'?Math.min(6,3+Math.floor((map.march-1)/5)):kind.startsWith('trail-')?7:3.5))+(map.landmarks.some(a=>near(p,a)<2)?2:0)+jitter(p)+
   ((p.y-home.y)*sign>=1?0:1.2);
  const p=elig.sort((a,b)=>score(a)-score(b))[0];
  if(!p)return;
  sites.push({id:kind.startsWith('trail-')?kind:'nearby-'+kind,x:p.x,y:p.y,...extra});
 };
 const north=offset%2===0?-1:1;
 pick('gold',{name:map.look==='snow'?'Золото на обочине':'Горсть золота у дороги',hint:'Малая разовая находка: 45 золотых',icon:'coins',resource:'gold',value:45},north);
 const provisions=map.look==='snow'||offset%3===0;
 pick('treasure',provisions
  ?{name:map.look==='snow'?'Дрова под снегом':'Связка дров',hint:'Малая разовая находка: 2 дерева',icon:'logs',resource:'wood',value:2}
  :{name:'Малый сундук',hint:map.classic?'Малый сундук: золото или опыт':'Малая разовая находка: 65 золотых',icon:'chest',resource:'gold',value:65},-north);
 if(map.march){
  const training=map.march<=5?150:map.march<=10?225:300;
  const name={march:'Камень наставника',winter:'Памятный камень дозорных',tide:'Камень мореплавателей',crown:'Камень старых клятв'}[map.collection];
  pick('training',{name,hint:'Посетить один раз: +'+training+' опыта герою',icon:'shrine',training},north);
 }
 pick('trail-supply',map.look==='snow'
  ?{name:'Дрова у ельника',hint:'На постройки: 3 дерева',icon:'logs',resource:'wood',value:3}
  :{name:'Пустой рудный обоз',hint:'На постройки: 3 руды',icon:'ore',resource:'ore',value:3},-north);
 pick('trail-purse',{name:'Кошель у тропы',hint:'На найм: 120 золотых',icon:'coins',resource:'gold',value:120},north);
 map.landmarks.push(...sites);
 return map;
}


// A separate pass preserves every previous pickup and its save ID.
export function addStarterJourney(map){
 const home=map.landmarks[0],w=map.width??24,h=map.height??16;
 const tile=(x,y)=>y*w+x;
 const occupied=new Set(map.landmarks.map(p=>tile(p.x,p.y)));
 const guarded=new Set(map.landmarks.filter(p=>p.neutral||['camp','keep','rival'].includes(p.id)).map(p=>tile(p.x,p.y)));
 const river=y=>map.river?.[y]??11+Math.round(Math.sin((y+1)*.48)*1.2);
 const bank=Math.sign(home.x-river(home.y));
 const seen=new Set([tile(home.x,home.y)]), q=[{x:home.x,y:home.y,d:0}], spaces=[];
 for(let i=0;i<q.length;i++){
  const p=q[i];
  if(p.d>=2&&!occupied.has(tile(p.x,p.y))&&Math.abs(p.x-river(p.y))>1)spaces.push(p);
  if(p.d>=7)continue;
  for(const [dx,dy] of [[1,0],[0,1],[0,-1],[-1,0]]){
   const x=p.x+dx,y=p.y+dy,k=tile(x,y);
   if(x<0||x>=w||y<0||y>=h||seen.has(k)||guarded.has(k)||Math.sign(x-river(y))!==bank)continue;
   if(!occupied.has(k)&&(map.water(x,y)||map.rocks(x,y)))continue;
   seen.add(k);q.push({x,y,d:p.d+1});
  }
 }
 const separation=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 const chosen=[];
 function add(site,direction,wanted,limit){
  const spaceScore=p=>2*Math.abs(wanted-p.d)+(map.landmarks.some(m=>separation(m,p)<2)?1.2:0)+
   (direction*(p.y-home.y)<1?1.2:0)+(map.pines(p.x,p.y)?.8:0)+(p.x*11+p.y*7)%13*.02;
  const options=spaces.filter(p=>p.d<=limit&&chosen.every(m=>separation(m,p)>1));
  const position=options.sort((a,b)=>spaceScore(a)-spaceScore(b))[0];
  if(!position)return;
  const {x,y}=position,newSite={...site,x,y};
  chosen.push(newSite);map.landmarks.push(newSite);
 }
 add({id:'starter-camp',name:'Палатка путника',icon:'shelter',resource:'gold',value:180,shelter:true,
  hint:'Без боя: 180 золотых на найм'},1,3,4);
 if(map.classic){
  add({id:'starter-shrine',name:'Камень первого урока',icon:'shrine',training:300,
   hint:'Без боя: 300 опыта, достаточно для первого уровня навыка'},-1,4,5);
  add({id:'starter-gems',name:'Кристальный источник у тропы',icon:'crystal',resource:'crystal',value:2,
   hint:'Бонус источника: +2 кристалла. Сам источник остаётся.'},1,6,7);
 }
 return map;
}
