// Cluster the high silhouettes: an escarpment should read as one shape,
 // not as one evenly sized mountain stamped over every impassable cell.
export function ridgePeaks(w,h,terrain){
 const key=(x,y)=>y*w+x;
 const rock=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&terrain(x,y)==='rock';
 const seen=new Set(),candidates=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!rock(x,y)||seen.has(key(x,y)))continue;
  const group=[[x,y]];seen.add(key(x,y));
  for(let i=0;i<group.length;i++){
   const [a,b]=group[i];
   for(const [nx,ny] of [[a-1,b],[a+1,b],[a,b-1],[a,b+1]])if(rock(nx,ny)&&!seen.has(key(nx,ny))){
    seen.add(key(nx,ny));group.push([nx,ny]);
   }
  }
  if(group.length<3)continue;
  const rate=([a,b])=>4*(Number(rock(a-1,b))+Number(rock(a+1,b))+Number(rock(a,b+1)))+((a*71+b*23+a*b*19)%11)/11;
  group.sort((a,b)=>rate(b)-rate(a));
  const cap=Math.ceil(group.length/6);
  let local=0;
  for(const [a,b] of group){
   if(local>=cap)break;
   if(candidates.some(([px,py])=>Math.max(Math.abs(a-px),Math.abs(b-py))<3))continue;
   candidates.push([a,b]);local++;
  }
 }
 return new Set(candidates.map(([x,y])=>key(x,y)));
}
