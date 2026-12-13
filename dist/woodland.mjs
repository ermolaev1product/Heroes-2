// Original pixel sprites. The low-res light and shade stay in map coordinates.
const palette={
 fir:['#142f2b','#204036','#2c5140','#40684a','#618451','#879956'],
 spruce:['#182e3b','#24414b','#315459','#436a6c','#5e8581','#8ba59a'],
 elm:['#203724','#314b29','#486233','#63813d','#8f9e4b','#bac16a'],
 alder:['#493323','#64472a','#8b6330','#ad8139','#c8a34c','#dbc16d'],
 snow:['#263944','#3c5159','#566d72','#829494','#b0bfb6','#dde0cb']
};
const cached=new Map(), cl=(x,a,b)=>Math.max(a,Math.min(b,x));
function noise(x,y,n){let i=Math.imul(x+97*n+31,374761393)+Math.imul(y+71,668265263)|0;i=Math.imul(i^(i>>>13),1274126177);return ((i^(i>>>16))>>>0)/4294967296}
function sprite(type,variant){
 const key=type+variant;if(cached.has(key))return cached.get(key);
 const canvas=typeof document==='undefined'?new OffscreenCanvas(32,44):document.createElement('canvas');canvas.width=32;canvas.height=44;
 const c=canvas.getContext('2d'), colors=palette[type],cx=15,base=40;
 const fir=type==='fir'||type==='spruce'||type==='snow';
 const h=fir?25+(variant%4)*4:19+(variant%4)*3;
 const skew=(variant%3-1)*.07;
 const layers=Array.from({length:9},(_,i)=>{
  const w=(fir?2:3)+i*(fir?(type==='spruce'?.89:1.18):.87)+(noise(i,0,variant)-.5)*3;
  return {x:cx+(i-4)*skew*4,y:base-h+i*(h-4)/9,w};
 });
 const lobes=Array.from({length:11},(_,i)=>{
  const a=i*2.399+variant*.52,r=i<1?0:.25+.67*noise(i,2,variant+4);
  return {x:cx+Math.cos(a)*r*8,y:base-h*.66+Math.sin(a)*r*h*.32,w:3+3.2*noise(i,5,variant+1),h:4+3.4*noise(i,4,variant+1)};
 });
 // Separate trunk, outer silhouette, lit crown and flecks. Dark lower edges
 // keep adjacent trees legible rather than merging into a single bright patch.
 const trunk=type==='alder'?'#958464':'#5c5037';
 c.fillStyle=trunk;c.fillRect(cx-1,base-h*.56,2,Math.round(h*.57));
 c.fillStyle='#b79d72';c.fillRect(cx-1,base-6,1,7);
 for(let y=2;y<=base+1;y++)for(let x=2;x<=29;x++){
  const f=noise(x,y,variant+12);
  let depth=-10,light=0;
  if(fir){
   for(const q of layers){
    const v=y-q.y, lateral=Math.abs(x-q.x);
    if(v<0||v>8||lateral>q.w+1)continue;
    const envelope=q.w*(v<5?(v+.5)/5:(8.9-v)/4)+.2+(f>.82?1.4:.7*f);
    if(envelope-lateral<=depth)continue;
    depth=envelope-lateral;
    light=2.0+(.59-(x-q.x)/q.w)*1.3-v*.22+(f-.4)*1.75+(v<4&&x<q.x?.76:0)+(depth<2&&v>3&&v<6&&x<q.x?.53:0);
   }
  }else{
   for(const q of lobes){
    const u=(x-q.x)/q.w,v=(y-q.y)/q.h,d=1-u*u-v*v;
    if(d<=depth)continue;
    depth=d;light=2.1-u*.86-v*1.05+(f-.48)*2.24;
   }
  }
  if(depth<0)continue;
  if(depth<(fir?1:.24))light-=.94;
  if(type==='snow'&&fir&&light>=3.1&&f>.43)light+=.6;
  if(f>.96&&light>2)light+=1;
  c.fillStyle=colors[cl(Math.floor(light),0,5)];c.fillRect(x,y,1,1);
 }
 cached.set(key,canvas);return canvas;
}
const neighbors=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
export function woodlandPlan({width,height,terrain,roadAt,landmarks=[],look}){
 const trees=[],sites=new Set(landmarks.map(p=>p.y*width+p.x)), inside=(x,y)=>x>=0&&y>=0&&x<width&&y<height;
 const pine=(x,y)=>inside(x,y)&&terrain(x,y)==='pine';
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!pine(x,y))continue;
  const dense=neighbors.reduce((n,[dx,dy])=>n+Number(pine(x+dx,y+dy)),0);
  const road=roadAt(x,y),f=noise(x,y,21);
  const horizontal=inside(x-1,y)&&roadAt(x-1,y)||inside(x+1,y)&&roadAt(x+1,y);
  const vertical=inside(x,y-1)&&roadAt(x,y-1)||inside(x,y+1)&&roadAt(x,y+1);
  // Keep the travel line clear at bends. On straights the trees sit on the verge.
  const verge=horizontal&&vertical?[]:horizontal?[[f<.5?6:25,8,.55]]:[[f<.5?2:29,26,.63]];
  const offsets=road?verge:dense>4?[[4,18,.79],[24,20,.79],[15,31,1.05],[27,31,.72]]:[[6,19,.70],[24,31,1.05]];
  for(let j=0;j<offsets.length;j++){
   const [ox,oy,size]=offsets[j],g=noise(x,y,j+41),n=Math.sin((x+y)*.47)+Math.cos(x*.52-y*.79);
   const species=look==='snow'?(g>.14?'snow':'spruce'):n>.30&&g>.42?(g>.62?'alder':'elm'):g>.44?'fir':'spruce';
   const nearSite=neighbors.some(([dx,dy])=>inside(x+dx,y+dy)&&sites.has((y+dy)*width+x+dx));
   trees.push({x:x*32+ox+(g-.5)*7,y:y*32+oy+(g-.5)*6,species,variant:Math.floor(g*8),size:size*(.88+.22*f)*(nearSite?.79:1),road});
  }
 }
 return trees.sort((a,b)=>a.y-b.y||a.x-b.x);
}
export function drawWoodland(c,plan){
 c.save();c.imageSmoothingEnabled=false;
 for(const t of plan){
  if(t.road)continue;
  const y=Math.round(t.y),x=Math.round(t.x),s=t.size;
  c.fillStyle='#14241655';c.beginPath();
  // Short east-facing ground shadow, never a large black band across a road.
  c.moveTo(x-6*s,y);c.lineTo(x-1*s,y-4*s);c.lineTo(x+13*s,y-1*s);c.lineTo(x+9*s,y+3*s);c.closePath();c.fill();
 }
 for(const t of plan){
  const src=sprite(t.species,t.variant),s=t.size;
  c.drawImage(src,Math.round(t.x-15*s),Math.round(t.y-40*s),Math.ceil(src.width*s),Math.ceil(src.height*s));
 }
 c.restore();
}
