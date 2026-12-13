// This marker belongs to a single browser history entry, not to every visit to
// the homepage. Opening a fresh tab therefore still shows the title screen.
export const partyHistoryKey='heroCrown';
export function activeParty(history,readSlot){
 const id=history.state?.[partyHistoryKey]?.scenario;
 if(typeof id!=='string'||!id)return null;
 const save=readSlot(id);
 return save?.s?.scenarioId===id&&save.s.schema===1&&save.s.hero&&save.s.army?save:null;
}
export function rememberParty(history,id){
 const previous=history.state;
 if(id?previous?.[partyHistoryKey]?.scenario===id:!previous?.[partyHistoryKey])return;
 const next={...previous};
 if(id)next[partyHistoryKey]={scenario:id};
 else delete next[partyHistoryKey];
 // The save remains usable through Continue if history is unavailable or restricted.
 try{history.replaceState(next,'');}catch{}
}
