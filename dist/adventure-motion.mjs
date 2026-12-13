// Orientation and interpolation for the map renderer only. Game coordinates remain tile-based.
export function heading(a,b,prior={pose:0,flip:false}){
 if(!a||!b)return prior;
 const dx=b.x-a.x,dy=b.y-a.y;
 if(dx===0&&dy===0)return prior;
 if(Math.abs(dx)>Math.abs(dy)||dy===0)return {pose:0,flip:dx<0};
 return {pose:dy>0?1:2,flip:dx<0};
}
export function between(from,to,progress){
 const t=Math.min(1,Math.max(0,progress));
 return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,lift:t===1?0:Math.sin(t*Math.PI)*1.55};
}
export function originalHeading(a,b,prior={index:18,flip:false}){
 if(!a||!b)return prior;
 const dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y);
 if(!dx&&!dy)return prior;
 return {index:dy<0?(dx?9:0):dy>0?(dx?27:36):18,flip:dx<0};
}
export const originalStride=Array.from({length:8},(_,i)=>({frame:i+1,progress:(i+1)/9}));

// Two alternating contacts per tile. The phases are continuous at tile boundaries.
export function gaitFrame(progress,diagonal=false){
 const p=Math.min(1,Math.max(0,progress)),phase=p*Math.PI*2;
 return {stride:Math.sin(phase),lift:(1-Math.cos(phase*2))*.56+(diagonal?.08:0),frame:Math.min(8,Math.floor(p*9))};
}
// A visual-only diagonal-pair trot, timed across the whole walk rather than
// restarting at every tile. Pulse eases to zero when the horse plants its feet.
export function trotPose(elapsed,duration,tempo='classic'){
 const t=Math.max(0,Math.min(duration,elapsed));
 const period=tempo==='relaxed'?292:tempo==='fast'?176:238;
 const fade=Math.max(0,Math.min(1,t/32,(duration-t)/32));
 const phase=t/period*2*Math.PI;
 const stride=Math.sin(phase)*fade;
 const lift=(.43+.57*Math.abs(stride))/1.0 * Math.sin(phase)*Math.sin(phase)*2.5*fade;
 return {stride,lift};
}
export function panDuringStep(camera,target,t){
 const p=Math.min(1,Math.max(0,t));
 const eased=p*p*(3-2*p);
 return {x:camera.x+(target.x-camera.x)*eased,y:camera.y+(target.y-camera.y)*eased};
}

export const travelMilliseconds={relaxed:185,classic:150,fast:76,instant:0};
export function travelSchedule(from,path,tempo='classic'){
 let at=0;
 return path.map(to=>{
  const span=Math.hypot(to.x-from.x,to.y-from.y);
  const start=at;at+=span*(travelMilliseconds[tempo]??travelMilliseconds.classic);
  const segment={from,to,start,end:at};from=to;return segment;
 });
}
export function trackCamera(pos,view,W,H){
 const dx=Math.min(3,view.w/3),dy=Math.min(2.5,view.h/3);
 return {
  x:Math.max(0,Math.min(Math.max(0,W-view.w),Math.max(pos.x-view.w+dx,Math.min(pos.x-dx,view.x)))),
  y:Math.max(0,Math.min(Math.max(0,H-view.h),Math.max(pos.y-view.h+dy,Math.min(pos.y-dy,view.y))))
 };
}
