import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';

const dist=new URL('../dist/',import.meta.url);
const read=name=>readFileSync(new URL(name,dist),'utf8');
const origin='https://play.example.test',scope=origin+'/game/';
const html=read('index.html');
const sw=read('sw.js');
const core=[...sw.split('const CORE=')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(x=>x[1]);
const codePath=/\.\/([\w./-]+\.(?:css|mjs|js|webmanifest)(?:\?v=[\w.-]+)?)/g;

test('every local startup module and stylesheet is precached at its exact release URL',()=>{
 const scripts=readdirSync(dist).filter(name=>name.endsWith('.mjs'));
 for(const file of ['index.html',...scripts]){
  for(const [,resource] of read(file).matchAll(codePath)){
   if(resource==='sw.js')continue;
   assert.ok(core.includes(resource),file+' requires '+resource);
  }
 }
 for(const path of core)assert.ok(existsSync(new URL(path,dist)),path);
 assert.ok(html.includes('name="offline-release" content="'+sw.match(/VERSION='([^']+)'/)[1]+'"'));
});

function worker({fail=null,document=html}={}){
 const handlers={},stored=new Map();let offline=false,skip=0;
 const cache={put:async (u,r)=>{stored.set(u,r);},match:async u=>stored.get(u)?.clone()};
 const self={registration:{scope},skipWaiting:()=>skip++,clients:{claim(){}},addEventListener:(type,f)=>{handlers[type]=f;}};
 function reply(url,body,type,status=200){
  const r=new Response(body,{status,headers:{'content-type':type}});Object.defineProperty(r,'url',{value:url});return r;
 }
 vm.runInNewContext(sw,{URL,Response,AbortController,setTimeout,clearTimeout,self,caches:{open:()=>cache,keys:()=>[]},
  fetch:async request=>{
   const url=typeof request==='string'?request:request.url;
   if(offline||url===new URL(fail??'never',scope).href)throw new Error('network unavailable');
   const path=new URL(url).pathname.slice('/game/'.length);
   return !path?reply(url,document,'text/html; charset=utf-8'):reply(url,'asset '+url,'application/octet-stream');
  }});
 return {
  install:()=>new Promise((resolve,reject)=>handlers.install({waitUntil:p=>p.then(resolve,reject)})),
  goOffline:()=>{offline=true;},skip:()=>skip,
  request:(path,mode='cors')=>{
   let result;handlers.fetch({request:{url:new URL(path,scope).href,method:'GET',mode},waitUntil:p=>p.catch(()=>{}),respondWith:p=>{result=p;}});return result;
  },
 };
}
test('offline reload gets the matching HTML and all of its core files without the network',async()=>{
 const a=worker();await a.install();assert.equal(a.skip(),1);
 a.goOffline();
 const page=await a.request('?lobby=maps&map=7','navigate');
 assert.equal(page.status,200);assert.match(await page.text(),/id="frontMenu"/);
 for(const name of core){
  const asset=await a.request(name);assert.equal(asset?.status,200,name);
 }
});
test('the worker does not activate after a missing core module or an unrelated shell',async()=>{
 const missing=worker({fail:'magic.mjs?v=111'});await assert.rejects(missing.install(),/magic\.mjs/);assert.equal(missing.skip(),0);
 const wrong=worker({document:html.replace('amber-local-v115','another-release')});
 await assert.rejects(wrong.install(),/shell does not match/);assert.equal(wrong.skip(),0);
});
