import * as R from './rules.mjs?v=111';
import {initialMapArt,mapArt,adventureDensity} from './art.mjs?v=113';
import {updateScouting} from './scout-vision.mjs?v=111';
import {limitCamera} from './map-camera.mjs?v=41';
self.onmessage=async({data:{id,classic,ticket}})=>{
 try{
  await initialMapArt;
  const sample=R.fresh(2,id,classic),tile=32*adventureDensity();
  const world=new OffscreenCanvas(R.W*tile,R.H*tile);
  const w=Math.min(R.W,13),h=Math.min(R.H,8), camera=limitCamera(sample.hero.x-4,sample.hero.y-4,w,h,R.W,R.H);
  updateScouting(sample,R.W,R.H,R.LANDMARKS);
  mapArt(world,sample,null,{tick:9});
  const frame=new OffscreenCanvas(768,480),ctx=frame.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(world,camera.x*tile,camera.y*tile,w*tile,h*tile,0,0,768,480);
  const bitmap=frame.transferToImageBitmap();
  self.postMessage({ticket,bitmap},[bitmap]);
 }catch{self.postMessage({ticket,error:true})}
};
