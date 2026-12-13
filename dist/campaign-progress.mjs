// Old campaign saves are milestones in the expanded story, not obsolete slots.
export function openChapter(chapters,wins,hasOldSave){
 let open=1;
 for(const m of chapters){
  if(wins.has(m.id))open=Math.max(open,m.march+1);
  if(m.legacyMarch&&hasOldSave(m.id))open=Math.max(open,m.march);
 }
 return Math.min(open,chapters.length);
}
export const actName=n=>[
 'I · У ворот','II · По ту сторону реки','III · Война за тракт','IV · Последняя печать'
][Math.min(3,Math.floor((n-1)/5))];


export const campaignFor=(catalog,id)=>catalog.find(c=>c.id===id)??catalog[0];
export function chapterAct(campaign,n){
 const i=Math.min(3,Math.max(0,Math.floor((n-1)/5)));
 return ['I','II','III','IV'][i]+' · '+campaign.acts[i];
}
// Follow each campaign's own save pointer, and also recover older saves by ID.
export function campaignResume(campaign,wins,loadSlot,lastId){
 const chapters=campaign.chapters;
 const recent=chapters.findIndex(m=>m.id===lastId);
 const savedLast=recent>=0?loadSlot(lastId)?.s:null;
 const frontier=openChapter(chapters,wins,id=>!!loadSlot(id));
 const open=chapters[frontier-1];
 const savedOpen=loadSlot(open.id)?.s;
 if(savedOpen&&!wins.has(open.id))return {id:open.id,level:savedOpen.campaignLevel??savedOpen.level};
 if(recent>=0&&savedLast){
  if(savedLast.end==='won'&&chapters[recent+1])return {id:chapters[Math.max(recent+1,frontier-1)].id,level:savedLast.campaignLevel??savedLast.level};
  return {id:chapters[recent].id,level:savedLast.campaignLevel??savedLast.level};
 }
 const saved=[...chapters.slice(0,frontier)].reverse().map(m=>loadSlot(m.id)?.s).find(Boolean);
 return saved||frontier>1?{id:open.id,level:saved?.campaignLevel??saved?.level??2}:null;
}
