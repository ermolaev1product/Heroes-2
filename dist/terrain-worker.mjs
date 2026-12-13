import {selectScenario,syncLivingRoad} from './rules.mjs?v=111';
import {initialMapArt,renderTerrainBase} from './art.mjs?v=113';
let latest=0;
self.onmessage=async({data:{ticket,id,classic,ford}})=>{
 latest=ticket;
 try{
  const begin=performance.now();
  await initialMapArt;
  const rasterStart=performance.now();
  if(ticket!==latest)return;
  selectScenario(id,classic);
  syncLivingRoad(ford?{scenarioId:id,caravanDeal:'ford'}:null);
  const {canvas,lights}=renderTerrainBase(), bitmap=canvas.transferToImageBitmap();
  self.postMessage({ticket,bitmap,lights,stats:{workerAssets:Math.round(rasterStart-begin),workerRaster:Math.round(performance.now()-rasterStart)}},[bitmap]);
 }catch{self.postMessage({ticket,error:true})}
};
