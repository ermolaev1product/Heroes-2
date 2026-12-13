// A low-resolution veil over the painted map, not tile-shaped patches.
// Scouting, pathing, and object visibility still read the original binary mask.
const fade=(a,b,n)=>{const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return t*t*(3-2*t)};
const blend=(a,b,t)=>a+(b-a)*t;
const offsets=[];
for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(dx||dy)offsets.push([dx,dy,Math.hypot(dx,dy)]);
offsets.sort((a,b)=>a[2]-b[2]);
export const FOG_DISSOLVE_MS=160;
// Newly explored terrain is readable almost immediately; only the edge lingers.
export const fogRevealProgress=elapsed=>{
 const t=Math.max(0,Math.min(1,elapsed/FOG_DISSOLVE_MS));
 return 1-(1-t)**2;
};
export function fogDistance(marks,w,h){
 const d=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x, v=marks[i];
  let k=4.5;
  for(const [dx,dy,n] of offsets){
   const a=x+dx,b=y+dy;
   if(a>=0&&a<w&&b>=0&&b<h&&marks[b*w+a]!==v){k=n-.5;break}
  }
  d[i]=v==='1'?-k:k;
 }
 return d;
}
export function fogDepth(d,w,h,x,y){
 const a=Math.max(0,Math.min(w-1,x-.5)),b=Math.max(0,Math.min(h-1,y-.5));
 const i=Math.floor(a),j=Math.floor(b),k=Math.min(i+1,w-1),l=Math.min(j+1,h-1);
 return blend(blend(d[j*w+i],d[j*w+k],a-i),blend(d[l*w+i],d[l*w+k],a-i),b-j);
}
export function veilOpacity(depth,cloud){
 return .91*fade(-.43,1.30,depth+(cloud-.5)*.55)+.07*fade(1.12,3.0,depth);
}
function vapour(x,y){
 return .5+.21*Math.sin(x*.91+y*.61+.6*Math.sin(y*1.2))+.15*Math.cos(x*.32-y*1.29)+.09*Math.sin(x*1.95-y*1.66);
}
export function paintFogPixels(data,w,h,marks,samples=5){
 const depths=fogDistance(marks,w,h);
 let i=0;
 for(let j=0;j<h*samples;j++)for(let k=0;k<w*samples;k++){
  const x=(k+.5)/samples,y=(j+.5)/samples, z=fogDepth(depths,w,h,x,y);
  if(z<=-.72){i+=4;continue}
  const cloud=vapour(x,y);
  const a=veilOpacity(z,cloud);
  const curl=vapour(x-.18,y-.24)-cloud;
  const light=Math.round(27*(cloud-.5)+55*curl+13*fade(-.50,.85,z)*(1-fade(.85,2.2,z)));
  // Smoky cool shadows under warm grey edges; terrain remains a silhouette beyond them.
  data[i++]=133+light;data[i++]=143+light;data[i++]=140+light;data[i++]=Math.round(a*255);
 }
}
