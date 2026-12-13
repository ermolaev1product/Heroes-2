import {kingdom} from './kingdoms.mjs?v=81';
import {ridgePeaks} from './landscape-composition.mjs';
import {wasScouted} from './scout-vision.mjs?v=111';
import {paintFogPixels,fogRevealProgress} from './fog-bank.mjs?v=62';
import {roadCenterline,meadowDetails,drawDetails} from './map-detail.mjs?v=41';
import {woodlandPlan,drawWoodland} from './woodland.mjs?v=49';
import {sceneGround,TEXTURE_SIZE} from './scene-ground.mjs';
import {reliefField} from './relief-light.mjs';
import {groundSampler,decodeSprite} from './classic-ground.mjs?v=19';
import {W,H,LANDMARKS,terrain,riverColumn,scenario,roadPaths,walkBudget,heroCanSeeRival,oldFordOpen,OLD_FORD_ROW,caravanAt,roadRelation,grainShown,landmarkStays,strategicOwner,BW,BH,active,count,moves,targets,battleSpec,outcome} from './rules.mjs?v=111';
function box(c,x,y,w,h,p){c.fillStyle=p;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))}
function poly(c,p,pts){c.fillStyle=p;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()}
function rng(seed){let n=seed;return()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296}
const mapCells={castle:0,keep:1,tower:2,wood:3,chest:4,camp:5,shrine:6,trees:7,rocks:8};
const unitCells={ward:0,bow:1,rider:2,hero:2,pike:0,sword:5,paladin:5,raider:3,slinger:4,guard:5};
export const MAP_DENSITY=2;
export const adventureDensity=()=>Math.max(W,H)>170?.625:Math.max(W,H)>125?.75:W*H>=4000?1:MAP_DENSITY;
const makeCanvas=()=>typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');
let terrainWorker,terrainWorkerFailed=false,terrainJob=null,terrainTicket=0,cachedDetail=false;
let atlas,adventureAtlas,riderAtlas,unitAtlas,battleUnits,battleLands,peasantArt,terrainAtlas,floraAtlas,cachedMap,cachedScenario,cachedFord,retropaint,waterLights=[];
function loadSceneGround(im,notify=true){
 try{
  const sample=makeCanvas();sample.width=TEXTURE_SIZE*3;sample.height=TEXTURE_SIZE*2;
  const c=sample.getContext('2d',{willReadFrequently:true});
  c.drawImage(im,0,0,sample.width,sample.height);
  retropaint=sceneGround(c.getImageData(0,0,sample.width,sample.height).data);
 }catch{retropaint=null}
 if(notify){cachedMap=null;artReady()}
}
function artReady(){if(typeof window!=='undefined')window.dispatchEvent?.(new Event('amber-art'))}
function artImage(name,onLoad=()=>{}){
 const im=new Image();
 let loaded;
 const ready=new Promise(resolve=>{loaded=resolve});
 let done=false;
 const finish=ok=>{if(done)return;done=true;try{if(ok)onLoad(im)}finally{loaded(ok)}};
 im.onload=()=>finish(true);
 im.onerror=()=>finish(false);
 im.src=new URL('./art/'+name,import.meta.url);
 if(im.complete&&im.naturalWidth)queueMicrotask(()=>finish(true));
 return [im,ready];
}
export let initialMapArt=Promise.resolve();
export let initialBattleArt=Promise.resolve();
if(typeof Image!=='undefined'){
 const mapAssets=[
  artImage('map-atlas.webp'),artImage('adventure-painted.webp'),
  artImage('ground-1996.webp',im=>loadSceneGround(im,false)),artImage('woodland-detail.webp'),
  artImage('terrain-painted.webp'),artImage('riders-march.webp')
 ];
 [atlas,adventureAtlas,,floraAtlas,terrainAtlas,riderAtlas]=mapAssets.map(a=>a[0]);
 initialMapArt=Promise.all(mapAssets.map(a=>a[1])).then(artReady);
 const combatAssets=['battle-units.webp','battle-lands.webp','army-atlas.webp','troops/peasant.svg'].map(name=>artImage(name));
 [battleUnits,battleLands,unitAtlas,peasantArt]=combatAssets.map(a=>a[0]);
 initialBattleArt=Promise.all(combatAssets.map(a=>a[1])).then(artReady);
}
if(typeof Image==='undefined'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
 // Only the six adventure assets are needed in the atlas worker.
 const image=async name=>{
  try{
   const response=await fetch(new URL('./art/'+name,import.meta.url));
   if(!response.ok)return null;
   const bitmap=await createImageBitmap(await response.blob());
   return Object.defineProperties(bitmap,{complete:{value:true},naturalWidth:{value:bitmap.width},naturalHeight:{value:bitmap.height}});
  }catch{return null}
 };
 initialMapArt=Promise.all(['map-atlas.webp','adventure-painted.webp','ground-1996.webp','woodland-detail.webp','terrain-painted.webp','riders-march.webp'].map(image)).then(assets=>{
  [atlas,adventureAtlas,,floraAtlas,terrainAtlas,riderAtlas]=assets;
  if(assets[2])loadSceneGround(assets[2],false);
  cachedMap=null;
 });
}

function stamp(c,img,id,dx,dy,w,h,rows=3,flip=false){
 if(!img?.complete||!img.naturalWidth)return false;
 const sw=img.naturalWidth/3,sh=img.naturalHeight/rows;
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality=img===riderAtlas?'medium':'high';
 if(flip){c.translate(Math.round(dx+w),Math.round(dy));c.scale(-1,1);dx=dy=0}
 c.drawImage(img,sw*(id%3),sh*Math.floor(id/3),sw,sh,Math.round(dx),Math.round(dy),Math.round(w),Math.round(h));c.restore();return true;
}
// Tint each entire atlas once off-screen. A canvas filter on every individual
// prop can repeatedly allocate large scratch layers on a wide terrain canvas.
const tintedProps=new WeakMap();
function tintedPropSource(img){
 if(tintedProps.has(img))return tintedProps.get(img);
 const canvas=makeCanvas();canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
 const c=canvas.getContext('2d');
 c.filter=img===floraAtlas?'saturate(.89) brightness(.93)':'saturate(.75) brightness(.91)';
 c.drawImage(img,0,0);
 tintedProps.set(img,canvas);return canvas;
}
// Cropped painted clusters share a bottom baseline; align that baseline to the world tile.
function adventureProp(c,id,x,baseline,w,h,flip=false,img=adventureAtlas){
 if(!img?.complete||!img.naturalWidth)return false;
 const size=img.naturalWidth/3;
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(flip){c.translate(Math.round(x),Math.round(baseline));c.scale(-1,1);x=baseline=0}
 c.drawImage(tintedPropSource(img),size*(id%3),size*Math.floor(id/3),size,size,Math.round(x-w/2),Math.round(baseline-h*.958),Math.round(w),Math.round(h));
 c.restore();return true;
}
function paintedTerrain(c,n,x,y,w,h,flip=false){
 if(!terrainAtlas?.complete||!terrainAtlas.naturalWidth)return false;
 c.save();c.imageSmoothingEnabled=false;
 if(flip){c.translate(Math.round(x+w*.5),Math.round(y-h));c.scale(-1,1);x=w*.5;y=h;}
 c.drawImage(terrainAtlas,64*(n%4),64*Math.floor(n/4),64,64,Math.round(x-w*.5),Math.round(y-h),Math.round(w),Math.round(h));
 c.restore();return true;
}
function pine(c,x,y,z=1){
 box(c,x-6*z,y-1,13*z,4*z,'#203925a0');
 box(c,x-z,y-7*z,2*z,8*z,'#674933');
 for(let i=0;i<3;i++){
  let a=y-(12-i*4)*z,w=(3+i)*z;
  poly(c,'#1e3b2b',[[x,a-5*z],[x+w,a+4*z],[x-w-1,a+4*z]]);
  poly(c,'#63874a',[[x,a-5*z],[x+z,a+3*z],[x-w,a+3*z]]);
  box(c,x-2*z,a+2*z,2*z,z,'#91a759');
 }
}
function rock(c,x,y,z=1){poly(c,'#263526',[[x-11*z,y+2*z],[x+11*z,y+2*z],[x+5*z,y-5*z]]);poly(c,'#756e5c',[[x-7*z,y],[x-4*z,y-8*z],[x+2*z,y-12*z],[x+7*z,y-6*z],[x+8*z,y]]);poly(c,'#a59b79',[[x-7*z,y],[x+2*z,y-12*z],[x+1*z,y-5*z],[x-1*z,y-1*z]]);box(c,x-3*z,y-7*z,3*z,z,'#b0a787')}
function fort(c,x,y,scale,color,enemy=false){
 c.save();c.translate(x,y);c.scale(scale,scale);
 box(c,-28,3,56,8,'#172c2499');
 const stone=enemy?'#75696b':'#9e8e67',lit=enemy?'#aaa09d':'#d3ba83',dark=enemy?'#393039':'#544735';
 box(c,-19,-22,38,27,dark);box(c,-17,-20,32,24,stone);box(c,-16,-19,4,22,lit);
 for(let i=-16;i<15;i+=7)box(c,i,-24,4,5,lit);
 for(const a of [-22,13]){box(c,a,-30,10,34,dark);box(c,a,-29,7,32,stone);box(c,a+1,-26,2,29,lit);box(c,a+4,-18,2,5,dark);poly(c,color,[[a-3,-29],[a+4,-40],[a+12,-29]]);box(c,a-2,-30,12,2,'#211f25');box(c,a+3,-39,1,8,'#e7b978')}
 box(c,-5,-11,10,15,dark);box(c,-3,-13,6,3,dark);box(c,-2,-8,4,12,'#271f20');box(c,-10,5,19,2,'#b09162');
 box(c,1,-44,1,22,'#482e25');poly(c,color,[[2,-43],[15,-40],[2,-34]]);box(c,3,-42,6,1,'#fbd880');
 for(let a=-15;a<12;a+=7)for(let b=-16;b<0;b+=5)box(c,a+(b%2?2:0),b,3,1,dark+'99');
 c.restore();
}
function man(c,x,y,z,k,color='#deb35e'){
 if(stamp(c,unitAtlas,unitCells[k],x-16*z,y-30*z,32*z,32*z,2))return;
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(z,z);const red=color,edge='#252126';
 box(c,-7,4,14,3,'#1c211e99');
 if(k==='rider'||k==='hero'){box(c,-9,-3,17,7,edge);box(c,-8,-3,14,5,'#69472e');box(c,-7,-2,9,2,'#b78354');box(c,-8,2,2,5,'#48312c');box(c,4,2,2,5,'#48312c');box(c,5,-8,4,6,'#845039');box(c,7,-9,2,2,edge);box(c,8,-6,2,2,'#d69c65')}
 box(c,-4,-9,8,10,edge);box(c,-3,-8,6,7,red);box(c,-3,-10,6,2,'#eacba4');box(c,-2,-14,5,4,edge);box(c,-1,-13,3,3,'#efc78d');box(c,-3,-15,7,2,'#8d8e7f');box(c,-2,-16,4,2,'#cfc9a9');box(c,-4,-6,2,4,'#bfbda7');
 if(k.includes('bow')||k==='slinger'){
 box(c,4,-11,1,11,'#d7c08d');box(c,5,-12,2,1,'#d8aa64');box(c,7,-10,1,5,'#d8aa64');box(c,6,-5,1,2,'#d8aa64');
 }else{box(c,5,-14,1,15,'#a28e6a');box(c,5,-16,1,4,'#e8e1c0');box(c,2,-5,4,6,edge);box(c,2,-5,3,4,red)}
 c.restore()
}
function sites(c,m,x,y,owned){
 const k=m.icon;
 if(m.resource&&owned&&!landmarkStays(m))return;
 if(k==='signpost'){
  contourShadow(c,x,y+3,12,5,'#30291f');box(c,x-2,y-11,4,15,'#49321f');
  box(c,x-1,y-11,1,14,'#ad8c5a');
  poly(c,'#62442a',[[x-9,y-14],[x+6,y-14],[x+11,y-10],[x+6,y-6],[x-9,y-6]]);
  poly(c,'#c9a16c',[[x-8,y-13],[x+5,y-13],[x+9,y-10],[x+5,y-8],[x-8,y-8]]);
  box(c,x-5,y-11,9,1,'#795536');return;
 }
 if(k==='obelisk'){
  contourShadow(c,x,y+4,10,6,'#29273a');
  box(c,x-8,y,16,5,'#645d70');box(c,x-7,y,14,2,'#aba2ab');
  poly(c,'#817c92',[[x-5,y],[x-4,y-19],[x+1,y-25],[x+5,y-20],[x+6,y]]);
  poly(c,'#544b68',[[x+1,y-25],[x+5,y-20],[x+6,y],[x+1,y]]);
  box(c,x-2,y-13,4,1,owned?'#967f91':'#d0a9ee');
  box(c,x-1,y-14,2,5,owned?'#967f91':'#d0a9ee');return;
 }
 if(k==='relic-token'){
  if(owned)return;
  contourShadow(c,x,y+4,11,6,'#262626');
  poly(c,'#6c6b66',[[x-9,y+2],[x-6,y-4],[x+5,y-4],[x+9,y+3],[x+4,y+6],[x-6,y+6]]);
  poly(c,'#a99053',[[x-5,y-1],[x-7,y-8],[x-3,y-7],[x,y-12],[x+3,y-7],[x+7,y-8],[x+5,y-1]]);
  box(c,x-3,y-5,6,1,'#ead595');box(c,x,y-8,1,3,'#f7e3a9');return;
 }
 if(k==='magic-well'){
  contourShadow(c,x,y+3,13,6,'#241f36');
  poly(c,'#675d76',[[x-10,y+3],[x-10,y-3],[x-5,y-9],[x+5,y-9],[x+10,y-4],[x+10,y+3],[x,y+7]]);
  poly(c,'#403557',[[x-7,y],[x-6,y-4],[x+6,y-4],[x+7,y],[x,y+4]]);
  poly(c,'#7a57a6',[[x-6,y-1],[x+2,y-6],[x+7,y-2],[x,y+3]]);
  box(c,x-1,y-14,2,8,'#c8ace8');box(c,x-4,y-11,8,1,'#a985ca');
  return;
 }
 if(k==='spring-site'){
  contourShadow(c,x,y+2,18,8,'#263a32');
  poly(c,'#445345',[[x-13,y+4],[x-11,y-4],[x-6,y-8],[x+7,y-8],[x+13,y-1],[x+12,y+5],[x,y+7]]);
  poly(c,'#6e8271',[[x-12,y+1],[x-8,y-5],[x+2,y-8],[x+11,y-3],[x+11,y+1]]);
  poly(c,'#397a83',[[x-9,y+1],[x-4,y-4],[x+7,y-4],[x+10,y+1],[x+6,y+4],[x-4,y+5]]);
  box(c,x-5,y+2,8,1,'#9ac9b4');box(c,x+3,y-2,4,1,'#b3ded2');box(c,x,y-11,1,8,'#a5d6c1');
  return;
 }
 if(k==='gold-mine'){
  contourShadow(c,x,y+3,22,10,'#282b20');
  poly(c,'#5c5546',[[x-16,y+4],[x-12,y-7],[x-4,y-18],[x+5,y-19],[x+15,y-10],[x+16,y+5]]);
  poly(c,'#898274',[[x-12,y-6],[x-4,y-17],[x+4,y-18],[x+12,y-13],[x+2,y-10]]);
  poly(c,'#271e15',[[x-7,y+5],[x-7,y-6],[x-3,y-10],[x+5,y-10],[x+8,y-7],[x+8,y+5]]);
  box(c,x-8,y-7,2,13,'#9c7350');box(c,x+7,y-7,2,13,'#906745');box(c,x-8,y-10,18,2,'#a9835d');
  box(c,x+10,y+1,4,3,'#e6bc5f');box(c,x+13,y+4,4,2,'#ce9952');
  return;
 }
 if(k==='shelter'){
  poly(c,'#2b241b9b',[[x-16,y+3],[x-3,y-2],[x+20,y+5],[x+13,y+9],[x-12,y+8]]);
  poly(c,'#6e3e29',[[x-14,y+5],[x-3,y-14],[x+10,y-11],[x+19,y+3],[x+6,y+7]]);
  poly(c,'#be9660',[[x-14,y+5],[x-3,y-14],[x+6,y+7]]);
  poly(c,'#dab784',[[x-11,y+4],[x-3,y-12],[x-4,y+1]]);
  poly(c,'#4b3326',[[x-9,y+5],[x-3,y-7],[x+2,y+5]]);
  box(c,x+11,y+1,5,4,owned?'#514235':'#a07837');
  if(!owned){box(c,x+12,y,2,2,'#f0cb6a');box(c,x+17,y+3,2,1,'#ce9d53');}
  return;
 }
 if(k==='crystal'||k==='ore'){
  const gem=k==='crystal', dark=gem?'#513956':'#3b4141', mid=gem?owned?'#87738b':'#966497':'#7e8884', light=gem?owned?'#ae97b0':'#d9a5ce':'#afbbb0';
  poly(c,'#2f291d88',[[x-12,y+1],[x+7,y-3],[x+13,y+3],[x+6,y+6],[x-10,y+5]]);
  for(let j=0;j<3;j++){
   const ax=x+7*(j-1),h=gem?[9,15,10][j]:[6,9,7][j],ay=y+2+Math.abs(j-1);
   poly(c,dark,[[ax-5,ay],[ax-3,ay-h+3],[ax,ay-h],[ax+4,ay-h+3],[ax+5,ay],[ax+1,ay+3]]);
   poly(c,mid,[[ax-3,ay-h+3],[ax,ay-h],[ax+2,ay-1],[ax-4,ay]]);
   poly(c,light,[[ax-3,ay-h+3],[ax,ay-h],[ax+1,ay-h+4]]);
  }
  return;
 }
 if(classicPack&&(k==='logs'||k==='coins'||k==='chest')){
  if(owned)return;
  const i={logs:1,coins:13,chest:19}[k];
  if(classicStamp(c,'OBJNRSRC',i,x,y+5,1))return;
 }
 if(k==='logs'||k==='coins'){
  if(owned)return;
  if(k==='logs'){
   poly(c,'#29291d90',[[x-9,y+1],[x+7,y-2],[x+12,y+5],[x-8,y+6]]);
   for(let j=0;j<3;j++){
    const xx=x-8+j*2, yy=y+1-j*3;
    poly(c,'#50321e',[[xx,yy],[xx+12,yy-3],[xx+15,yy-1],[xx+15,yy+2],[xx+1,yy+4]]);
    poly(c,'#865635',[[xx,yy],[xx+12,yy-3],[xx+14,yy-2],[xx+2,yy+1]]);
    poly(c,'#c39156',[[xx+12,yy-3],[xx+15,yy-2],[xx+16,yy],[xx+14,yy+2],[xx+12,yy+1],[xx+11,yy-1]]);
    c.fillStyle='#6b472c';c.fillRect(xx+12.75,yy-.9,1.4,1.1);
    c.fillStyle='#aa7949';c.fillRect(xx+3,yy+1,.9,1);
   }
  }else{
   poly(c,'#443b2399',[[x-9,y+2],[x+4,y-2],[x+10,y+2],[x+6,y+5],[x-7,y+5]]);
   for(let j=0;j<8;j++){
    const xx=x+Math.cos(j*2.6)*(8-j*.64), yy=y+1-j*.51+Math.sin(j*2.6)*2.5;
    poly(c,'#775021',[[xx-3,yy-1],[xx+2,yy-1],[xx+3,yy+1],[xx+1,yy+2],[xx-2,yy+2],[xx-3,yy]]);
    poly(c,j%3===0?'#ac7c36':'#c9a153',[[xx-3,yy-1],[xx-1,yy-2],[xx+2,yy-2],[xx+3,yy-1],[xx+1,yy],[xx-2,yy]]);
    c.fillStyle=j%3===0?'#e8bd6b':'#e1bc72';c.fillRect(xx-.7,yy-1.65,1.8,.58);
   }
  }
  return;
 }
 if((k==='castle'||k==='keep')&&classicCastle(c,x,y+6,k==='keep'))return;
 const a=k==='castle'?74:k==='keep'?57:k==='tower'?37:k==='chest'?22:k==='shrine'?31:36;
 if(adventureProp(c,mapCells[k],x,y+6,a,a))return;
 if(stamp(c,atlas,mapCells[k],x-a/2,y-a*.87,a,a))return;
 if(k==='castle'||k==='keep'){fort(c,x,y+6,k==='castle'?.94:.75,k==='keep'&&!owned?'#a9574b':'#dba94e',k==='keep');return}
 if(k==='tower'){box(c,x-8,y-17,15,22,'#554b40');box(c,x-7,y-16,11,19,'#b5a07a');box(c,x-7,y-14,3,17,'#d7bf89');for(let i=0;i<3;i++)box(c,x-8+i*5,y-20,3,4,'#c8b888');box(c,x-1,y-10,3,7,'#534738');box(c,x+4,y-23,1,8,'#382826');box(c,x+5,y-23,6,4,owned?'#e5b258':'#836b51');return;}
 if(k==='shrine'){box(c,x-9,y+1,18,4,'#473e44');box(c,x-5,y-4,10,7,'#68576b');poly(c,'#92648f',[[x,y-19],[x+6,y-9],[x+3,y-2],[x-4,y-2],[x-7,y-9]]);poly(c,'#e2aacb',[[x,y-18],[x+1,y-6],[x-5,y-9]]);box(c,x+6,y-15,2,2,'#fff0b8');return;}
 if(k==='wood'){box(c,x-10,y-7,20,11,'#826740');poly(c,'#80522b',[[x-14,y-6],[x-4,y-16],[x+9,y-16],[x+13,y-6]]);box(c,x-7,y-8,10,2,'#d0a35b');box(c,x+3,y-6,4,10,'#3e3229');box(c,x+8,y+1,7,3,'#b2884d');box(c,x+8,y-2,7,2,'#6f5233');return;}
 if(k==='chest'){box(c,x-7,y-5,14,9,'#6d4127');box(c,x-8,y-8,16,6,'#be8c41');box(c,x-5,y-7,2,10,'#ebc875');box(c,x+3,y-7,2,10,'#ebc875');box(c,x-1,y-4,3,3,'#2c241e');return;}
 if(k==='camp'){poly(c,owned?'#caa458':'#b37051',[[x-14,y+4],[x-2,y-13],[x+10,y+4]]);poly(c,'#382d28',[[x-5,y+3],[x-1,y-9],[x+6,y+3]]);box(c,x+9,y-1,6,3,'#413625');box(c,x+10,y-4,3,5,'#f2a450');}
}
const coords=m=>[m.x*32+16,m.y*32+22];
let classicPack=null, classicSample=null;
const classicSprites=new Map();
export function setClassicLand(pack){
 classicPack=pack;classicSample=pack?groundSampler(pack):null;classicSprites.clear();resetTerrain();artReady();
}
function classicImage(group,id,large=false){
 const key=group+':'+id;
 if(!classicSprites.has(key)){
  const sprite=decodeSprite(classicPack?.sprites?.[group],id,classicPack?.palette,large?768:128), canvas=sprite?document.createElement('canvas'):null;
  if(sprite&&canvas){canvas.width=sprite.width;canvas.height=sprite.height;
   canvas.getContext('2d').putImageData(new ImageData(sprite.data,sprite.width,sprite.height),0,0);}
  classicSprites.set(key,canvas?{canvas,x:sprite.xoff,y:sprite.yoff}:null);
 }
 return classicSprites.get(key);
}
export function nativeTownAvailable(){return !!(classicImage('TOWNBKG0',0,true)?.canvas&&classicImage('TWNKCSTL',0,true)?.canvas)}
export function classicTownLayers(state){
 const built=state.town?.built??{hut:true,range:true,arena:state.stable};
 // Layer coordinates are read from the owner's own ICN records; no art is embedded.
 const slots=[['hall','TWNKCSTL'],['hall','TWNKLTUR'],['hall','TWNKRTUR'],
  ['tavern','TWNKTVRN'],['cathedral','TWNKDW_5'],['hut','TWNKDW_0'],['range','TWNKDW_1'],
  ['forge','TWNKDW_2'],['armory','TWNKDW_3'],['arena','TWNKDW_4'],['well','TWNKWELL']];
 return ['TOWNBKG0',...slots.filter(([key])=>key==='hall'||built[key]).map(([,id])=>id)];
}
export function nativeTownHotspots(state){
 const built=state.town?.built??{hut:true,range:true,arena:state.stable};
 const sprites={hall:'TWNKCSTL',ward:'TWNKDW_0',bow:'TWNKDW_1',rider:'TWNKDW_4',tavern:'TWNKTVRN',cathedral:'TWNKDW_5',forge:'TWNKDW_2',armory:'TWNKDW_3',well:'TWNKWELL'};
 const dwelling={ward:'hut',bow:'range',rider:'arena'};
 return Object.entries(sprites).flatMap(([key,sprite])=>{
  if(key!=='hall'&&!built[dwelling[key]??key])return [];
  const art=classicImage(sprite,0,true);
  if(!art)return [];
  const x=Math.max(0,art.x),y=Math.max(0,art.y),w=Math.min(640,art.x+art.canvas.width)-x,h=Math.min(256,art.y+art.canvas.height)-y;
  return w>0&&h>0?[{key,zone:[x/6.4,y/2.56,w/6.4,h/2.56]}]:[];
 });
}
export function paintNativeTown(canvas,state){
 if(!nativeTownAvailable())return false;
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,canvas.width,canvas.height);
 for(const group of classicTownLayers(state)){
  const art=classicImage(group,0,true);
  if(art)c.drawImage(art.canvas,art.x,art.y);
 }
 return true;
}
const knightPortraitIndices={ward:0,bow:1,pike:3,sword:5,rider:7,paladin:9};
export function classicMonsterImage(index){
 if(!Number.isSafeInteger(index)||index<0||index>71)return null;
 return classicImage('MONS32',index)?.canvas?.toDataURL?.('image/png')??null;
}
export function classicTroopPortrait(id){
 const i=knightPortraitIndices[id];
 if(!Number.isSafeInteger(i))return null;
 const small=classicMonsterImage(i);
 if(small)return small;
 // Older cached packs may not have MONS32, but contain original idle sprites.
 const idle=classicImage(classicMelee[id],1)?.canvas;
 return idle&&idle.width>=5&&idle.height>=5?idle.toDataURL?.('image/png')??null:null;
}
export function classicUiImage(group,id){
 if(!['ADVBORD','ADVBTNS','TEXTBAR'].includes(group))return null;
 const im=classicImage(group,id,group!=='ADVBTNS')?.canvas;
 return im?.toDataURL?.('image/png')??null;
}
function objectFromClassic(c,group,id,x,y){
 const im=classicImage(group,id)?.canvas;if(!im)return false;
 c.drawImage(im,Math.round(x-im.width/2),Math.round(y-im.height));return true;
}
function classicStamp(c,group,id,x,y,scale=1,flip=false){
 if(!classicPack?.sprites?.[group])return false;
 const im=classicImage(group,id)?.canvas;if(!im||im.width<5||im.height<5)return false;
 c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1);
 c.drawImage(im,-Math.round(im.width*scale/2),-Math.round(im.height*scale),Math.round(im.width*scale),Math.round(im.height*scale));
 c.restore();return true;
}
const castleParts=[[0,0,-3],[1,-2,-2],[2,-1,-2],[3,0,-2],[4,1,-2],[5,2,-2],
 [6,-2,-1],[7,-1,-1],[8,0,-1],[9,1,-1],[10,2,-1],[11,-2,0],[12,-1,0],[13,0,0],[14,1,0],[15,2,0]];
function classicCastle(c,x,y,enemy){
 if(!classicPack?.sprites?.OBJNTOWN)return false;
 const offset=enemy?32:0;
 const render=castleParts.map(([i,dx,dy])=>[classicImage('OBJNTOWN',offset+i),dx,dy]).filter(([im])=>im);
 if(render.length<10)return false;
 c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(y));const scale=enemy?.58:.70;c.scale(scale,scale);
 for(const [im,dx,dy] of render)c.drawImage(im.canvas,(dx-.5)*32+im.x,(dy-1)*32+im.y);
 c.restore();return true;
}

const rgba=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
function leafCrown(c,x,y,size,rand,blue){
 const p=blue?['#172f32','#25454b','#31585c','#47756f','#6b9490']:['#162f23','#204726','#316532','#518e39','#84a449'];
 box(c,x-3,y-2,10,3,'#122e2995');box(c,x-1,y-size*.36,2,size*.42,'#715436');
 for(let j=0;j<9;j++){
  const a=j*2.4, r=size*(.09+rand()*.22), xx=x+Math.cos(a)*r,yy=y-size*.55+Math.sin(a)*r*.8,s=size*(.15+rand()*.16);
  poly(c,p[j%4],[[xx-s,yy],[xx-s*.7,yy-s*.75],[xx+s*.2,yy-s],[xx+s,yy-s*.35],[xx+s*.82,yy+s*.55],[xx-s*.43,yy+s]]);
  for(let k=0;k<5;k++)box(c,xx-s*.65+rand()*s,yy-s*.65+rand()*s,1+(rand()>.65),1,p[2+Math.floor(rand()*3)]);
 }
}
function oldGrowth(c,x,y,h,rand,snow,blue,bare){
 const bark=bare?'#8a6234':'#574127',deep=blue?'#132d37':'#163d29',mid=blue?'#2b5364':'#2c6540',lit=blue?'#559395':'#569958',rim=blue?'#7cb5b2':'#84b65b';
 box(c,x-4,y+1,14,2,'#263a36a0');
 box(c,x,y-h+2,1,h-1,bark);box(c,x+1,y-h*.57,1,h*.56,'#a18252');
 for(let k=0;k<9;k++){
  const a=y-h+3+k*h*.100, width=1+k*.50+rand()*1.35;
  for(const sig of [-1,1]){
   const extent=width+rand()*width*.58;
   if(bare){for(let j=1;j<=extent;j++)box(c,x+sig*j,a-Math.floor(j*.54),1,1,j%3===0?'#b48a4f':bark);continue;}
   poly(c,deep,[[x,a-3],[x+sig*extent,a+2],[x+sig*(extent-2),a+4],[x,a+3]]);
   for(let j=0;j<Math.floor(extent);j++){
    const xx=x+sig*j, yy=a+Math.floor(j*.40);
    box(c,xx,yy,1,1,rand()>.48?lit:mid);
    if(rand()>.53)box(c,xx,yy-1,1,1,snow&&rand()>.38?'#edf3ea':rim);
    if(rand()>.7)box(c,xx,yy+1,1,1,mid);
   }
  }
 }
}
function contourShadow(c,x,y,span,tall,color){
 c.save();
 // Linear taper from the base to the tip keeps the shadow attached to the object.
 const w=span/2, d=tall*.68;
 for(let j=0;j<4;j++){
  c.globalAlpha=.05+j*.032;
  const a=j*1.15;
  poly(c,color,[[x-w-a,y],[x+w+a,y-2],[x+w+d+a,y+d*.65],[x+d*.78,y+d*.83+a],[x-w*.34,y+5]]);
 }
 c.restore();
}
function ridgeChain(c,x,y,snow,dirt,seed,links){
 const f=Math.sin(seed*3.4),shape=Math.sin(seed*.172),shadow=snow?'#293331':dirt?'#402c20':'#23352b';
 const dark=snow?'#515953':dirt?'#614330':'#394a35';
 const base=snow?'#778278':dirt?'#806044':'#52654a';
 const light=snow?'#a6aaa0':dirt?'#a7835a':'#758655';
 const edge=snow?'#c5cbc0':dirt?'#bc9d72':'#8a9761';
 const lo=links[0]?x-23:x-17,hi=links[1]?x+23:x+17;
 const ridge=[[lo,y+1],[lo+6,y-11],[x-7,y-23+f*3],[x+2+shape*4,y-29-f*6],[x+9,y-25+f*4],[hi-5,y-11],[hi,y+2]];
 poly(c,shadow,[...ridge,[x+16,y+6],[x-16,y+6]]);
 poly(c,base,[ridge[0],ridge[1],ridge[2],ridge[3],[x-1,y-15],[x-7,y-9],[x-4,y+2],[x-13,y+3]]);
 poly(c,dark,[ridge[3],ridge[4],ridge[5],ridge[6],[x+10,y+4],[x+9,y-5],[x+3,y-7],[x-1,y-15]]);
 poly(c,light,[[lo+4,y-4],ridge[2],ridge[3],[x-5,y-12],[x-10,y-8],[x-7,y-5],[x-11,y-2]]);
 poly(c,edge,[[x-12,y-13],ridge[2],ridge[3],[x-4,y-19],[x-8,y-16]]);
 poly(c,shadow,[[x-3,y+3],[x-4,y-10],[x+2,y-15],[x+7,y-10],[x+4,y-4],[x+8,y+3]]);
 poly(c,light,[[x+2,y-15],[x+5,y-13],[x+8,y-10],[x+5,y-8],[x+5,y-3],[x+2,y]]);
 for(let j=0;j<9;j++){
  const k=Math.sin(seed*8.51+j*2.2),py=y-4-j*2,px=x-9+j*.88+k*3;
  box(c,px,py,1.6+k*.5,1,k>.1?edge:base);
 }
 if(links[2])poly(c,dark,[[x-8,y+2],[x-4,y-4],[x+6,y-3],[x+12,y+2],[x+9,y+7],[x-10,y+7]]);
}
// Both approaches meet the deck at the road's y=22 centerline. A low profile keeps
// the horizontal planking legible instead of reading as a fence or upright gate.
function drawRiverBridge(c,x,y,wet,snow){
 const mx=x*32+16, mid=y*32+22;
 let left=mx-15,right=mx+15;
 if(wet){
  while(left>mx-22&&(wet(left,mid-4)||wet(left,mid+4)))left--;
  while(right<mx+22&&(wet(right,mid-4)||wet(right,mid+4)))right++;
 }
 const edge=snow?'#45474a':'#423329', stone=snow?'#92938b':'#8e795e', lip=snow?'#cbc7ac':'#d1b58a';
 // Gravel flares into the abutments, followed by the deck shadow in the water.
 poly(c,'#49382160',[[left-11,mid-2],[left,mid-7],[right,mid-7],[right+11,mid-2],[right+10,mid+4],[right,mid+7],[left,mid+7],[left-10,mid+4]]);
 poly(c,snow?'#a59c88':'#af8858',[[left-10,mid-2],[left,mid-5],[right,mid-5],[right+10,mid-2],[right+9,mid+2],[right,mid+5],[left,mid+5],[left-9,mid+2]]);
 poly(c,'#18303990',[[left-1,mid+3],[right+1,mid+3],[right+3,mid+7],[right-2,mid+11],[left+2,mid+11],[left-3,mid+7]]);
 for(const xx of [left,right-4]){
  box(c,xx,mid-7,5,17,edge);box(c,xx,mid-6,5,14,stone);
  box(c,xx,mid-6,5,2,lip);box(c,xx+1,mid+5,3,1,lip);
 }
 box(c,left+2,mid-6,right-left-4,14,'#402b21');
 const boards=snow?['#aa8b68','#bea07b','#b69a77','#947958']:['#9e723e','#b98b4e','#b08448','#c59a5c'];
 for(let px=left+3,j=0;px<right-2;px+=3,j++){
  const width=Math.min(3,right-2-px);
  box(c,px,mid-4,width,10,boards[j%4]);
  box(c,px,mid-4,1,8,j%2?'#d5b57e':'#c7a373');
  if(width===3)box(c,px+2,mid+3,1,1,'#604429');
 }
 // Separate rails with a bright weathered cap, not tall vertical columns.
 box(c,left+1,mid-7,right-left-1,2,'#654a34');box(c,left+1,mid-7,right-left-1,1,lip);
 box(c,left+1,mid+5,right-left-1,3,'#604331');box(c,left+1,mid+5,right-left-1,1,'#c69e67');
 for(let px=left+6;px<=right-5;px+=8){
  box(c,px,mid-7,1,3,'#765237');box(c,px,mid+5,1,3,'#49392e');
 }
}
function* terrainLayers(){
 const pw=W*32,ph=H*32,scale=adventureDensity();
 const tile=makeCanvas();tile.width=pw*scale;tile.height=ph*scale;
 const c=tile.getContext('2d');c.setTransform?.(scale,0,0,scale,0,0);c.imageSmoothingEnabled=false;const rand=rng(19121);
 c.fillStyle='#466044';c.fillRect(0,0,pw,ph);
 const look=scenario.look, snow=look==='snow', coast=look==='coast';
 const grass=snow?['#b7b8b1','#c7cac4','#d4d8d2','#e1e4dc','#ebeee5','#f5f5ec']:['#24482a','#305a2f','#3c6a34','#477839','#55863f','#649145'];
 const warm=snow?['#603916','#75441e','#82501e','#905721','#9b642a','#a9743b']:['#534026','#634727','#755530','#87613a','#997242','#a8824d'];
 const sea=snow?['#37638c','#507798','#608ca8','#74a2bc','#88b5cf','#a9d1df']:['#072c68','#093b84','#0e54a1','#126ab7','#1885ca','#4aaacf'];
 const rim=snow?['#959498','#b3bec3','#bdc9ce','#d3dde0','#dde3df','#eef2eb']:['#b18058','#c4956f','#d8ae85','#e3bb93','#efd1aa','#f1dabc'];
 const region=(x,y)=>{const row=Math.floor(y/32);return !(scenario.bridges.includes(row)&&Math.abs(x-(riverColumn(row)*32+16))<112)&&scenario.water(x/32-.5,y/32-.5)}, zone=(x,y)=>scenario.earth(x/32,y/32);
 const n=(x,y,k)=>Math.sin(x*.021+y*.031+k)+.65*Math.sin(x*.048-y*.077+k)+.38*Math.cos(y*.16+x*.13+k);
 const riverX=new Array(ph+38).fill(0).map((_,j)=>{
  const y=j-18, z=y/32-.5,i=Math.max(0,Math.min(H-2,Math.floor(z))),f=Math.max(0,Math.min(1,z-i)),q=f*f*(3-2*f);
  return (riverColumn(i)*(1-q)+riverColumn(i+1)*q)*32+16+Math.sin(y*.13)*1.2;
 });
 const isWetRaw=(x,y)=>region(x,y)||Math.abs(x-riverX[Math.max(0,Math.min(ph+37,y+18))])<(classicSample?12:5.0)+Math.sin(y*.048)*(classicSample?4:1.7)+Math.sin((y+x)*.21)*1.15;
 const wetPitch=W>=132?4:W>=100?2:1,side=Math.ceil((pw+36)/wetPitch),rows=Math.ceil((ph+36)/wetPitch);
 const wetGrid=new Uint8Array(side*rows),basins=new Uint8Array(side*rows);
 for(let y=0;y<rows;y++){
  if(y%6===0)yield;
  const py=y*wetPitch-18;
  for(let x=0;x<side;x++){
   const px=x*wetPitch-18,i=y*side+x;
   wetGrid[i]=isWetRaw(px,py);basins[i]=region(px,py);
  }
 }
 const wetIndex=(x,y)=>Math.floor((y+18)/wetPitch)*side+Math.floor((x+18)/wetPitch);
 const isWet=(x,y)=>wetGrid[wetIndex(x,y)];
 const inBasin=(x,y)=>basins[wetIndex(x,y)];
 const txel=[0,0,0];
 const light=classicSample?null:reliefField(W,H,terrain);
 const pitch=W>=132?8:W>=100?4:classicSample?1:2, groundW=pw/pitch,groundH=ph/pitch;
 const image=c.createImageData(groundW,groundH),ink=image.data,pal={grass:grass.map(rgba),snow:grass.map(rgba),dirt:warm.map(rgba),water:sea.map(rgba),beach:rim.map(rgba)};
 for(let y=0;y<ph;y+=pitch){if(y%8===0)yield;for(let x=0;x<pw;x+=pitch){
  const u=x+Math.round(n(x,y,4)*4),v=y+Math.round(n(x,y,2)*4), wet=isWet(u,v), f=rand();
  const sand=7+Math.round(n(u,v,1)*3.8);
  const near=(isWet(u+3,v)||isWet(u-3,v)||isWet(u,v+3)||isWet(u,v-3));
  const wideBank=inBasin(u+sand,v)||inBasin(u-sand,v)||inBasin(u,v+sand)||inBasin(u,v-sand);
  const bank=!wet&&(classicSample?(isWet(u+sand,v)||isWet(u-sand,v)||isWet(u,v+sand)||isWet(u,v-sand)):wideBank);
  const foam=wet&&(!isWet(u+2,v)||!isWet(u-2,v)||!isWet(u,v+2)||!isWet(u,v-2));
  const dirt=zone(u+n(x,y,1)*7+Math.sin(x*.57+y*.69)*1.65,v+n(x,y,7)*8);
  const material=wet?'water':bank?(snow?'snow':'beach'):dirt?'dirt':snow?'snow':'grass';
  const p=(y/pitch*groundW+x/pitch)*4, tuft=classicSample?0:Math.sin(x*.34+Math.sin(y*.23)*2.4)*Math.sin(y*.58-x*.15);
  if(classicSample){classicSample(material,x,y,ink,p)}
  else{
   // Stable patches at three scales: shaded landforms, painterly clumps, and a fine pixel grain.
   const dither=(((x&1)*2+(y&1)*3)%4-1.5)*.18;
   const current=Math.sin(y*.43+Math.sin(x*.073)*2.3+Math.cos(x*.26)*.48);
   const grains=wet?current*.45:tuft*.53+Math.cos(x*.15-y*.28)*.20;
   const shade=Math.max(0,Math.min(5,Math.floor(2.28+n(x,y,wet?1:4)*.87+grains+dither+(f-.48)*1.30)));
   const isGrass=material==='grass';
   const grassTone=isGrass?Math.max(0,Math.min(5,2.65+n(x,y,4)*.56+grains*.33+(f-.5)*.32)):shade;
   const baseTone=Math.floor(grassTone),mix=grassTone-baseTone,tone=pal[material];
   const [r,g,b]=tone[baseTone], upper=tone[Math.min(5,baseTone+1)],l=wet?1:light(x,y);
   const red=r+(upper[0]-r)*mix, green=g+(upper[1]-g)*mix, blue=b+(upper[2]-b)*mix;
   if(retropaint)retropaint(material,x,y,txel);
   const blend=retropaint?(wet?.44:material==='grass'?.14:material==='dirt'?.32:.45):0;
   const [sr,sg,sb]=txel;
   const undercut=wet&&(!isWet(u-3,v)||!isWet(u,v-3)), bevel=bank&&(isWet(u+3,v+3)||isWet(u+5,v+2));
   const shadeWarm=!wet&&l>1?(l-1)*17:0;
   ink[p]=(red*(1-blend)+sr*blend)*l+(bevel?12:0)+shadeWarm;
   ink[p+1]=(green*(1-blend)+sg*blend)*l+(bevel?9:0)-(undercut?12:0);
   ink[p+2]=(blue*(1-blend)+sb*blend)*l+(bevel?4:0)-(undercut?12:0);ink[p+3]=255;
   if(wet&&!undercut&&Math.sin(x*.18+y*.10)>.1&&current>.93&&f>.28){
    ink[p]+=13;ink[p+1]+=26;ink[p+2]+=25;
   }
   if(bank&&!snow&&f>.85&&(x+y)%3===0){ink[p]+=12;ink[p+1]+=11;ink[p+2]+=8;}
  }
  if(!classicSample&&wet&&!inBasin(u,v)&&foam&&f>.64){ink[p]+=5;ink[p+1]+=17;ink[p+2]+=29;}
  if(foam&&n(x*.7,y*.82,4)+f>1.35){ink[p]=Math.round(ink[p]*.76+48);ink[p+1]=Math.round(ink[p+1]*.74+58);ink[p+2]=Math.round(ink[p+2]*.72+65);}
  if(!classicSample){
   const rr=ink[p],gg=ink[p+1],bb=ink[p+2], luminance=.29*rr+.55*gg+.16*bb;
   const mute=wet?.09:material==='grass'?.09:material==='dirt'?.17:.17;
   const dim=wet?.92:material==='beach'?.98:near?.94:.98;
   ink[p]=(rr*(1-mute)+luminance*mute)*dim+(material==='grass'?3:0);
   ink[p+1]=(gg*(1-mute)+luminance*mute)*dim;
   ink[p+2]=(bb*(1-mute)+luminance*mute)*dim+(wet?1:0);
   if(material==='grass'){
    const glade=Math.sin(x*.032+y*.021)+.53*Math.sin(y*.053-x*.023);
    const blade=tuft>.44&&f>.35;
    if(glade>.36&&blade){ink[p]+=2;ink[p+1]+=4;ink[p+2]+=1}
    else if(glade<-.60&&tuft<-.42){ink[p]-=1;ink[p+1]-=2;}
   }
   // Narrow lit rims make the river readable without bleaching the banks.
   if(wet&&foam&&f>.73&&Math.sin(x*.097-y*.188)>.43){
    ink[p]+=11;ink[p+1]+=22;ink[p+2]+=19;
   }
  }
 }
 }
 yield;
 const broadGround=makeCanvas();broadGround.width=groundW;broadGround.height=groundH;
 broadGround.getContext('2d').putImageData(image,0,0);
 // Large worlds sample at an eight-pixel pitch. Interpolate the broad ground
 // only, so those samples never become big squares; paths, trees and sprites
 // are still drawn separately at their normal crisp pixel-art resolution.
 c.imageSmoothingEnabled=!classicSample;
 c.imageSmoothingQuality='low';
 c.drawImage(broadGround,0,0,pw,ph);
 c.imageSmoothingEnabled=false;
 const lights=[];
 const shoreRand=rng(95711);
 for(let y=8;y<ph-8;y+=7){if(y%4===0)yield;for(let x=8;x<pw-8;x+=8){
  const px=x+Math.floor(shoreRand()*6),py=y+Math.floor(shoreRand()*5);
  if(isWet(px-3,py)&&isWet(px+3,py)&&isWet(px,py+3)){
   if(shoreRand()<.16&&terrain(Math.floor(px/32),Math.floor(py/32))==='water')lights.push([px,py,Math.floor(shoreRand()*9)]);
   continue;
  }
  if(classicPack||isWet(px,py)||shoreRand()>.24||!(isWet(px+5,py)||isWet(px-5,py)||isWet(px,py+5)))continue;
  const cx=Math.floor(px/32),cy=Math.floor(py/32);
  if(terrain(cx,cy)!=='grass'||LANDMARKS.some(m=>m.x===cx&&m.y===cy)||[cy-1,cy,cy+1].some(q=>scenario.bridges.includes(q)&&Math.abs(cx-riverColumn(q))<=1))continue;
  if(snow&&shoreRand()>.66&&adventureProp(c,8,px,py+2,10+shoreRand()*5,8+shoreRand()*4,shoreRand()>.48,adventureAtlas))continue;
  if(snow||shoreRand()<.47){
   box(c,px-4,py,10,2,'#383f3b91');
   poly(c,snow?'#b1b8b4':'#777665',[[px-4,py],[px-2,py-4],[px+2,py-5],[px+5,py-1],[px+3,py+1]]);
   box(c,px-1,py-4,3,1,snow?'#e3e6e0':'#9a947a');
  }else{
   box(c,px-3,py,9,2,'#6e6b3da4');
   for(let j=0;j<5;j++){
    const stem=3+Math.floor(shoreRand()*6), k=px+j-2;
    box(c,k,py-stem,1,stem+1,j%2?'#5e7245':'#3b5737');
    if(j%2===0)box(c,k,py-stem,1,2,'#9b9651');
   }
  }
 }
 }
 yield;
 const roads=roadPaths(), crossed=new Set(roads.flat().map(p=>p.y*W+p.x));
 const peaks=classicPack?null:ridgePeaks(W,H,terrain);
 if(!classicPack)drawDetails(c,meadowDetails({width:W,height:H,terrain,road:crossed,landmarks:LANDMARKS,wet:isWet,snow}),snow);
 for(const p of roads){
  const pts=roadCenterline(p,terrain,!!classicPack);
  const curveRoad=()=>{c.beginPath();c.moveTo(...pts[0]);
    for(let j=1;j<pts.length-1;j++){
      const a=pts[j],b=pts[j+1],wiggle=classicPack?Math.sin(j*2.32)*2.1:0;
      c.quadraticCurveTo(a[0]+wiggle,a[1]-wiggle,(a[0]+b[0])/2,(a[1]+b[1])/2);
    }
    if(pts.length>1)c.lineTo(...pts.at(-1));
 };
 const roadColors=classicPack?[[9,'#513522',.41],[6,'#986038',.74],[3,'#c79b66',.75],[2,'#a77c4c',.66]]:
 [[10,snow?'#7e8a83':'#695132',.42],[7,snow?'#aa9a87':'#906a42',.8],[4,snow?'#beae94':'#a5784b',.85],[2,snow?'#cbbc9e':'#bd935f',.65]];
 for(const [w,col,alpha] of roadColors){
   curveRoad();c.lineWidth=w;c.strokeStyle=col;c.globalAlpha=alpha;c.setLineDash(w===2?[7,2,4,1]:[]);c.stroke();
 }
 c.globalAlpha=1;c.setLineDash([]);
 // Fine stone flecks follow the existing passable road, never become another route.
 if(!classicPack)for(let j=1;j<p.length;j++){
  const [x,y]=pts[j],[ax,ay]=pts[j-1];
  for(let k=0;k<5;k++){
   const t=.05+.88*rand(), px=ax+(x-ax)*t,py=ay+(y-ay)*t;
   if(!isWet(Math.round(px),Math.round(py)))box(c,px+(rand()-.5)*3,py+(rand()-.5)*3,1+(k%3===0),1,k%3===0?'#e6c491a3':'#533d2a78');
  }
 }
 }
 if(!classicPack){
  for(let y=0;y<H;y++){yield;for(let x=0;x<W;x++){
   const kind=terrain(x,y);
   if((kind==='rock'||kind==='pine')&&retropaint){
    const v=kind==='rock'?'stone':snow?'snow':'grass';
    for(let j=0;j<38;j++){
     const angle=rand()*6.283, radius=Math.sqrt(rand()), px=x*32+16+Math.cos(angle)*radius*20, py=y*32+23+Math.sin(angle)*radius*13;
     if(isWet(Math.round(px),Math.round(py)))continue;
     const [r,g,b]=retropaint(v,Math.round(px),Math.round(py),txel);
     box(c,px,py,1+Math.floor(rand()*3),1+Math.floor(rand()*2),'rgba('+Math.round(r*.74)+','+Math.round(g*.78)+','+Math.round(b*.72)+',.72)');
    }
   }
   if(kind==='rock'||kind==='pine')contourShadow(c,x*32+15,y*32+28,kind==='rock'?33:24,kind==='rock'?26:18,snow?'#26394a':'#142421');
  }
  }
  yield;
  for(const m of LANDMARKS)if(!m.resource&&m.icon!=='chest'){
   const [x,y]=coords(m);
   contourShadow(c,x,y+4,m.icon==='castle'||m.icon==='keep'?38:22,m.icon==='castle'||m.icon==='keep'?27:17,snow?'#3b4c61':'#303125');
  }
 }
 for(let y=0;y<H;y++){yield;for(let x=0;x<W;x++){
  const t=terrain(x,y),a=x*32,b=y*32;
  c.save();
  if(t==='pine'&&classicPack){
   const f=rand(), native=snow?'TRESNOW':f<.38?'TREDECI':'TREFIR', id=[21,22,25,27,28,33,35][Math.floor(rand()*7)];
   if(!objectFromClassic(c,native,id,a+16,b+31))oldGrowth(c,a+16,b+30,29,rand,snow,f<.38,false);
  }
  if(t==='rock'){
   const f=rand(), dirt=zone(a+16,b+16), native=classicPack?(snow?'MTNSNOW':dirt?'MTNDIRT':'MTNGRAS'):null;
   if(peaks&&!peaks.has(y*W+x)){
    // The low, shaded rock bed still marks blocked ground. Nearby peak art
    // supplies the skyline without a second full silhouette.
    const px=a+16+(f-.5)*6,py=b+26;
    poly(c,snow?'#838e91':'#444139',[[a+1,b+28],[a+3,b+20],[a+11,b+16],[a+21,b+18],[a+30,b+25],[a+27,b+30]]);
    poly(c,snow?'#bbc4c6':'#78664f',[[a+3,b+21],[a+11,b+16],[a+21,b+18],[a+16,b+22],[a+8,b+23]]);
    rock(c,px,py,.51+f*.17);c.restore();continue;
   }
   const ix=native==='MTNSNOW'?[24,25,35,57]:native==='MTNDIRT'?[24,25,45,46]:[24,25,53,54];
   if(!native||!objectFromClassic(c,native,ix[Math.floor(f*4)],a+16,b+32)){
    if(!classicPack){
     const rockNear=(px,py)=>px>=0&&py>=0&&px<W&&py<H&&terrain(px,py)==='rock';
     c.filter='none';ridgeChain(c,a+16,b+30,snow,dirt,x*19+y*11,[rockNear(x-1,y),rockNear(x+1,y),rockNear(x,y+1)]);
     c.restore();continue;
    }
    const z=38+f*18;
    c.filter='none';
    const front=y===H-1||terrain(x,y+1)!=='rock';
    if(front&&!snow)adventureProp(c,8,a+9,b+35,16+f*7,12+f*4,f>.5,floraAtlas);
    const ridge=adventureProp(c,snow?5:4,a+16+(f-.5)*8,b+34,z+10,z*(.91+f*.22),f>.49,floraAtlas);
    if(ridge){c.restore();continue}
    if(!snow&&f>.25&&adventureProp(c,8,a+16,b+34,z+7,z*(.92+f*.19),f>.62)){c.restore();continue}
    if(paintedTerrain(c,snow?5:dirt?4:3,a+16,b+33,z,z*(.83+f*.20),f>.62)){c.restore();continue}

    if(!snow&&!dirt)c.filter='saturate(.8) hue-rotate(50deg) brightness(.69)';
    if(!stamp(c,atlas,mapCells.rocks,a+16-z/2,b+30-z,z,z,3,rand()<.5)){rock(c,a+13,b+17,1+rand()*.4);rock(c,a+23,b+28,1+rand()*.45)}
   }
  }
  c.restore();
  if(!classicPack&&t==='grass'&&!LANDMARKS.some(m=>m.x===x&&m.y===y)&&rand()<.38){
   const xx=a+4+Math.floor(rand()*24),yy=b+6+Math.floor(rand()*23);
   if(adventureProp(c,snow?8:rand()>.57?7:8,xx,yy+1,11+rand()*7,7+rand()*7,rand()>.55,floraAtlas))continue;
   if(!snow&&rand()<.22&&paintedTerrain(c,(isWet(a+10,b+16)||isWet(a+24,b+16))?7:6,xx,yy,13+rand()*8,13+rand()*7))continue;
   if(rand()<.48){box(c,xx-2,yy+1,8,2,snow?'#a6b9c3':'#305738');box(c,xx,yy-2,5,4,snow?'#afb5b0':'#747d60');box(c,xx+1,yy-3,3,2,snow?'#e0e5dc':'#b1a988')}
   else if(!snow){for(let d=0;d<3;d++){box(c,xx+2*d,yy+((d+1)%2),1,3,'#648f42');box(c,xx+2*d,yy-1+((d+1)%2),2,2,coast?'#f1c675':'#d5ad46')}}
  }
 }
 }
 yield;
 if(!classicPack){
  drawWoodland(c,woodlandPlan({width:W,height:H,terrain,roadAt:(x,y)=>crossed.has(y*W+x),landmarks:LANDMARKS,look}));
  // Front-lit silhouettes at the edge of a grove; no new obstacles or road obstructions.
  const glints=rng(2841);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
   if(terrain(x,y)!=='grass'||terrain(x,y-1)!=='pine'||crossed.has(y*W+x)||LANDMARKS.some(m=>m.x===x&&m.y===y)||glints()>.64)continue;
   const a=x*32+8+glints()*15,b=y*32+7+glints()*8;
   if(isWet(Math.round(a),Math.round(b)))continue;
   for(let j=0;j<6;j++){
    const px=a+(glints()-.5)*16,py=b+(glints()-.5)*10;
    box(c,px,py,1.5,1,snow?'#ebeeebba':j%3===0?'#d5b7779c':'#99a85f9e');
    if(j%2===0)box(c,px,py+1,1,2,snow?'#74868a55':'#5f773c9a');
   }
  }
 }
 for(let y=0;y<H;y++){const x=riverColumn(y);if(terrain(x,y)==='bridge')drawRiverBridge(c,x,y,isWet,snow)}
 return {canvas:tile,lights};
}
export function renderTerrainBase(){
 const gen=terrainLayers();let frame;
 do{frame=gen.next()}while(!frame.done);
 return frame.value;
}
function resetTerrain(){
 terrainJob?.complete(false);terrainJob=null;
 cachedMap?.close?.();cachedMap=null;cachedDetail=false;waterLights=[];
}
export const adventureTerrainReady=()=>!!cachedMap&&cachedDetail&&cachedScenario===scenario&&cachedFord===oldFordOpen;
export function prepareAdventureTerrain(s){
 if(adventureTerrainReady())return Promise.resolve(true);
 if(cachedScenario!==scenario||cachedFord!==oldFordOpen){
  resetTerrain();cachedScenario=scenario;cachedFord=oldFordOpen;
 }
 if(!terrainJob)queueTerrain(s);
 return terrainJob.ready;
}
function quickTerrain(){
 const out=makeCanvas();out.width=W*16;out.height=H*16;
 const ctx=out.getContext('2d');ctx.setTransform(.5,0,0,.5,0,0);
 const snow=scenario.look==='snow', tint=snow?
  {grass:'#c3cac4',pine:'#68807d',rock:'#888f90',water:'#446d85',bridge:'#88755b'}:
  {grass:'#517443',pine:'#3b613d',rock:'#797565',water:'#355e72',bridge:'#8b7751'};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const kind=terrain(x,y);
  box(ctx,x*32,y*32,32,32,(kind==='bridge'?tint.grass:tint[kind])??tint.grass);
  if(kind==='bridge')box(ctx,x*32+7,y*32,18,32,tint.water);
  if(kind==='pine')for(let i=0;i<4;i++){
   const a=x*32+4+((i*11+x*7+y*3)%23),b=y*32+9+((i*7+y*11)%19);
   poly(ctx,snow?'#546a67':'#2b4f34',[[a-5,b+5],[a,b-8],[a+5,b+5]]);
  }
 }
 for(const road of roadPaths()){
  ctx.beginPath();road.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p.x*32+16,p.y*32+22));
  ctx.strokeStyle=snow?'#a4a199':'#a28b5e';ctx.lineWidth=5;ctx.stroke();
 }
 for(let y=0;y<H;y++){const x=riverColumn(y);if(terrain(x,y)==='bridge')drawRiverBridge(ctx,x,y,null,snow)}
 return out;
}
const currentTerrain=job=>terrainJob===job&&cachedScenario===scenario&&cachedFord===oldFordOpen;
function acceptTerrain(job,base,lights){
 if(!currentTerrain(job)){base?.close?.();return}
 cachedMap?.close?.();cachedMap=base;cachedDetail=true;terrainJob=null;waterLights=lights;
 job.complete(true);artReady();
}
function slicedTerrain(job){
 initialMapArt.then(()=>{
  if(!currentTerrain(job))return;
  const steps=terrainLayers();
  const part=()=>{
   if(!currentTerrain(job))return;
   const end=performance.now()+6;
   do{
    const result=steps.next();
    if(result.done){acceptTerrain(job,result.value.canvas,result.value.lights);return}
   }while(performance.now()<end);
   setTimeout(part,0);
  };
  setTimeout(part,0);
 });
}
function queueTerrain(s){
 const job={ticket:++terrainTicket};
 job.ready=new Promise(resolve=>{job.complete=resolve});
 terrainJob=job;
 if(!classicPack&&!terrainWorkerFailed&&typeof Worker==='function'&&typeof OffscreenCanvas==='function'){
  try{
   if(!terrainWorker){
    terrainWorker=new Worker(new URL('./terrain-worker.mjs?v=113',import.meta.url),{type:'module'});
    terrainWorker.onmessage=({data:{ticket,bitmap,lights,error,stats}})=>{
     const active=terrainJob;
     if(!active||ticket!==active.ticket){bitmap?.close();return}
     if(error){slicedTerrain(active);return}
     if(typeof location!=='undefined'&&new URLSearchParams(location.search).has('qa')&&stats){
      const stage=document.getElementById('layout');if(stage)Object.assign(stage.dataset,stats);
     }
     acceptTerrain(active,bitmap,lights);
    };
    terrainWorker.onerror=()=>{
     terrainWorker?.terminate();terrainWorker=null;terrainWorkerFailed=true;
     if(terrainJob&&!classicPack)slicedTerrain(terrainJob);
    };
   }
   terrainWorker.postMessage({ticket:job.ticket,id:s.scenarioId,classic:s.catalogClassic??false,ford:oldFordOpen});
   return;
  }catch{terrainWorkerFailed=true}
 }
 slicedTerrain(job);
}
function paintTrottingRider(c,id,x,y,w,h,pose,flip,stride){
 if(!riderAtlas?.complete||!riderAtlas.naturalWidth)return false;
 const tw=riderAtlas.naturalWidth/3,th=riderAtlas.naturalHeight/2;
 const left=tw*(id%3),top=th*Math.floor(id/3);
 const knees=Math.round(th*(pose===0?.738:.777)),joint=pose===0?.54:.501;
 const pairs=[[0,joint,-1],[joint,1,1]];
 c.save();c.translate(Math.round(x+(flip?w:0)),Math.round(y));
 if(flip)c.scale(-1,1);
 c.imageSmoothingEnabled=false;
 // Legs below the knee line are animated separately; upper bodies remain painted.
 for(const [u,v,sign] of pairs){
  const a=Math.round(tw*u),b=Math.round(tw*v),weight=sign*stride;
  const dx=Math.round(weight*(pose===0?2.35:.9));
  const dy=-Math.max(0,Math.round(weight*2.0));
  const overlap=Math.round(th*.032);
  c.drawImage(riderAtlas,left+a,top+knees-overlap,b-a,th-knees+overlap,w*u+dx,h*(knees-overlap)/th+dy,w*(v-u),h*(th-knees+overlap)/th);
 }
 c.drawImage(riderAtlas,left,top,tw,knees,0,0,w,h*knees/th);
 c.restore();return true;
}
function sceneRider(c,p,dir,enemy,nativeDir=null){
 const [px,py]=coords(p);
 if(!enemy&&!p.walking){
  poly(c,'#251d13',[[px-16,py+4],[px-9,py-1],[px+10,py-1],[px+17,py+4],[px+10,py+10],[px-10,py+10]]);
  poly(c,'#eccd78',[[px-14,py+4],[px-8,py],[px+9,py],[px+15,py+4],[px+9,py+8],[px-9,py+8]]);
  poly(c,'#59462c',[[px-11,py+4],[px-7,py+2],[px+8,py+2],[px+12,py+4],[px+8,py+6],[px-8,py+6]]);
 }
 contourShadow(c,px,py+4,17,13,'#171d19');
 const moved=py-(p.lift||0);
 const id=(enemy?3:0)+(dir?.pose??0), w=enemy?38:45, h=enemy?37:44;
 const frame=(nativeDir?.index??[18,36,0][dir?.pose??0])+(p.frame??0);
 const flip=nativeDir?.flip??dir?.flip;
 const classical=classicStamp(c,enemy?'BARB32':'KNGT32',frame,px,moved+4,enemy?1:1.12,flip);
 if(classical&&classicPack){
  const flag=classicImage(enemy?'R_FLAG32':'B_FLAG32',frame)?.canvas;
  if(flag&&flag.width>2&&flag.height>2){
   c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(px),Math.round(moved-37));
   if(flip)c.scale(-1,1);c.drawImage(flag,-2,-flag.height+4);c.restore();
  }
 }
 const trotPainted=!classical&&!enemy&&Math.abs(p.trot??0)>.06&&paintTrottingRider(c,id,px-w/2,moved-h*.84,w,h,dir?.pose??0,dir?.flip,p.trot);
 if(!classical&&!trotPainted&&!stamp(c,riderAtlas,id,px-w/2,moved-h*.84,w,h,2,dir?.flip)){
  man(c,px,moved+2,1,enemy?'raider':'hero',enemy?'#b96d5c':'#dfb96a');
 }
 if(!enemy){
  // An amber pennant remains distinct against woods, shoreline and castle stone.

 }
}
function scenery(c,tick,s){
 if(tick==null)return;
 for(const [x,y,n] of waterLights)if((n+tick)%9<2){
  const k=(tick+n)%3;
  box(c,x+k,y,2+n%3,1,(tick+n)%9===0?'#94b2b374':'#819ba544');
 }
 for(const m of LANDMARKS){
  if(s.scouted&&!wasScouted(s,m,W,H))continue;
  const [x,y]=coords(m);
  if(m.icon==='wood'){
   for(let i=0;i<3;i++){
    const f=(tick+m.x+i*3)%9;
    if(f<7)box(c,x+Math.round(f*.65)-6,y-22-f*1.5,2+(f>3),1+(f>4),f<3?'#dfd2ac80':'#bfb7a351');
   }
  }
  if(m.icon==='camp'&&!s.owned[m.id]){
   const t=(tick+m.y)%5;
   box(c,x+10,y+4,5,2,'#36250d9d');
   box(c,x+12,y+3,2,2,'#e392459c');
   if(t!==1)box(c,x+12,y+1,1,2,t===3?'#f3cb7f':'#b97740');
  }
 }
}
let fogMap,fogParty,fogMarks,fogFrom,fogLayer,fogMix,fogTime=0;
function driftFog(c,s,fadeChanges){
 if(!s.scouted)return;
 const pw=W*32,ph=H*32,now=performance.now();
 if(fogMap!==scenario||fogParty!==s||fogMarks!==s.scouted||!fogLayer){
  // A short dissolve on actual discoveries only; changing saves never blends two maps.
  fogFrom=fadeChanges&&fogMap===scenario&&fogParty===s?fogLayer:null;
  const layer=makeCanvas();layer.width=W*5;layer.height=H*5;
  const ctx=layer.getContext('2d'),sample=ctx.createImageData(layer.width,layer.height);
  paintFogPixels(sample.data,W,H,s.scouted);
  ctx.putImageData(sample,0,0);
  fogMap=scenario;fogParty=s;fogMarks=s.scouted;fogLayer=layer;fogTime=now;
 }
 let visible=fogLayer;
 const t=fogRevealProgress(now-fogTime);
 if(fogFrom&&t<1&&fadeChanges){
  const mix=fogMix??=makeCanvas();
  if(mix.width!==fogLayer.width||mix.height!==fogLayer.height){mix.width=fogLayer.width;mix.height=fogLayer.height}
  const f=mix.getContext('2d');
  f.clearRect(0,0,mix.width,mix.height);f.globalAlpha=1-t;f.drawImage(fogFrom,0,0);
  f.globalCompositeOperation='lighter';f.globalAlpha=t;f.drawImage(fogLayer,0,0);
  f.globalAlpha=1;f.globalCompositeOperation='source-over';visible=mix;
 }else fogFrom=null;
 c.imageSmoothingEnabled=true;c.drawImage(visible,0,0,pw,ph);c.imageSmoothingEnabled=false;
}
export function mapArt(canvas,s,focus,visual={}){
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 const pw=W*32,ph=H*32,density=canvas.width/pw;
 c.setTransform?.(density,0,0,density,0,0);
 if(visual.interactive&&!adventureTerrainReady())return false; // Never paint a temporary game map.
 if(!cachedMap||cachedScenario!==scenario||cachedFord!==oldFordOpen){
  resetTerrain();cachedScenario=scenario;cachedFord=oldFordOpen;
  if(visual.interactive){cachedMap=quickTerrain();queueTerrain(s)}
  else if(visual.previewFallback){cachedMap=quickTerrain();cachedDetail=false}
  else{const base=renderTerrainBase();cachedMap=base.canvas;waterLights=base.lights;cachedDetail=true}
 }else if(visual.interactive&&!cachedDetail&&!terrainJob)queueTerrain(s);
 canvas.dataset && (canvas.dataset.ground=cachedDetail?'detailed':'quick');
 c.drawImage(cachedMap,0,0,pw,ph);
 if(visual.tick!=null)scenery(c,visual.tick,s);
 driftFog(c,s,visual.tick!=null);
 if(focus?.length){
  const today=walkBudget(s.hero,focus,s.move).n;let prev=s.hero;
  for(let i=0;i<focus.length;i++){
   const p=focus[i],[x,y]=coords(p),[px,py]=coords(prev);
   const qx=(x+px)/2,qy=(y+py)/2;
   c.save();c.translate(qx,qy);c.rotate(Math.atan2(y-py,x-px));
   poly(c,'#30291dc9',[[-5,-3],[0,-3],[5,0],[0,3],[-5,3],[-2,0]]);
   poly(c,i<today?'#d0f099':'#f09377',[[-3.5,-2.2],[0,-2.2],[4.5,0],[0,2.2],[-3.5,2.2],[-.65,0]]);
   c.restore();prev=p;
  }
 }
 for(const m of LANDMARKS){if(s.scouted&&!wasScouted(s,m,W,H))continue;const [x,y]=coords(m);
  if(!grainShown(s,m)||m.neutral&&roadRelation(s,m).gone||m.artifact&&s.caches[m.id])continue;
  if(m.neutral){
   const f=roadRelation(s,m),h=f.ally==='player'?'#87bc78':f.ally==='rival'?'#cb7868':f.pass?'#e0c17a':'#e1cdb0';
   contourShadow(c,x,y+1,13,6,'#242918');
   if(m.diplomacy||m.surrender){
    if(peasantArt?.naturalWidth)c.drawImage(peasantArt,x-15,y-27,22,30);
    else man(c,x-5,y,-1+2,'ward','#c3a176');
    c.save();c.globalAlpha=.83;man(c,x+5,y,1,'ward','#b79a6d');c.restore();
   }else if(m.company){
    const [front,back]=m.units.map(([key])=>key);
    man(c,x-7,y-2,.81,back??front,'#9c694b');
    man(c,x+2,y+2,1.05,front,'#a3644f');
   }else{
    sites(c,{...m,icon:'camp'},x,y,false);
   }
   box(c,x+9,y-21,1.5,23,'#4c3928');
   poly(c,h,[[x+10,y-21],[x+20,y-19],[x+18,y-14],[x+10,y-16]]);
   continue;
  }
  if(m.id==='road-grain'){
   for(let i=0;i<3;i++){const px=x-7+i*6,py=y+Math.abs(i-1)*3;poly(c,'#a98954',[[px-4,py+3],[px-3,py-4],[px+2,py-7],[px+5,py],[px+4,py+3]]);box(c,px-1,py-5,4,2,'#e2c587');}
   continue;
  }
  sites(c,m,x,y,!!(s.owned[m.id]||s.caches[m.id]));
  if(m.strategic==='mine'&&strategicOwner(s,m)){
   box(c,x+11,y-16,1,16,'#423225');
   poly(c,strategicOwner(s,m)==='player'?'#a5be70':'#cf8071',[[x+12,y-16],[x+20,y-14],[x+18,y-8],[x+12,y-10]]);
  }
  if(s.owned[m.id])box(c,x-4,y+10,8,3,'#ebc76e');if(m.id==='home'&&scenario.faction&&scenario.faction!=='knight')box(c,x-4,y+10,8,3,kingdom(scenario.faction).color);}
 if(visual.rivalPosition||heroCanSeeRival(s)){
  c.save();c.globalAlpha=visual.rivalPosition?.alpha??1;
  sceneRider(c,visual.rivalPosition??s.rival,visual.rivalHeading,true,visual.nativeRivalHeading);c.restore();
 }
 else if(s.rivalSight&&s.rival?.alive&&wasScouted(s,s.rivalSight,W,H)){
  const [x,y]=coords(s.rivalSight);
  c.save();c.globalAlpha=.74;contourShadow(c,x,y+3,11,5,'#2b2522');
  box(c,x-2,y-14,1.7,18,'#4f4040');
  poly(c,'#d5a291',[[x,y-14],[x+10,y-12],[x+8,y-7],[x,y-8]]);
  c.restore();
 }
 const convoy=caravanAt(s);
 if(convoy&&(!s.scouted||wasScouted(s,convoy,W,H))){
  const [x,y]=coords(convoy);
  poly(c,'#231c19a8',[[x-14,y+7],[x+12,y+7],[x+15,y+11],[x-10,y+12]]);
  box(c,x-12,y,23,5,'#41291d');box(c,x-8,y-6,15,8,'#62412b');
  poly(c,'#322419',[[x-10,y-3],[x-9,y-9],[x-4,y-12],[x+4,y-12],[x+9,y-9],[x+10,y-3]]);
  poly(c,'#b88c51',[[x-8,y-4],[x-7,y-9],[x-3,y-11],[x+3,y-11],[x+7,y-9],[x+8,y-4]]);
  box(c,x-6,y-8,3,4,'#dcc18b');box(c,x+4,y-8,2,4,'#91613b');
  for(const w of [-7,6]){box(c,x+w-2,y+3,5,6,'#211811');box(c,x+w-1,y+4,3,3,'#bd945d');}
  box(c,x+9,y-17,1,16,'#302317');poly(c,'#e4bd6e',[[x+10,y-17],[x+18,y-15],[x+10,y-12]]);
 }
 if(oldFordOpen){
  const [x,y]=coords({x:riverColumn(OLD_FORD_ROW),y:OLD_FORD_ROW});box(c,x+11,y-13,2,12,'#402d1a');
  poly(c,'#d1d689',[[x+13,y-13],[x+19,y-11],[x+13,y-8]]);
 }
 const idle=s.heroReserve?.hero;
 if(idle&&(idle.x!==s.hero.x||idle.y!==s.hero.y)&&(idle.x!==LANDMARKS[0].x||idle.y!==LANDMARKS[0].y)){
  c.save();c.globalAlpha=.82;sceneRider(c,idle,{pose:0,flip:false},false,{index:18,flip:false});c.restore();
 }
 const position=visual.heroPosition??s.hero;
 const atCastle=!visual.heroPosition&&s.hero.x===LANDMARKS[0].x&&s.hero.y===LANDMARKS[0].y;
 const gate=atCastle?1:visual.heroPosition?.gate??0;
 const presented=gate?{...position,x:position.x+.22*gate,y:position.y+.29*gate}:position;
 sceneRider(c,presented,visual.heroHeading,false,visual.nativeHeroHeading);
 if(canvas.dataset)canvas.dataset.heroPosition=atCastle?'inside-castle':'on-map';

 if(focus?.length&&![...LANDMARKS,convoy].some(m=>m&&m.x===focus.at(-1).x&&m.y===focus.at(-1).y)){
  const [x,y]=coords(focus.at(-1)), reachable=walkBudget(s.hero,focus,s.move).n===focus.length;
  const cross=()=>{c.beginPath();c.moveTo(x-7,y-7);c.lineTo(x+7,y+7);c.moveTo(x+7,y-7);c.lineTo(x-7,y+7)};
  cross();c.strokeStyle='#2c2219';c.lineWidth=5;c.stroke();
  cross();c.strokeStyle=reachable?'#d0f099':'#f09377';c.lineWidth=2.5;c.stroke();
  c.lineWidth=1;
 }

 c.strokeStyle='#272e24';for(let i=0;i<4;i++)c.strokeRect(i,i,pw-1-i*2,ph-1-i*2);
}
export function townMountedPortrait(canvas){
 if(!canvas)return;
 const c=canvas.getContext('2d');
 c.clearRect(0,0,canvas.width,canvas.height);
 c.save();c.translate(canvas.width*.5-16,canvas.height-8-16);
 sceneRider(c,{x:0,y:0,walking:true},{pose:0,flip:false},false,{index:18,flip:false});
 c.restore();
}
export function vista(canvas,hero=false){
 const c=canvas.getContext('2d'),r=rng(230871);c.imageSmoothingEnabled=false;
 for(let y=0;y<210;y+=2){box(c,0,y,600,2,y<130?'hsl('+(25+y/9)+' 34% '+(23+y/4.3)+'%)':'#2f432e')}
 box(c,462,48,37,37,'#ebb56e');box(c,457,55,47,22,'#ebb56e');box(c,467,42,27,50,'#ebb56e');
 for(let n=0;n<3;n++){
  const pts=[[0,172]];for(let x=0;x<=600;x+=12)pts.push([x,100+16*n+Math.sin(x/(45+9*n)+n)*13+Math.cos(x/(22+n))*7]);pts.push([600,174]);
  poly(c,['#76625a','#555c4a','#3e513f'][n],pts);
 }
 for(let i=0;i<145;i++){const x=r()*600,y=145+r()*66;box(c,x,y,2+r()*6,1+r()*3,r()>.38?'#59623f':'#324232')}
 for(let i=0;i<22;i++){const x=i*29+r()*10;if(x<160||x>429)pine(c,x,165+r()*35,2.5+r()*2.5)}
 if(hero){
  box(c,235,179,131,7,'#252d24');
  if(!stamp(c,battleUnits,2,219,15,174,174,3))man(c,303,172,5.1,'hero','#deb46a');
 }else{fort(c,305,161,3,'#a74733');fort(c,213,173,1.28,'#8b6743');fort(c,406,173,1.28,'#8b6743');poly(c,'#8f8154',[[297,169],[315,169],[363,210],[237,210]]);}
 c.strokeStyle='#2d2b1f';c.strokeRect(2,2,596,206)
}
export const metrics={sx:20,sy:58,cw:71,ch:61,row:48,w:720,h:342};
const classicMelee={ward:'PEASANT',bow:'ARCHER',rider:'CAVALRYR',raider:'GOBLIN',slinger:'ORC',guard:'OGRE',pike:'PIKEMAN',sword:'SWORDSMN',paladin:'PALADIN'};
const meleeArt={ward:0,bow:1,rider:2,raider:3,slinger:4,guard:5,pike:6,sword:7,paladin:8};
const kingdomSprites=new Map();
function battleRealmArt(path){
 if(!path||typeof Image==='undefined')return null;
 if(!kingdomSprites.has(path))kingdomSprites.set(path,artImage('kingdom-units/'+path+'.svg',artReady)[0]);
 const pic=kingdomSprites.get(path);
 return pic.complete&&pic.naturalWidth?pic:null;
}
function animateBattleSprite(c,paint,x,y,pose){
 const motion=pose?.gait;
 if(!motion||motion.fade<.025){paint();return;}
 const {kind,stride,step,fade}=motion, dir=pose.facing;
 const segment=(rect,center,rotate,dx=0,dy=0)=>{
  c.save();c.translate(center[0]+dx,center[1]+dy);c.rotate(rotate);c.translate(-center[0],-center[1]);
  c.beginPath();c.rect(...rect);c.clip();paint();c.restore();
 };
 if(kind==='wing'){
  const flap=stride*.18;
  segment([x-57,y-80,54,88],[x-4,y-32],-flap,0,-2.3*step);
  segment([x+3,y-80,54,88],[x+4,y-32],flap,0,-2.3*step);
  segment([x-11,y-80,22,88],[x,y-37],.04*dir*fade,0,0);
 }else if(kind==='hoof'){
  const hip=y-17;
  segment([x-54,hip-2,56,30],[x-12,hip],.25*stride,2.5*stride,-Math.max(0,-step)*4);
  segment([x-1,hip-2,55,30],[x+12,hip],-.25*stride,-2.5*stride,-Math.max(0,step)*4);
  segment([x-54,y-80,108,66],[x,y-19],.035*dir*fade+.034*step,0,-.9*step);
 }else{
  const hip=y-19, shoulder=y-33;
  segment([x-44,hip-2,47,33],[x-3,hip],stride*.28,1.6*stride,-Math.max(0,-step)*3);
  segment([x-2,hip-2,46,33],[x+3,hip],-stride*.28,-1.6*stride,-Math.max(0,step)*3);
  // The upper silhouette rocks against the leg cycle; its outer strips swing at the shoulder.
  segment([x-44,y-80,38,65],[x-8,shoulder],-.11*stride,0,0);
  segment([x+6,y-80,38,65],[x+8,shoulder],.11*stride,0,0);
  segment([x-9,y-80,18,65],[x,hip],dir*.047*fade+.03*stride,0,0);
 }
}
function drawAimingHands(c,x,y,pose,enemy){
 const {amount,drawn,release,weapon,tilt}=pose.aim;
 if(amount<.03)return;
 const team=enemy?'#97705a':'#a99c6c',skin='#cfaa80';
 const hand=(x,y)=>{box(c,x-2,y-2,5,4,skin);box(c,x-2,y-2,3,1,'#e8c097')};
 const stroke=(points,color,width)=>{
  c.beginPath();points.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.strokeStyle=color;c.lineWidth=width;c.stroke();
 };
 const arm=(shoulder,elbow,grip)=>{
  stroke([shoulder,elbow,grip],'#3b3023',6);stroke([shoulder,elbow,grip],team,4);hand(...grip);
 };
 c.save();c.translate(x,y-29);c.scale(pose.facing,1);c.rotate(tilt*amount);c.globalAlpha=amount;c.lineCap='square';c.lineJoin='round';
 if(weapon==='bow'){
  const pull=7+19*drawn, bx=26+release*2, by=(1-amount)*12;
  arm([-3,-1],[7,3],[bx-1,by]);arm([-5,-4],[1,-8],[bx-pull,by-1]);
  c.beginPath();c.moveTo(bx-5,by-18);c.quadraticCurveTo(bx+10,by-6,bx+3,by+4);c.quadraticCurveTo(bx,by+12,bx-5,by+18);
  c.strokeStyle='#432d1c';c.lineWidth=4;c.stroke();c.strokeStyle='#bd9157';c.lineWidth=2;c.stroke();
  stroke([[bx-5,by-17],[bx-pull,by-1],[bx-5,by+17]],'#e5d6b2',1);
  if(drawn>.25){stroke([[bx-pull,by-1],[bx+13,by-1]],'#b68e5f',1.5);poly(c,'#d9dce0',[[bx+15,by-1],[bx+10,by-3],[bx+10,by+1]]);}
 }else if(weapon==='sling'){
  const swing=-1.95+3.15*release, pull=19+6*drawn;
  const grip=[12+13*release,-13+7*release],rock=[grip[0]+Math.cos(swing)*pull,grip[1]+Math.sin(swing)*pull];
  arm([-2,0],[5,-11],grip);
  if(drawn>.22){stroke([grip,rock],'#d0ad7a',1.6);box(c,rock[0]-2,rock[1]-2,4,4,'#caad87');}
 }else{
  const grip=[5+17*release,-12+12*release];
  arm([-1,1],[5,-7],grip);
  if(drawn>.25){
   if(weapon==='bolt'){c.save();c.globalAlpha=.74;c.shadowBlur=8;c.shadowColor='#d1b5fb';box(c,grip[0]+2,grip[1]-3,6,6,'#ddcafa');c.restore();}
   else{poly(c,'#a09280',[[grip[0]-3,grip[1]-1],[grip[0],grip[1]-7],[grip[0]+7,grip[1]-6],[grip[0]+6,grip[1]+2]]);}
  }
 }
 c.restore();
}
function drawBattleShot(c,p){
 c.save();c.translate(p.x,p.y);
 if(p.kind==='magic'||p.weapon==='bolt'){
  c.fillStyle='#f7cd72';c.shadowColor=c.fillStyle;c.shadowBlur=10;
  c.beginPath();c.arc(0,0,4.7,0,Math.PI*2);c.fill();
 }else if(p.weapon==='bow'){
  c.rotate(p.angle);
  c.strokeStyle='#402a1f';c.lineWidth=3;c.beginPath();c.moveTo(-16,0);c.lineTo(5,0);c.stroke();
  c.strokeStyle='#efcf82';c.lineWidth=1.35;c.stroke();
  poly(c,'#dde5df',[[7,0],[1,-3],[1,3]]);poly(c,'#e7d5ac',[[-13,0],[-18,-3],[-17,0],[-18,3]]);
 }else{
  c.rotate(p.angle);poly(c,'#4b4239',[[4,-1],[2,-4],[-3,-3],[-4,1],[-1,4],[3,3]]);
  poly(c,'#d0b89b',[[3,-1],[1,-3],[-2,-2],[-3,0]]);
 }
 c.restore();
}
export function field(canvas,b,motion){
 const c=canvas.getContext('2d'),r=rng(4698);
 const w=metrics.w,h=metrics.h,scale=canvas.width===w*2?2:1;
 c.setTransform?.(scale,0,0,scale,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 const winter=scenario.look==='snow';
 const classical=classicPack?classicImage(winter?'CBKGSNTR':'CBKGGRTR',0,true)?.canvas:null;
 if(classical){c.imageSmoothingEnabled=false;c.drawImage(classical,0,0,w,h)}
 else if(battleLands?.complete&&battleLands.naturalWidth){
  const ch=battleLands.naturalHeight/2;
  c.drawImage(battleLands,0,winter?ch:0,battleLands.naturalWidth,ch,0,0,w,h);
 }else{
  box(c,0,0,w,h,winter?'#afc0c3':'#69735a');box(c,0,0,w,61,winter?'#828e90':'#b8a789');
  for(let i=0;i<28;i++){const x=i*26;pine(c,x,62+i%4*6,1.2+r()*1.9)}
  for(let i=0;i<420;i++){const x=r()*w,y=73+r()*265;box(c,x,y,1+r()*4,1,winter?'#758f926a':r()>.55?'#8e956360':'#52634b50')}
 }
 if(b.target==='keep'||b.target==='defense'){
  const center=b.target==='keep'?651:59;
  c.save();c.globalAlpha=.78;
  box(c,center-60,15,120,41,winter?'#627078':'#69645b');
  for(let i=0;i<12;i++)box(c,center-58+i*10,11,6,8,winter?'#a7acad':'#a3987b');
  for(let i=0;i<4;i++)for(let j=0;j<11;j++)box(c,center-57+j*11+(i%2)*4,22+i*8,7,1,winter?'#a5a9a685':'#aa9b766e');
  if(!adventureProp(c,b.target==='keep'?1:0,center,57,87,72))fort(c,center,47,1.25,b.target==='keep'?'#8b503c':'#516c83',b.target==='keep');
  c.restore();
 }
 const a=active(b),settled=outcome(b),valid=!settled&&!motion&&a.team==='p'?moves(b,a):[],attack=!settled&&!motion&&a.team==='p'?targets(b,a):[];
 const {cw,ch,sx,sy,row}=metrics;
 const pts=(px,py)=>[[px+cw/2,py],[px+cw-1,py+ch/4],[px+cw-1,py+ch*3/4],[px+cw/2,py+ch],[px,py+ch*3/4],[px,py+ch/4]];
 function outline(points,color,weight){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  c.strokeStyle=color;c.lineWidth=weight;c.stroke();
 }
 for(let j=0;j<BH;j++)for(let i=0;i<BW;i++){
  const x=sx+(i+(j%2)*.5)*cw,y=sy+j*row, p=pts(x,y);
  outline(p,winter?'#2a424227':'#42391f2e',.85);
  if(valid.some(v=>v.x===i&&v.y===j)){
   poly(c,winter?'#f5dc8f31':'#fee3a939',p);
   outline(p,'#eec88780',1.35);
  }
  if(!settled&&!motion&&a.x===i&&a.y===j)outline(p,'#fff0ae',1.65);
 }
 if(canvas.dataset){
  canvas.dataset.shotPhase=motion?.aim?(motion.projectile?'flight':motion.aim.amount>.02?'aim':'ready'):'idle';
  canvas.dataset.shotWeapon=motion?.aim?.weapon??'';
  canvas.dataset.gait=motion?.gait?.kind??'';
 }
 const feet=u=>motion?.id===u.id?motion.y:sy+u.y*row+ch*.65;
 for(const u of [...b.units].filter(u=>u.hp>0).sort((p,q)=>feet(p)-feet(q))){
  const pose=motion?.id===u.id?motion:null;
  const x=pose?.x??sx+(u.x+.5+(u.y%2)*.5)*cw, ground=feet(u),y=ground-(pose?.lift??0), co=u.team==='p'?'#ddb77c':'#c17c61', target=attack.includes(u);
  if(target){const p=pts(x-cw/2,sy+u.y*row);poly(c,'#9e423c40',p);outline(p,'#d78e76',1.4)}
  contourShadow(c,x,ground+1,30,16,winter?'#24323a':'#23261b');
  const mounted=u.key==='rider'||u.key==='paladin',size=mounted?70:u.key==='pike'?67:59;
  const base=u.key==='guest-peasants'?'ward':u.key.split('~')[0],realmSprite=battleRealmArt(battleSpec(u).art);
  if(u.key.includes('~'))contourShadow(c,x,y+2,18,12,'#e4b85b');
  const facingLeft=pose?.aim||pose?.gait?pose.facing<0:u.team==='e';
  const lean=pose?.aim?pose.facing*(pose.aim.amount*1.8-pose.aim.release*2.8):0;
  c.save();c.translate(lean,0);
  const sprite=()=>{if(realmSprite){c.save();c.translate(x,y);if(facingLeft)c.scale(-1,1);c.drawImage(realmSprite,-27,-60,54,63);c.restore();}
  else if((u.key==='guest-peasants'||u.key==='ward'&&u.team==='p')&&peasantArt?.naturalWidth&&!classicPack){c.drawImage(peasantArt,x-22,y-49,44,52);}
  else if(!classicStamp(c,classicMelee[base],1,x,y+2,.76,facingLeft)&&!stamp(c,battleUnits,meleeArt[base]??0,x-size*.5,y-size*.90,size,size,3,facingLeft))man(c,x,y,2.05,base,co);};
  animateBattleSprite(c,sprite,x,y,pose);c.restore();
  if(pose?.aim)drawAimingHands(c,x+lean,y,pose,u.team==='e');
  if(motion?.targetId===u.id&&motion.impact>0){
   c.save();c.globalAlpha=motion.impact;c.strokeStyle='#fff1c2';c.lineWidth=2;
   c.beginPath();c.moveTo(x-13,y-29);c.lineTo(x+13,y-40);c.moveTo(x-10,y-42);c.lineTo(x+10,y-25);c.stroke();c.restore();
  }
  const tag=y+8;
  poly(c,u.team==='p'?'#563d25':'#572b25',[[x-14,tag],[x+14,tag],[x+13,tag+11],[x,tag+16],[x-13,tag+11]]);
  box(c,x-13,tag,26,1,co);
  c.font='bold 12px Georgia';c.textAlign='center';c.fillStyle='#fff2cc';c.fillText(count(u),x,tag+11);c.textAlign='left';
 }
 if(motion?.projectile)drawBattleShot(c,motion.projectile);
}

export function catalogArt(canvas,m,sample){
 if(!canvas?.getContext)return;
 const c=canvas.getContext('2d');const coast={water:'#135da6',bridge:'#e4b374',rock:'#948774',grass:'#428549',pine:'#1e5638'};
 const colors=m.look==='snow'?{...coast,grass:'#d0dfdf',pine:'#55816f',rock:'#a6afac'}:coast;
 c.imageSmoothingEnabled=false;
 const cols=m.width??24,rows=m.height??16;
 const dx=canvas.width/cols,dy=canvas.height/rows;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)box(c,x*dx,y*dy,dx+.5,dy+.5,colors[sample(x,y,m)]);
 for(const tile of m.landmarks.filter(v=>['castle','keep','shrine'].includes(v.icon))){
  box(c,tile.x*dx+.5,tile.y*dy+.5,dx-1,dy-1,tile.icon==='keep'?'#dc715f':tile.icon==='castle'?'#ffdb89':'#ce9be5');
 }
}
// A small terrain chart. Plot only surveyed geometry, not a tint over secret landmarks.
export function miniArt(canvas,s,view){
 const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height, dx=w/W,dy=h/H;
 c.clearRect(0,0,w,h);c.fillStyle='#393e3e';c.fillRect(0,0,w,h);
 c.strokeStyle='#4b504d';c.lineWidth=1;
 for(let x=8;x<w;x+=22){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
 for(let y=8;y<h;y+=22){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
 const snow=scenario.look==='snow', pal=snow
 ?{grass:['#bacbc1','#c9d7cc','#b4c4ba'],pine:['#546f62','#607e6d','#496459'],rock:['#929997','#a2aaa7','#858d8a'],water:['#365975','#3d6281','#325675']}
 :{grass:['#789064','#819768','#768555'],pine:['#425f44','#4c6a4d','#3d563d'],rock:['#958470','#aa9e86','#857966'],water:['#3b6070','#406a78','#345969']};
 const known=(x,y)=>wasScouted(s,{x,y},W,H);
 const mid=(x,y)=>[(x+.5)*dx,(y+.5)*dy];
 const path=(pts,color,lineWidth)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=lineWidth;c.lineCap='round';c.lineJoin='round';c.stroke()};
 c.save();
 c.beginPath();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(known(x,y))c.rect(x*dx,y*dy,dx+.12,dy+.12);
 c.clip();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(!known(x,y))continue;
  const t=terrain(x,y),tones=pal[t==='bridge'?'water':t]??pal.grass, n=(x*23+y*33+x*y*17)%13;
  box(c,x*dx,y*dy,dx+.5,dy+.5,tones[n%3]);
  const [mx,my]=mid(x,y), size=Math.min(dx,dy);
  if(t==='pine'&&size>3)poly(c,snow?'#344f43':'#304b34',[[mx-size*.32,my+size*.28],[mx,my-size*.33],[mx+size*.32,my+size*.28]]);
  if(t==='rock'&&size>3)poly(c,'#c9bda4',[[mx-size*.33,my+size*.24],[mx-size*.05,my-size*.21],[mx+size*.36,my+size*.24]]);
 }
 for(const route of roadPaths()){
  const pts=route.map(p=>mid(p.x,p.y));
  path(pts,'#5e503c',Math.max(1,dx*.34));path(pts,'#d4b787',Math.max(1,dx*.18));
 }
 for(const y of scenario.bridges){
  const x=riverColumn(y);if(!known(x,y))continue;
  const [mx,my]=mid(x,y);path([[mx-dx*.55,my],[mx+dx*.55,my]],'#f4ca83',Math.max(1.5,dy*.47));
 }
 c.restore();
 if(view){
  c.save();c.strokeStyle='#fff3bb';c.lineWidth=1.25;c.setLineDash([4,3]);
  c.strokeRect(view.x*dx+.8,view.y*dy+.8,Math.max(0,view.w*dx-1.6),Math.max(0,view.h*dy-1.6));
  c.restore();
 }
 function landmark(m,fg,kind){
  const [x,y]=mid(m.x,m.y), a=Math.max(3,Math.min(6,dx*.68));
  if(kind==='castle'||kind==='keep'){
   poly(c,'#2d2622',[[x-a-1,y+a],[x-a-1,y-a],[x+a+1,y-a],[x+a+1,y+a]]);
   poly(c,fg,[[x-a,y+a-1],[x-a,y-a+1],[x-a*.55,y-a+1],[x-a*.55,y-a*.3],[x+a*.55,y-a*.3],[x+a*.55,y-a+1],[x+a,y-a+1],[x+a,y+a-1]]);
   box(c,x-1,y+1,2,a-1,'#3a2b23');
  }else if(kind==='tower'){
   box(c,x-2,y-a,4,2*a,'#33291f');box(c,x-1,y-a+1,2,2*a-2,fg);
   box(c,x-3,y-a,6,2,fg);
  }else{
   poly(c,'#30251e',[[x,y-a],[x+a,y],[x,y+a],[x-a,y]]);
   poly(c,fg,[[x,y-a+1],[x+a-1,y],[x,y+a-1],[x-a+1,y]]);
  }
 }
 for(const m of LANDMARKS)if(known(m.x,m.y)&&!((m.artifact||m.resource&&!landmarkStays(m))&&s.caches[m.id])&&grainShown(s,m)&&!(m.neutral&&roadRelation(s,m).gone))landmark(m,roadRelation(s,m).ally==='player'?'#89bf77':roadRelation(s,m).ally==='rival'||m.company||m.id==='keep'&&!s.owned.keep?'#ce7b65':'#ecd3a5',m.neutral?'camp':m.icon);
 const convoy=caravanAt(s);if(convoy&&known(convoy.x,convoy.y))landmark(convoy,'#ebc168','camp');
 if(heroCanSeeRival(s))landmark(s.rival,'#d77163','rival');
 else if(s.rival?.alive&&s.rivalSight&&known(s.rivalSight.x,s.rivalSight.y))landmark(s.rivalSight,'#ae867f','rival');
 if(s.heroReserve){const p=s.heroReserve.hero;landmark(p,'#d3bf78','rival');}
 const [hx,hy]=mid(s.hero.x,s.hero.y);
 const r=Math.max(5,Math.min(8,w/40));
 c.beginPath();c.arc(hx,hy,r+1,0,2*Math.PI);c.fillStyle='#292117';c.fill();
 c.beginPath();c.arc(hx,hy,r-1,0,2*Math.PI);c.fillStyle='#ffe293';c.fill();
 poly(c,'#382b1b',[[hx,hy-r+3],[hx+3,hy+2],[hx,hy+.6],[hx-3,hy+2]]);
}
