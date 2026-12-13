const HERO_RADIUS=5, HOME_RADIUS=4, TOWER_RADIUS=6;
export function updateScouting(s,w,h,landmarks){
 const count=w*h;
 let marks=typeof s.scouted==='string'&&s.scouted.length===count?[...s.scouted]:Array(count).fill('0');
 const light=(source,r)=>{
  if(!source)return;
  for(let y=Math.max(0,source.y-r);y<Math.min(h,source.y+r+1);y++){
   for(let x=Math.max(0,source.x-r);x<Math.min(w,source.x+r+1);x++){
    const dx=Math.abs(source.x-x),dy=Math.abs(source.y-y);
    if(dx*dx+dy*dy<=r*r+r)marks[y*w+x]='1';
   }
  }
 };
 light(s.hero,HERO_RADIUS);
 if(s.heroReserve)light(s.heroReserve.hero,HERO_RADIUS);
 light(landmarks.find(p=>p.id==='home'),HOME_RADIUS);
 if(s.owned?.tower)light(landmarks.find(p=>p.id==='tower'),TOWER_RADIUS);
 for(const m of landmarks)if(m.scout&&s.caches?.[m.id])light(m,m.scout);
 s.scouted=marks.join('');
 return s.scouted;
}
export function wasScouted(s,p,w,h){
 return !!p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h&&s.scouted?.[p.y*w+p.x]==='1';
}
