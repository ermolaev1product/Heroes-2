const chapterAwards=[
 ['✦','Янтарная печать'],
 ['❄','Властитель перевалов'],
 ['⚓','Хозяин маяка'],
 ['♜','Пепельная корона']
];

/** Derived from distinct completed chapters only. No unlock, active slot or resume implies a win. */
export function campaignAchievements(campaigns,wins,verifiedGodFinal=false){
 const progress=campaigns.map(g=>({
  id:g.id,title:g.title,cleared:g.chapters.filter(m=>wins.has(m.id)).length,total:g.chapters.length
 }));
 const cleared=progress.reduce((a,g)=>a+g.cleared,0),total=progress.reduce((a,g)=>a+g.total,0);
 const crown=campaigns.at(-1)?.chapters.at(-1);
 const firstAct=campaigns.some(g=>g.chapters.length>=5&&g.chapters.slice(0,5).every(m=>wins.has(m.id)));
 const items=[
  {id:'first-win',mark:'⚑',title:'Первая победа',detail:'Заверши любую главу одной из четырёх кампаний.',earned:cleared>0},
  {id:'first-act',mark:'✧',title:'Пройден первый акт',detail:'Заверши первые пять глав одной кампании.',earned:firstAct},
  ...progress.map((g,i)=>({id:'complete-'+g.id,mark:chapterAwards[i][0],title:chapterAwards[i][1],detail:'Заверши все главы кампании «'+g.title+'».',earned:g.total>0&&g.cleared===g.total})),
  {id:'complete-all',mark:'✺',title:'Летопись побед',detail:'Заверши все '+total+' глав четырёх кампаний.',earned:total>0&&cleared===total},
  {id:'god-final',mark:'♛',title:'Корона бога',detail:'Выбери «Бог» для «Пепельной короны» и победи в её финале. Победа засчитывается с версии, где появился журнал.',earned:Boolean(crown&&verifiedGodFinal&&wins.has(crown.id))}
 ];
 return {progress,cleared,total,items,earned:items.filter(a=>a.earned).length};
}

/** This is called on a live transition, not on reopening an old completed save. */
export function freshGodFinal(campaigns,previousEnd,state,godLevel){
 const finale=campaigns.at(-1)?.chapters.at(-1)?.id;
 return Boolean(finale&&previousEnd==null&&state?.end==='won'&&state.scenarioId===finale
  &&state.campaignLevel===godLevel&&state.level===godLevel);
}

const htmlSafe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function achievementMarkup({progress,cleared,total,items,earned}){
 return '<div class="achievementOverview"><p><strong>'+cleared+' / '+total+'</strong> глав пройдено</p><p><strong>'+earned+' / '+items.length+'</strong> достижений открыто</p></div>'+
  '<ul class="achievementProgress" aria-label="Прогресс кампаний">'+progress.map(g=>
   '<li><label for="achievement-'+g.id+'"><span>'+htmlSafe(g.title)+'</span><b>'+g.cleared+' / '+g.total+'</b></label><progress id="achievement-'+g.id+'" value="'+g.cleared+'" max="'+g.total+'"></progress></li>').join('')+'</ul>'+
  '<ul class="achievementBadges" aria-label="Награды">'+items.map(a=>
   '<li data-achievement="'+a.id+'" data-earned="'+a.earned+'"><span class="achievementMark" aria-hidden="true">'+a.mark+'</span><div><h3>'+htmlSafe(a.title)+'</h3><p>'+htmlSafe(a.detail)+'</p><small>'+(a.earned?'Получено':'Не получено')+'</small></div></li>').join('')+'</ul>';
}
