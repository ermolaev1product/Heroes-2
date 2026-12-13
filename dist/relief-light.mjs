// Paint low relief without moving any map coordinate or changing pathfinding.
// The sun is north-west; open ground is bright and cast shadows point south-east.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function reliefField(cols,rows,sample){
 const w=cols*4+1,h=rows*4+1,field=new Float32Array(w*h);
 const heights=Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>{
  const t=sample(x,y);
  return t==='rock'?29:t==='water'?-9:t==='bridge'?1:t==='pine'?6:1;
 }));
 const curves=a=>a*a*(3-2*a);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=i/4-.5,b=j/4-.5, x=Math.floor(a),y=Math.floor(b),fx=curves(a-x),fy=curves(b-y);
  const z=(dx,dy)=>heights[clamp(y+dy,0,rows-1)][clamp(x+dx,0,cols-1)];
  const from=z(0,0)*(1-fx)+z(1,0)*fx, to=z(0,1)*(1-fx)+z(1,1)*fx;
  field[j*w+i]=from*(1-fy)+to*fy+Math.sin(i*.23+j*.15)*1.8+Math.sin(i*.08-j*.29)*1.7;
 }
 function at(x,y){return field[clamp(y,0,h-1)*w+clamp(x,0,w-1)];}
 const light=new Float32Array(w*h);
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
  const dx=(at(i+1,j)-at(i-1,j))/16,dy=(at(i,j+1)-at(i,j-1))/16;
  const facing=clamp((dx*.55+dy*.72)/Math.sqrt(1+dx*dx+dy*dy),-.58,.58);
  let shade=0; const z=at(i,j);
  for(let p=1;p<6;p++){const ahead=at(i-p,j-p);shade=Math.max(shade,clamp((ahead-z-p*3.9)/23,0,.34));}
  light[j*w+i]=1+facing*.30-shade*.66;
 }
 return (x,y)=>{
  const a=x/8,b=y/8,i=Math.floor(a),j=Math.floor(b),fx=a-i,fy=b-j,k=j*w+i;
  return (light[k]*(1-fx)+light[k+1]*fx)*(1-fy)+(light[k+w]*(1-fx)+light[k+w+1]*fx)*fy;
 };
}
