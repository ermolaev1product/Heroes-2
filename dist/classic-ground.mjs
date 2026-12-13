// Read a user-selected HoMM II AGG archive. The site does not contain or upload its contents.
const dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const nameAt=(b,o)=>String.fromCharCode(...b.subarray(o,o+15)).split('\0')[0].toUpperCase();
const SPRITE_FILES=['TREFIR','TREDECI','TRESNOW','MTNGRAS','MTNSNOW','MTNDIRT',
 'KNGT32','BARB32','OBJNTOWN','PEASANT','ARCHER','CAVALRYR','PIKEMAN','SWORDSMN','PALADIN','ORC','GOBLIN','OGRE','CBKGGRTR','CBKGSNTR','ADVBORD','ADVBTNS','TEXTBAR','OBJNRSRC','MONS32','B_FLAG32','R_FLAG32','TOWNBKG0','TWNKCSTL','TWNKLTUR','TWNKRTUR','TWNKDW_0','TWNKDW_1',
 'TWNKDW_2','TWNKDW_3','TWNKDW_4','TWNKDW_5','TWNKWELL','TWNKTVRN'];
export const tileBands={
 water:[16,4,0,0],grass:[68,8,76,16],snow:[130,8,138,8],swamp:[184,8,192,16],
 dirt:[337,8,345,16],beach:[415,8,423,9]
};
export function readClassicGround(buffer){
 const bytes=new Uint8Array(buffer), v=dv(bytes);
 if(bytes.length<8192||bytes.length>96*1024*1024)throw Error('Нужен файл HEROES2.AGG размером до 96 МБ.');
 const n=v.getUint16(0,true), names=bytes.length-n*15;
 if(n<2||n>10000||2+n*12>=names)throw Error('Таблица архива повреждена.');
 const allowed=new Set(['KB.PAL','GROUND32.TIL',...SPRITE_FILES.map(k=>k+'.ICN')]), entries={};
 for(let i=0;i<n;i++){
  const k=nameAt(bytes,names+i*15);if(!allowed.has(k)||entries[k])continue;
  const p=v.getUint32(6+i*12,true),len=v.getUint32(10+i*12,true);
  if(p>=2+n*12&&p+len<=names)entries[k]=bytes.slice(p,p+len);
 }
 const pal=entries['KB.PAL'], data=entries['GROUND32.TIL'];
 if(pal?.length!==768||pal.some(n=>n>63)||!data||data.length<6)throw Error('Не найдены палитра и тайлы Heroes II. Выбери именно HEROES2.AGG.');
 const view=dv(data), nT=view.getUint16(0,true);
 if(view.getUint16(2,true)!==32||view.getUint16(4,true)!==32||nT!==432||data.length!==6+nT*1024)throw Error('В этой копии не распознаны тайлы ландшафта.');
 const sprites=Object.fromEntries(SPRITE_FILES.map(k=>[k,entries[k+'.ICN']]).filter(([,v])=>v&&v.length<1024*1024));
 return {tiles:data.slice(6),palette:pal,sprites};
}
export function indexedColor(out,k,pal,id,a=255){
 const p=id*3;out[k]=pal[p]*4;out[k+1]=pal[p+1]*4;out[k+2]=pal[p+2]*4;out[k+3]=a;
}
export function decodeSprite(bytes,i,pal,maxSide=128){
 if(!bytes||bytes.length<6)return null;
 const v=dv(bytes), count=v.getUint16(0,true), h=6+i*13, max=6+v.getUint32(2,true);
 if(i<0||i>=count||count>1500||max>bytes.length||6+count*13>=max)return null;
 const w=v.getUint16(h+4,true),t=v.getUint16(h+6,true),xoff=v.getInt16(h,true),yoff=v.getInt16(h+2,true);
 if(!w||!t||w>maxSide||t>maxSide||w*t>500000||v.getUint8(h+8)&32)return null;
 let p=6+v.getUint32(h+9,true),end=i+1===count?max:6+v.getUint32(h+22,true),x=0,y=0,alpha=new Uint8ClampedArray(w*t*4);
 if(p<6+count*13||end>max||end<=p)return null;
 const paint=(k,a)=>{if(x<w&&y<t)indexedColor(alpha,(y*w+x)*4,pal,k,a);x++};
 while(p<end&&y<t){
  const op=bytes[p++];
  if(op===0){x=0;y++;continue}if(op===128)break;
  if(op<128){for(let j=0;j<op&&p<end;j++)paint(bytes[p++],255)}
  else if(op<192)x+=op-128;
  else if(op===192&&p<end){const spec=bytes[p++],len=(spec&3)||bytes[p++]||0; if(spec&64){for(let j=0;j<len;j++)paint(0,88)}else x+=len}
  else if(op>192){const len=op===193?bytes[p++]||0:op-192,id=bytes[p++]||0;for(let j=0;j<len;j++)paint(id,255)}
 }
 return {width:w,height:t,xoff,yoff,data:alpha};
}
const mix=(x,y,s)=>((Math.imul(x+911,198491317)^Math.imul(y+713,6542989)^Math.imul(s+7,2654435761))>>>0);
export function groundSampler(pack){
 return (surface,x,y,out,p)=>{
  const xx=Math.floor(x/32), yy=Math.floor(y/32),h=mix(xx,yy,surface.length*13),[base,count,detail,span]=tileBands[surface];
  const tile=span&&h%8===0?detail+(h>>>5)%span:base+(h>>>6)%count;
  const ix=x&31,iy=y&31;
  indexedColor(out,p,pack.palette,pack.tiles[tile*1024+((h&4?31-iy:iy)*32)+(h&2?31-ix:ix)]);
 };
}
function openStore(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('amber-art-local',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('art');
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
 });
}
export async function groundCache(op,value){
 const db=await openStore();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('art',op==='get'?'readonly':'readwrite'), st=tx.objectStore('art');
  const req=op==='get'?st.get('classic-tiles'):op==='put'?st.put(value,'classic-tiles'):st.delete('classic-tiles');
  tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 })}finally{db.close()}
}

// Pick only the AGG within a user-selected ZIP. No entry is written or sent anywhere.
export async function readClassicFile(buffer){
 const b=new Uint8Array(buffer),v=dv(b);
 if(b.length<22||v.getUint32(0,true)!==0x04034b50)return readClassicGround(b);
 const maxSize=96*1024*1024;
 let end=b.length-22;
 for(;end>=Math.max(0,b.length-65557);end--)if(v.getUint32(end,true)===0x06054b50&&end+22+v.getUint16(end+20,true)===b.length)break;
 if(end<Math.max(0,b.length-65557))throw Error('Не удалось прочитать ZIP.');
 const total=v.getUint16(end+10,true), pos0=v.getUint32(end+16,true), dir=v.getUint32(end+12,true);
 if(total>40000||pos0+dir>end||v.getUint16(end+4,true)||v.getUint16(end+6,true))throw Error('Этот тип ZIP не поддерживается.');
 for(let pos=pos0,count=0;count<total&&pos+46<=pos0+dir;count++){
  if(v.getUint32(pos,true)!==0x02014b50)break;
  const flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),packed=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true);
  const len=v.getUint16(pos+28,true),next=pos+46+len+v.getUint16(pos+30,true)+v.getUint16(pos+32,true),local=v.getUint32(pos+42,true);
  const name=new TextDecoder().decode(b.subarray(pos+46,pos+46+len)).replaceAll('\\','/').toUpperCase();pos=next;
  if(name.split('/').at(-1)!=='HEROES2.AGG')continue;
  if((flags&1)||!packed||size<8192||size>maxSize||local+30>pos0||v.getUint32(local,true)!==0x04034b50)throw Error('Не удалось безопасно извлечь HEROES2.AGG.');
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
  if(start+packed>pos0)throw Error('Повреждён ZIP-файл.');
  const payload=b.subarray(start,start+packed);
  if(method===0&&packed===size)return readClassicGround(payload);
  if(method!==8||typeof DecompressionStream!=='function')throw Error('Эта упаковка ZIP не поддерживается. Выбери извлечённый HEROES2.AGG.');
  const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const dst=new Uint8Array(size);let n=0;
  try{while(true){
   const {value,done}=await reader.read();if(done)break;
   if(n+value.length>size)throw Error('Файл превышает размер, указанный в ZIP.');
   dst.set(value,n);n+=value.length;
  }}finally{try{await reader.cancel()}catch{}}
  if(n!==size)throw Error('Распакованный файл повреждён.');
  return readClassicGround(dst);
 }
 throw Error('В ZIP-файле нет HEROES2.AGG.');
}
