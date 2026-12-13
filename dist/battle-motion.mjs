// Translate stable hex centres into canvas positions; motion never changes battle state.
export function battleTravel(path,{sx,sy,cw,ch,row},flying,distance){
 const points=path.map(({x,y})=>({x:sx+(x+.5+(y%2)*.5)*cw,y:sy+y*row+ch*.65}));
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
 const total=lengths.reduce((sum,d)=>sum+d,0);
 const duration=Math.min(570,Math.max(155,95+(flying?62:77)*distance));
 return {points,lengths,total,duration,flying};
}
export function battleTravelPose({points,lengths,total,duration,flying},elapsed,id,gait=flying?'wing':'foot',fallbackFacing=1){
 const t=Math.min(1,Math.max(0,elapsed/duration));
 // Mostly linear so fast ground units still visibly cross each hex.
 const progress=.8*t+.2*t*t*(3-2*t);
 let remaining=progress*total, i=0;
 while(i+1<lengths.length&&remaining>lengths[i])remaining-=lengths[i++];
 const a=points[i],b=points[i+1],fraction=remaining/lengths[i];
 const fade=Math.min(1,t*13,(1-t)*12);
 const cycle=elapsed*Math.PI*2/(gait==='hoof'?178:gait==='wing'?219:184);
 const stride=Math.sin(cycle)*fade, step=Math.cos(cycle)*fade;
 const lift=flying?19*Math.sin(Math.PI*t)+2*Math.abs(step):gait==='hoof'?4.7*Math.abs(step):2.4*Math.abs(step);
 const facing=Math.abs(b.x-a.x)>3?Math.sign(b.x-a.x):fallbackFacing;
 return {id,x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction,lift:t===0||t===1?0:lift,facing,gait:{kind:gait,stride,step,fade}};
}


export function rangedWeapon(spec,key){
 const type=spec.type?.toLowerCase()??spec.art??'';
 if(/elf|archer|ranger|centaur/.test(type)||key==='bow'&&!type)return 'bow';
 if(/halfling/.test(type)||key==='slinger'&&!type)return 'sling';
 if(/mage|lich|druid|titan/.test(type))return 'bolt';
 return 'throw';
}
export function battleStrikePose(travel,elapsed,id,targetId,kind,weapon='bow',fallbackFacing=1){
 const t=Math.min(1,Math.max(0,elapsed/travel.duration));
 const [a,b]=travel.points;
 const facing=Math.abs(b.x-a.x)>2?Math.sign(b.x-a.x):fallbackFacing;
 const lunge=kind==='melee'?.28*Math.sin(Math.PI*t)**1.5:0;
 const aim=kind==='shot'?Math.min(1,t/.37)*Math.min(1,(1-t)/.13):0;
 const release=kind==='shot'?Math.max(0,1-Math.abs(t-.46)/.12):0;
 const drawn=t<.44?Math.min(1,t/.36):Math.max(0,1-(t-.44)/.10);
 const progress=kind==='shot'&&t>.44&&t<.9?(t-.44)/.46:kind==='magic'&&t>.12&&t<.82?(t-.12)/.7:null;
 const origin=kind==='shot'?{x:a.x+facing*(weapon==='bow'?28:22),y:a.y-(weapon==='sling'?39:31)}:{x:a.x,y:a.y-24};
 const destination={x:b.x,y:b.y-26};
 const angle=Math.atan2(destination.y-origin.y,destination.x-origin.x);
 const arc=kind==='shot'&&(weapon==='sling'||weapon==='throw')?16:0;
 return {id,targetId,x:a.x+(b.x-a.x)*lunge,y:a.y+(b.y-a.y)*lunge,lift:kind==='melee'?4*Math.sin(Math.PI*t):0,kind,facing,
  aim:kind==='shot'?{amount:aim,drawn,release,weapon,tilt:Math.atan2(b.y-a.y,Math.max(18,Math.abs(b.x-a.x)))*.85}:null,
  impact:kind==='shot'?(t>.83?.72*Math.sin(Math.PI*(t-.83)/.17):0):t>.58&&t<.92?.47*Math.sin(Math.PI*(t-.58)/.34):0,
  projectile:progress===null?null:{x:origin.x+(destination.x-origin.x)*progress,y:origin.y+(destination.y-origin.y)*progress-arc*Math.sin(Math.PI*progress),kind,weapon,angle}};
}
