// The authored atlas contains six independently repeating square ground materials.
export const TEXTURE_SIZE=128;
const colors={grass:0,dirt:1,water:2,beach:3,snow:4,stone:5};
const phase=(x,n)=>{const v=((x%n)+n)%n;return v<n/2?v:n-1-v};
const srcAt=(x,y,k,size)=>(y*size*3+x+(k%3)*size+Math.floor(k/3)*size*size*3)*4;
export function sceneGround(data,size=TEXTURE_SIZE){
 if(!(data?.length===size*size*24))return null;
 return function sample(kind,x,y,rgb){
  const k=colors[kind]??0;
  // Wrap without seams, and mix differently oriented passes so the repeat never forms square borders.
  const u=phase(x,2*size),v=phase(y,2*size);
  const a=srcAt(u,v,k,size),b=srcAt(phase(y+43,2*size),phase(x+71,2*size),k,size);
  const weight=.67+.14*Math.sin(x*.027+y*.039);
  rgb[0]=data[a]*weight+data[b]*(1-weight);
  rgb[1]=data[a+1]*weight+data[b+1]*(1-weight);
  rgb[2]=data[a+2]*weight+data[b+2]*(1-weight);
  return rgb;
 };
}
