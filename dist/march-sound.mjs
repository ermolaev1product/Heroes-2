// The menu's original theme is separate from effects and from private local files.
const mainURL=new URL('./audio/candles-over-the-road.mp3',import.meta.url).href;
const atlasURL=new URL('./audio/roads-before-dawn.mp3?v=112',import.meta.url).href;
const storeName='menu-audio', choiceKey='theme-file';
const preferenceKey='amber-march-save-1--menu-music';
export function menuMusicPreference(){
 try{return localStorage.getItem(preferenceKey)!=='off';}catch{return true;}
}
export function setMenuMusicPreference(enabled){
 try{localStorage.setItem(preferenceKey,enabled?'on':'off');}catch{}
}
let player,wanted=false,fileURL=null,trackName='',loaded=false;
function audioPlayer(){
 if(!player){
  player=new Audio();player.preload='auto';player.loop=true;player.volume=.41;
  player.id='menuThemePlayer';player.hidden=true;document.body.append(player);
 }
 return player;
}
function db(){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error('IndexedDB unavailable'));return}
  const op=indexedDB.open('hero-and-crown-menu',1);
  op.onupgradeneeded=()=>op.result.createObjectStore(storeName);
  op.onsuccess=()=>resolve(op.result);op.onerror=()=>reject(op.error);
 });
}
async function record(mode,file){
 const conn=await db();
 try{return await new Promise((resolve,reject)=>{
  const tx=conn.transaction(storeName,mode),store=tx.objectStore(storeName);
  const request=mode==='readonly'?store.get(choiceKey):file?store.put({name:file.name,blob:file},choiceKey):store.delete(choiceKey);
  tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });}finally{conn.close();}
}
function swap(entry){
 if(fileURL)URL.revokeObjectURL(fileURL);
 fileURL=entry?URL.createObjectURL(entry.blob):null;
 trackName=entry?.name??'';
 if(wanted==='title')menuTheme('title');
}
export async function restoreMenuTrack(){
 if(!loaded){
  loaded=true;
  try{const entry=await record('readonly');if(entry?.blob instanceof Blob&&!trackName){swap(entry);}}catch{}
 }
 return trackName;
}
export function localMenuTrack(){return trackName;}
export async function setLocalMenuTrack(file){
 if(!file){swap(null);try{await record('readwrite',null)}catch{}return {stored:true};}
 if(file.size>30*1024*1024||!(file.type.startsWith('audio/')||/\.(mp3|ogg|wav|m4a|flac|aac|opus)$/i.test(file.name)))throw Error('Выбери аудиофайл до 30 МБ.');
 const candidate=URL.createObjectURL(file);
 try{await new Promise((resolve,reject)=>{
  const probe=new Audio();probe.preload='metadata';
  const alarm=setTimeout(()=>{probe.removeAttribute('src');reject(Error('Не удалось прочитать аудиофайл. Попробуй MP3.'));},5000);
  probe.onloadedmetadata=()=>{clearTimeout(alarm);resolve();};probe.onerror=()=>{clearTimeout(alarm);reject(Error('Браузер не поддерживает этот формат. Попробуй MP3.'));};probe.src=candidate;
 });}finally{URL.revokeObjectURL(candidate);}
 swap({name:file.name,blob:file});
 try{await record('readwrite',file);return {stored:true};}catch{return {stored:false};}
}
export function menuTheme(scene){
 wanted=scene;
 if(!wanted||document.hidden){player?.pause();return Promise.resolve(false);}
 const a=audioPlayer(),src=wanted==='scenarios'?atlasURL:fileURL??mainURL;
 if(a.src!==src)a.src=src;
 return a.play().then(()=>true,()=>false);
}
// A genuine click includes touch and keyboard activation of visible controls. If
// autoplay is restricted, a click anywhere in the scene starts the current music.
function resumeMenu(e){if(e.isTrusted&&wanted&&(!player||player.paused))menuTheme(wanted);}
document.addEventListener('click',resumeMenu,{capture:true});
document.addEventListener('keydown',resumeMenu,{capture:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)player?.pause();else if(wanted)menuTheme(wanted);});
