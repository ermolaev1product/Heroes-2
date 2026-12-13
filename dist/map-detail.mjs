// Original spot decoration for the adventure map, placed outside trails and landmarks.
const wave=(x,y,n)=>{let i=Math.imul(x+97*n+31,374761393)+Math.imul(y+71,668265263)|0;i=Math.imul(i^(i>>>13),1274126177);return ((i^(i>>>16))>>>0)/4294967296};
const point=(x,y)=>[x*32+16,y*32+22];
export function roadCenterline(path,kind,native=false){
 return path.map((p,i)=>{
  const [x,y]=point(p.x,p.y),prev=path[i-1],next=path[i+1];
  if(native||!prev||!next||kind(p.x,p.y)==='bridge')return [x,y];
  const dx=next.x-prev.x,dy=next.y-prev.y,f=Math.sin(p.x*.71+p.y*.51)*6.1;
  return [x+(!dx?f:0),y+(!dy?f:0)];
 });
}
export function meadowDetails({width,height,terrain,road,landmarks,wet,snow}){
 const out=[],occupied=new Set(landmarks.map(p=>p.y*width+p.x));
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const i=y*width+x,f=wave(x,y,2);
  if(terrain(x,y)!=='grass'||occupied.has(i)||road.has(i)||f>.57)continue;
  const px=x*32+7+Math.floor(wave(x,y,3)*18),py=y*32+9+Math.floor(wave(x,y,4)*17);
  if(wet(px,py)||wet(px+5,py)||wet(px-5,py)||wet(px,py+4)||wet(px,py-4))continue;
  const side=[terrain(x-1,y),terrain(x+1,y),terrain(x,y-1),terrain(x,y+1)];
  const type=snow?(side.includes('rock')?'stone':'tuft'):side.includes('rock')&&f<.35?'stone':side.includes('pine')&&f<.52?'fern':f<.13?'flowers':'tuft';
  out.push({x:px,y:py,type,f});
 }
 return out;
}
export function drawDetails(c,items,snow){
 const dot=(x,y,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),1,1)};
 for(const {x,y,type,f} of items){
  if(type==='stone'){
   const colors=snow?['#697573','#a1a89b','#c6c7b6']:['#4d5340','#777960','#a9a18a'];
   for(let i=0;i<3;i++)for(let j=0;j<4;j++)if((i+j+Math.floor(x))%4!==0)dot(x+j-2,y+i-1,colors[i===0?2:i===1?1:0]);
   dot(x+3,y+1,colors[0]);dot(x+4,y,colors[1]);
  }else if(type==='fern'){
   for(let i=0;i<5;i++){
    dot(x,y-i,i<3?'#23492c':'#4e733a');
    dot(x+i*.7,y-i*.7,'#446c32');
    dot(x-i*.7,y-i*.7-1,'#6e8b44');
   }
  }else if(type==='flowers'){
   for(let j=0;j<6;j++){
    const dx=Math.floor(wave(x,j,12)*10)-5,dy=Math.floor(wave(y,j,13)*6)-3;
    dot(x+dx,y+dy+1,'#3e5d30');dot(x+dx,y+dy,f<.075?'#d8cf9b':'#a88499');
   }
  }else{
   const colors=snow?['#7e8a81','#a19c84','#b1aea0']:['#386037','#567f3b','#81974d'];
   for(let j=0;j<7;j++)dot(x+j-3,y-Math.floor(wave(x,j,14)*4),colors[j%3]);
  }
 }
}
