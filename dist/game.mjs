import {activeParty,rememberParty} from './party-resume.mjs';
import {STAT_KEYS,STAT_NAMES,RELICS,primaryStats,relicText} from './relics.mjs?v=111';
import {ROMAN,MAGIC,hasBook,manaMax,mageLimit,guildQuote,raiseGuild,buyBook,studyGuild,spellList,getSpell,BOOK_PRICE} from './magic.mjs?v=111';
import {CATALOG_SIZES,NEW_MAP_SIZES,catalogDefaultSize,scenarioScale,campaignMap} from './scenarios.mjs?v=111';
import {battleGuideRoster,battleGuideRosterStrike} from './battle-guide.mjs?v=93';
import {battleTravel,battleTravelPose,battleStrikePose,rangedWeapon} from './battle-motion.mjs?v=93';
import {battleOutlook} from './battle-outlook.mjs?v=86';
import {KINGDOMS,kingdom,kingdomScenario,KINGDOM_DIFFICULTY,nemesisProfile} from './kingdoms.mjs?v=81';
import {objectiveStep,compass,surveyedWaypoint,visitResult} from './adventure-objectives.mjs?v=111';
import {FIRST_STEPS_ID,FIRST_STEPS,firstStepsStage,recordFirstSteps} from './first-steps.mjs?v=60';
import {terrainLabelAt,describeMapTarget} from './map-description.mjs';
import {RIVAL_LEVEL_NOTES} from './rival-development.mjs?v=111';
import {updateScouting,wasScouted} from './scout-vision.mjs?v=111';
import {dragCamera,isMapDrag,limitCamera} from './map-camera.mjs?v=41';
import {troopReferenceMarkup} from './troop-reference.mjs?v=41';
import {uiGlyph} from './classic-ui.mjs';
import {achievementMarkup,campaignAchievements,freshGodFinal} from './achievements.mjs?v=41';
import {openChapter,campaignFor,chapterAct,campaignResume} from './campaign-progress.mjs?v=41';
import {heading,between,originalHeading,gaitFrame,trotPose,travelMilliseconds,travelSchedule,trackCamera} from './adventure-motion.mjs?v=51';
import {menuTheme,restoreMenuTrack,localMenuTrack,setLocalMenuTrack,menuMusicPreference,setMenuMusicPreference} from './march-sound.mjs?v=112';
import {townWorks,RES,RES_RU,whyNotBuild,dwellingPath,shortage,baseUnit,tierOf,dwellingUpgradeQuote,upgradeDwelling} from './knight-town.mjs?v=111';
import {readClassicFile,groundCache} from './classic-ground.mjs?v=41';
import * as R from './rules.mjs?v=111';
import {mapArt,adventureTerrainReady,prepareAdventureTerrain,field,miniArt,metrics,setClassicLand,classicUiImage,classicTroopPortrait,classicMonsterImage,nativeTownAvailable,nativeTownHotspots,paintNativeTown,townMountedPortrait,initialMapArt,initialBattleArt,adventureDensity} from './art.mjs?v=113';
const $=id=>document.getElementById(id);
const KEY='amber-march-save-1';
let menuMusic=menuMusicPreference();
restoreMenuTrack();

const nickKey=KEY+'--player-nick';
const cleanNick=raw=>Array.from(String(raw??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,24).join('');
let playerNick='';
try{playerNick=cleanNick(localStorage.getItem(nickKey))}catch{}
const partyName=id=>id==='scout'?R.HERO_NAMES.scout:playerNick||'Герой';
const heroName=()=>partyName(s.activeHeroId??'captain');
const storedTempo=KEY+'--travel-tempo';
let travelTempo='classic';
try{const tempo=localStorage.getItem(storedTempo);if(Object.hasOwn(travelMilliseconds,tempo))travelTempo=tempo}catch{}
$('travelTempo').value=travelTempo;
$('travelTempo').onchange=e=>{
 const tempo=e.target.value;if(!Object.hasOwn(travelMilliseconds,tempo))return;
 travelTempo=tempo;
 try{localStorage.setItem(storedTempo,tempo)}catch{}
};
const safeHeroName=()=>heroName().replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function openPlayerName(){
 const field=$('playerNameInput');
 field.value=playerNick;
 $('playerNameDialog').showModal();field.focus?.();field.select?.();
}
$('playerNameOpen').onclick=openPlayerName;
$('playerNameCancel').onclick=()=>$('playerNameDialog').close();
$('playerNameForm').onsubmit=e=>{
 e.preventDefault();
 playerNick=cleanNick($('playerNameInput').value);
 try{localStorage.setItem(nickKey,playerNick)}catch{}
 $('playerNameDialog').close();render();
};
const visual={interactive:true,heroHeading:{pose:0,flip:false},rivalHeading:{pose:0,flip:true},nativeHeroHeading:{index:18,flip:false},nativeRivalHeading:{index:18,flip:true},heroPosition:null,tick:0};
let building='hall', booted=false, boardPrepared=false, troopSelection=null;
const routeStatus=(today,total)=>today>=total?'':'Красным отмечен путь на следующие дни.';
function savedTarget(){
 const d=s.destination;if(!d)return null;
 if(d.id==='royal-caravan')return R.caravanAt(s);
 if(d.id==='rival')return R.heroCanSeeRival(s)?{...s.rival,id:d.id,name:'Вражеский герой'}:null;
 return R.LANDMARKS.find(l=>l.id===d.id)??d;
}
const scout=()=>{updateScouting(s,R.W,R.H,R.LANDMARKS);R.recordRivalSight(s)};
const known=p=>wasScouted(s,p,R.W,R.H);
let drawnRoute, nextGuideCache;
const currentRoute=()=>plan?.path??(drawnRoute??= {path:(()=>{const target=savedTarget();return target&&known(target)?R.routeHero(s,target,known):null})()}).path;
function clearPlannedRoute(){
 if(traveling||!plan&&!s.destination)return false;
 plan=null;s.destination=null;s.log='Маршрут отменён.';render();return true;
}

const launchMode=new URLSearchParams(globalThis.location?.search??'');
const explicitPilot=launchMode.get('pilot')==='knight';
function readSave(key){
 try{const v=JSON.parse(localStorage.getItem(key));return v?.s?.schema===1&&v.s.hero&&v.s.army?v:null}catch{return null}
}
const tabSave=activeParty(window.history,id=>readSave(KEY+'--'+id));
let s=R.fresh(2,R.DEFAULT_SCENARIO), b=null, view='map', bootSave=null, sound=false, confirmReset=false, spellSelect=null, timer, plan=null, traveling=false, partyOnScreen=false;
bootSave=tabSave??readSave(explicitPilot?KEY+'--knight':KEY);
if(bootSave){s=bootSave.s;b=bootSave.b;sound=!!bootSave.sound}
s.scenarioId??='amber';
let observedEnd=s.end??null;
R.selectScenario(s.scenarioId,s.catalogClassic);R.syncLivingRoad(s);
function initialAdventureView(saved){
 if(b)return 'battle';
 if(s.end)return 'end';
 if(!R.same(s.hero,R.LANDMARKS[0]))return 'map';
 if(saved?.view==='castle')return 'castle';
 return 'map';
}
view=initialAdventureView(bootSave);
s.garrison??={ward:0,bow:0,rider:0};
const viewSizes={get wide(){return [R.W,R.H]},normal:[16,13],close:[12,10]};
let boardZoom=matchMedia('(max-width:600px)').matches?'close':'normal';
try{const pref=localStorage.getItem(KEY+'--map-zoom');if(pref!=='wide'&&Object.hasOwn(viewSizes,pref))boardZoom=pref}catch{}
const V={w:viewSizes[boardZoom][0],h:viewSizes[boardZoom][1],x:0,y:0};
let dragPreview=null,walkPreview=null,mapDragging=false;
function changeZoom(mode){
 if(traveling||view!=='map'||mode===boardZoom||!viewSizes[mode])return;
 const heroVisible=s.hero.x>=V.x&&s.hero.y>=V.y&&s.hero.x<V.x+V.w&&s.hero.y<V.y+V.h;
 const centerHero=mode!=='wide'&&heroVisible;
 const x=centerHero?s.hero.x+.5:V.x+V.w/2,y=centerHero?s.hero.y+.5:V.y+V.h/2;
 [V.w,V.h]=viewSizes[mode];boardZoom=mode;
 pan(Math.floor(x-V.w/2),Math.floor(y-V.h/2));
 try{mode!=='wide'&&localStorage.setItem(KEY+'--map-zoom',mode)}catch{}
 refreshCamera();syncZoom();syncMapAction();
}
function syncZoom(){
 const btn=$('zoomWide');if(btn){btn.setAttribute('aria-pressed',String(boardZoom==='wide'));btn.textContent=boardZoom==='wide'?'Вернуться к обзору':'Вся карта'}
}
let cameraReady=false, edgeTimer;
const world=document.createElement('canvas');
let mapPixels;
function syncMapDimensions(){[V.w,V.h]=viewSizes[boardZoom];mapPixels=32*adventureDensity();world.width=R.W*mapPixels;world.height=R.H*mapPixels;cameraReady=false}
syncMapDimensions();
function pan(x,y){Object.assign(V,limitCamera(x,y,V.w,V.h,R.W,R.H));cameraReady=true}
function follow(p){if(!cameraReady||p.x<V.x+1||p.y<V.y+1||p.x>=V.x+V.w-1||p.y>=V.y+V.h-1)pan(p.x-Math.floor(V.w/2),p.y-Math.floor(V.h/2))}
const tilePos={ward:'0% 0%',bow:'50% 0%',rider:'100% 0%',pike:'0% 0%',sword:'0% 0%',paladin:'100% 0%'};
const keyFor=k=>KEY+'--'+k;
const campaignPtr=id=>KEY+'--campaign-last-'+id;
const currentCollection=()=>R.scenario.collection??'march';
function save(){try{
 const raw=JSON.stringify({s,b,sound,view:view==='castle'?'castle':'map'});
 localStorage.setItem(keyFor(s.scenarioId),raw);
 if(partyOnScreen)rememberParty(window.history,s.scenarioId);
 localStorage.setItem(KEY,raw);
 if(R.scenario.march){const id=currentCollection();localStorage.setItem(campaignPtr(id),s.scenarioId);localStorage.setItem(KEY+'--active-campaign',id);if(id==='march')localStorage.setItem(KEY+'--march-last',s.scenarioId)}
}catch{}}
function loadSlot(k){try{const v=JSON.parse(localStorage.getItem(keyFor(k)));return v?.s?.scenarioId===k?v:null}catch{return null}}
function storyWins(){try{return new Set(JSON.parse(localStorage.getItem(KEY+'--finished')||'[]'))}catch{return new Set()}}
const godFinalKey=KEY+'--achievement-god-finale-v1';
function rememberVictory(){
 const godFinal=freshGodFinal(R.CAMPAIGNS,observedEnd,s,R.LEVELS.length-1);
 observedEnd=s.end??null;
 if(s.end==='won'&&(R.scenario.chapter||R.scenario.march)){
  try{const w=storyWins();w.add(s.scenarioId);localStorage.setItem(KEY+'--finished',JSON.stringify([...w]));
   if(godFinal)localStorage.setItem(godFinalKey,s.scenarioId);
  }catch{}
 }
}
function openAchievements(){
 const dlg=$('achievementsDialog');
 if(dlg.open||traveling)return;
 let evidence=false;
 try{evidence=localStorage.getItem(godFinalKey)===R.CAMPAIGNS.at(-1)?.chapters.at(-1)?.id}catch{}
 $('achievementSheet').innerHTML=achievementMarkup(campaignAchievements(R.CAMPAIGNS,storyWins(),evidence));
 dlg.showModal();
}
let scenarioMode='campaigns',regionIndex=0, selectedCollection='march', campaignLevel=2, scenarioFromFront=false;
const catalogMaps=Object.entries(R.MAPS).filter(([id])=>/^c-\d+$/.test(id));
function measureScreen(name){
 const start=performance.now();
 return ()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
  performance.clearMeasures('amber:'+name);
  const timing=performance.measure('amber:'+name,{start,end:performance.now()});
  if(launchMode.has('qa'))$('layout').dataset[name+'Ms']=String(Math.round(timing.duration));
 }));
}
function chooseScenario(id,level=s.campaignLevel??s.level,{restart=false,size=catalogDefaultSize(id)}={}){
 if(traveling)return;
 menuTheme(false);
 const done=measureScreen('play');
 document.documentElement.dataset.enteringScenario='true';
 dismissVisit();troopSelection=null;save();const slot=restart?null:loadSlot(id),saved=slot?.s.end?null:slot;
 if(saved){s=saved.s;b=saved.b;R.selectScenario(id,s.catalogClassic)}else{s=R.fresh(level,id,size);b=null}
 observedEnd=s.end??null;if(boardZoom==='wide')boardZoom=detailZoom();syncMapDimensions();plan=null;spellSelect=null;visual.heroHeading={pose:0,flip:false};visual.rivalHeading={pose:0,flip:true};building='hall';view=initialAdventureView(saved);
 if(!saved)s.log='Герой в замке. Нажми на сам замок для найма или выбери путь на карте.';
 if($('scenarioDialog').open){scenarioFromFront=false;$('scenarioDialog').close()}
 partyOnScreen=true;save();render();done();
}
function selectedResume(campaign,wins=storyWins()){
 let key=null;try{key=localStorage.getItem(campaignPtr(campaign.id))??(campaign.id==='march'?localStorage.getItem(KEY+'--march-last'):null)}catch{}
 return campaignResume(campaign,wins,loadSlot,key);
}
function lastCampaign(){
 let key=null;try{key=localStorage.getItem(KEY+'--active-campaign')}catch{}
 return campaignFor(R.CAMPAIGNS,key);
}
function openScenarios(mode,collection){
 if(traveling)return;if(typeof mode==='string')scenarioMode=mode;
 if(collection)selectedCollection=collection;
 else if(scenarioMode==='march'&&R.scenario.march)selectedCollection=currentCollection();
 const wins=storyWins(), isPicker=scenarioMode==='campaigns', isMarch=scenarioMode==='march', isStory=scenarioMode==='story', archive=scenarioMode==='archive';
 $('scenarioDialog').dataset.book=isPicker?'cover':isMarch?'route':'other';
 const group=campaignFor(R.CAMPAIGNS,selectedCollection);
 const entries=isMarch?group.chapters.map(m=>[m.id,m]):isStory?R.CHAPTERS.map(m=>[m.id,m]):archive?Object.entries(R.MAPS).slice(0,3):scenarioMode==='classic'?[['knight',R.MAPS.knight]]:Object.entries(R.MAPS).filter(([id,m])=>id.startsWith('c-')&&m.challenge.regionIndex===regionIndex);
 const frontier=group.chapters.length; // QA only: allow direct checks of all chapters.
 const count=g=>g.chapters.filter(m=>wins.has(m.id)).length;
 const tabs=[['campaigns','Кампании'],['classic','Рыцарский рубеж'],['story','Ранняя кампания · 8'],['free','Сценарии · '+catalogMaps.length],['archive','Первые карты']];
 $('scenarioTitle').textContent=isMarch?group.title:isPicker?'Выбрать кампанию':'Кампании и сценарии';
 const resume=isMarch?selectedResume(group,wins):null;
 const resumeSlot=resume&&loadSlot(resume.id)?.s,resumeGame=resumeSlot&&!resumeSlot.end?resumeSlot:null;
 const finished=isMarch&&count(group)===group.chapters.length;
 if(isMarch&&resume&&!resumeGame)campaignLevel=resume.level;
 const levelControl='<label class="campaignRegions" for="campaignBookLevel"><span>Сложность</span><select id="campaignBookLevel">'+R.LEVELS.map((label,i)=>'<option value="'+i+'" '+(i===campaignLevel?'selected':'')+'>'+label+'</option>').join('')+'</select></label>';
 const emblems={march:['♜','Лёгкая'],winter:['❄','Средняя'],tide:['⚓','Сложная'],crown:['♛','Очень сложная']};
 const tools='<div class="campaignTools"><button class="framebutton" id="bookAchievements" type="button">Достижения</button><button class="framebutton" id="bookPlayerName" type="button">Ник игрока</button></div>';
 const nav='<div class="campaignTabs" role="group" aria-label="Режим игры">'+tabs.map(([id,t])=>'<button data-mode="'+id+'" aria-pressed="'+(id===scenarioMode||id==='campaigns'&&isMarch)+'">'+t+'</button>').join('')+'</div>';
 const campaignFoot='<footer class="campaignFoot">'+nav+tools+'</footer>';
 const cards='<div class="campaignCards">'+R.CAMPAIGNS.map(g=>'<button type="button" class="campaignCard" data-campaign="'+g.id+'"><span class="campaignHeraldry" aria-hidden="true"><i>'+emblems[g.id][0]+'</i></span><strong>'+g.title+'</strong><span class="campaignSummary">'+g.summary+'</span><small>'+emblems[g.id][1]+' · '+count(g)+' / '+g.chapters.length+' глав</small></button>').join('')+'</div>';
 const buildRows=()=>entries.map(([id,m],i)=>{
  const locked=isMarch?m.march>frontier:isStory&&i>0&&!wins.has(R.CHAPTERS[i-1].id), current=id===s.scenarioId, saved=loadSlot(id)?.s;
  const scale=scenarioScale(/^c-\d+$/.test(id)?(R.catalogMap(id,saved?.catalogClassic??catalogDefaultSize(id))??m):saved&&!saved.end?campaignMap(id,saved.catalogClassic)??m:campaignMap(id,catalogDefaultSize(id))??m);
  const status=locked?'ПОБЕДИ В ПРЕДЫДУЩЕЙ ГЛАВЕ':wins.has(id)||saved?.end==='won'?'ПРОЙДЕНО':saved?.end==='lost'?'ПОРАЖЕНИЕ':current?'ТЕКУЩАЯ ПАРТИЯ':saved?'ПРОДОЛЖИТЬ':'НОВАЯ ПАРТИЯ';
  return '<button class="scenarioPick" data-scenario="'+id+'" '+(current&&!scenarioFromFront||locked?'disabled':'')+'><i class="'+m.look+'" aria-hidden="true">'+(isStory||isMarch?i+1:'')+'</i><span><b>'+m.title+'</b><span>'+(isMarch?m.challenge.label:isStory?m.intro:m.description)+'</span><small>'+scale.label+' карта · '+scale.width+' × '+scale.height+' · '+status+'</small></span></button>';
 });
 const buildRoute=()=>{
  const rows=buildRows();
  return '<div class="campaignAtlas">'+group.acts.map((_,i)=>'<section class="campaignAct"><header><h3>'+chapterAct(group,5*i+1)+'</h3><p>'+group.actBriefs[i]+'</p></header><div class="scenarioRows">'+rows.slice(i*5,i*5+5).join('')+'</div></section>').join('')+'</div>';
 };
 $('scenarioList').innerHTML=isPicker
  ? cards+'<details class="campaignExtras"><summary>Другие режимы</summary>'+campaignFoot+'</details>'
  : isMarch
  ? '<div class="campaignStart"><div class="campaignCrest" data-crest="'+group.id+'" aria-hidden="true">'+emblems[group.id][0]+'</div>'
   +(resumeGame?'<p class="campaignSaved">Сохранение · День '+resumeGame.day+' · <b>'+R.LEVELS[resume.level]+'</b></p>':levelControl)
   +(finished?'<p>Кампания пройдена. Можно открыть любую главу.</p>':'<button id="campaignPlay" class="framebutton">'+(resumeGame?'Продолжить сохранение':'Начать игру')+'</button>')
   +(resumeGame?'<button id="campaignRestart" class="framebutton" type="button">Начать заново</button><p id="campaignRestartNote" hidden>Это заменит сохранение первой главы. Другие главы останутся.</p>':'')+'</div><div class="campaignReturn"><button id="campaignBack" class="framebutton">Все кампании</button><details id="campaignDetails"><summary>Главы и подробности</summary></details></div><div id="campaignDetailsBody" hidden></div>'
  : nav+(isStory?'<p class="campaignNote">Пройдено: '+R.CHAPTERS.filter(m=>wins.has(m.id)).length+' из '+R.CHAPTERS.length+'.</p>':archive||scenarioMode==='classic'?'':'<label class="campaignRegions">Область <select id="regionChoice">'+R.REGIONS.map(([name],i)=>'<option value="'+i+'" '+(i===regionIndex?'selected':'')+'>'+name+'</option>').join('')+'</select></label>')+'<div class="scenarioRows">'+buildRows().join('')+'</div>';
 const book=$('scenarioList');
 if($('bookAchievements'))$('bookAchievements').onclick=openAchievements;
 if($('bookPlayerName'))$('bookPlayerName').onclick=openPlayerName;
 for(const btn of book.querySelectorAll('[data-campaign]'))btn.onclick=()=>{const done=measureScreen('campaign');openScenarios('march',btn.dataset.campaign);$('campaignPlay')?.focus?.({preventScroll:true});done()};
 const bindChapters=root=>{
  for(const btn of root.querySelectorAll('[data-scenario]'))btn.onclick=()=>{openedBoard=true;chooseScenario(btn.dataset.scenario,isMarch?campaignLevel:s.campaignLevel??s.level)};
 };
 bindChapters(book);
 if($('campaignDetails'))$('campaignDetails').ontoggle=e=>{
  if(!e.target.isConnected)return;
  const pane=$('campaignDetailsBody');pane.hidden=!e.target.open;
  if(e.target.open&&!pane.firstChild){
   pane.innerHTML=buildRoute()+'<p class="campaignNote">Пройдено '+count(group)+' из '+group.chapters.length+'.</p>';
   bindChapters(pane);
  }
 };
 for(const btn of book.querySelectorAll('[data-mode]'))btn.onclick=()=>openScenarios(btn.dataset.mode);
 if($('campaignBookLevel'))$('campaignBookLevel').onchange=e=>{campaignLevel=Number(e.target.value)};
 if($('campaignBack'))$('campaignBack').onclick=()=>openScenarios('campaigns');
 if($('campaignPlay'))$('campaignPlay').onclick=()=>{openedBoard=true;chooseScenario(resume?.id??group.chapters[0].id,resumeGame?resume.level:campaignLevel)};
 if($('campaignRestart'))$('campaignRestart').onclick=e=>{
  const note=$('campaignRestartNote');
  if(note.hidden){note.hidden=false;e.currentTarget.textContent='Подтвердить: начать с первой главы';return;}
  openedBoard=true;chooseScenario(group.chapters[0].id,resume.level,{restart:true});
 };
 if($('regionChoice'))$('regionChoice').onchange=e=>{regionIndex=Number(e.target.value);openScenarios('free');$('regionChoice').focus()};
 if(!$('scenarioDialog').open)$('scenarioDialog').showModal();
}
function fromMenu(mode,collection){scenarioFromFront=true;openScenarios(mode,collection);$('frontMenu').close();syncMenuMusic()}
$('scenarioDialog').addEventListener('close',()=>{if(scenarioFromFront){scenarioFromFront=false;openFront()}});

function rivalAt(p){return !!s.rival?.alive&&R.same(p,s.rival)&&R.scenario.chapter!==1}

let audio;
function tone(n=440){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});const o=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime;o.type='triangle';o.frequency.setValueAtTime(n,now);o.frequency.exponentialRampToValueAtTime(n*.69,now+.14);g.gain.setValueAtTime(.022,now);g.gain.exponentialRampToValueAtTime(.0001,now+.18);o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+.19)}catch{}}
const atHome=()=>R.same(s.hero,R.LANDMARKS[0]);
const commandArt={map:'compass',hero:'hero',castle:'keep',sideMarch:'path',sideQuest:'scroll',sideMaps:'maps',sideOptions:'tools',endTurn:'day',stageEnd:'day'};
for(const [id,key] of Object.entries(commandArt))$(id).innerHTML=uiGlyph(key)+$(id).innerHTML;
const resourceNames={gold:'Золото',wood:'Дерево',ore:'Руда',crystal:'Кристаллы'};
const resourceUse={
 gold:'Тратится в замке на найм войск, героев и постройки.',
 wood:'Тратится на здания. В замке открой «Строительство», чтобы увидеть цену.',
 ore:'Тратится на постройки и улучшения. Смотри цену в разделе «Строительство».',
 crystal:'Нужны для продвинутых построек и улучшений. Смотри цену в разделе «Строительство».'
};
function resourceTag(key,amount){
 const name=resourceNames[key];
 return '<button type="button" class="classicResource" data-resource="'+key+'" aria-label="'+name+': '+amount+'" title="'+resourceUse[key]+'">'+uiGlyph(key)+'<span>'+name+' <b>'+amount+'</b></span></button>';
}

const totals=()=>Object.values(s.army).reduce((a,c)=>a+c,0);
const icon=m=>({castle:'♜',keep:'♜',shrine:'✦',wood:'♠',tower:'♜',camp:'⚑',chest:'▣',logs:'▥',coins:'◈',ore:'◆',crystal:'♦'}[m.icon]);
function paint(onlyMap=false){
 if(view!=='map'||!$('atlas'))return;
 if(!adventureTerrainReady())return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 mapArt(world,s,traveling?visual.travelPath:currentRoute(),reduce?{...visual,tick:null}:visual);$('atlas').dataset.ground=world.dataset.ground;$('atlas').dataset.heroPosition=world.dataset.heroPosition;blitMap(dragPreview??walkPreview??V);
 if(!onlyMap&&$('mini'))paintMini();
}
function blitMap(pos){
 const canvas=$('atlas');if(!canvas)return;
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 c.drawImage(world,Math.round(pos.x*mapPixels),Math.round(pos.y*mapPixels),V.w*mapPixels,V.h*mapPixels,0,0,V.w*mapPixels,V.h*mapPixels);
}
function refreshCamera(){if(view!=='map'||traveling)return;drawMap();if($('mini'))paintMini()}
function paintMini(pos=V){
 const el=$('mini');
 if(!el)return;
 miniArt(el,s,pos);
 const sector=(n,size)=>Math.min(2,Math.floor(n*3/size));
 const directions=[['Северо-запад','Север','Северо-восток'],['Запад','Центр','Восток'],['Юго-запад','Юг','Юго-восток']];
 const area=directions[sector(s.hero.y,R.H)][sector(s.hero.x,R.W)];
 const loc=[...R.LANDMARKS].filter(m=>known(m)&&!(m.resource&&s.caches[m.id])).map(m=>[m,Math.max(Math.abs(s.hero.x-m.x),Math.abs(s.hero.y-m.y))]).sort((a,b)=>a[1]-b[1]);
 const here=loc.find(([,d])=>d===0)?.[0];
 const close=loc.filter(([,d])=>d>0&&d<=6).slice(0,2);
 const nearest=close.map(([m])=>m.name).join(' · ');
 const label=here?.name??area;
 if($('scoutWhere').textContent!==label)$('scoutWhere').textContent=label;
 if($('scoutSector').textContent!==area)$('scoutSector').textContent=area;
 if($('scoutNearby').textContent!==nearest)$('scoutNearby').textContent=nearest;
 $('scoutAround').hidden=!nearest;
}

function showMovementBudget(){
 const visible=view==='map'&&!b&&!s.end;
 if(!$('movementBudget'))document.querySelector('.stage-caption').insertAdjacentHTML('beforeend','<span id="movementBudget" class="movementBudget"><button id="movementBudgetText" type="button" title="Как тратится движение"></button><progress id="movementBar" aria-label="Остаток движения на сегодня"></progress></span>');
 $('movementBudget').hidden=!visible;
 if(!visible)return;
 const full=R.dayBudget(s),left=Math.max(0,s.move),bar=$('movementBar');
 bar.max=full;bar.value=left;
 $('movementBudgetText').textContent='Движение '+left+' / '+full;
 $('movementBudgetText').onclick=()=>showVisit('Движение героя','Тратится на шаги по карте, а на следующий день восстанавливается. Тракт экономит очки; Логистика даёт +100 в день за ранг.');

}
function animateTravel(duration,draw){
 if(!duration||typeof requestAnimationFrame!=='function'){draw(duration);return Promise.resolve()}
 return new Promise(resolve=>{
  const start=performance.now();let last=start-24;
  const frame=now=>{
   const elapsed=Math.max(0,Math.min(duration,now-start));
   let more=true;
   if(elapsed===duration||now-last>=19){more=draw(elapsed)!==false;last=now}
   if(more&&elapsed<duration)requestAnimationFrame(frame);else resolve();
  };
  requestAnimationFrame(frame);
 });
}
let armyGlanceAnchor=null, lastWalkEnd=-Infinity;
function syncArmyGlance(){
 const box=$('armyGlance');
 if(!box||box.hidden)return;
 if(view!=='map'||traveling||b||s.end){closeArmyGlance();return;}
 const items=Object.entries(s.army).filter(([,n])=>n>0).map(([key,count])=>{
  const li=document.createElement('li'),amount=document.createElement('b'),label=document.createElement('span');
  amount.textContent=String(count);label.textContent=R.unitSpec(key,!!s.town,s.faction).name;
  const portrait=document.createElement('span');
  portrait.className='town-recruit-portrait glancePortrait';portrait.setAttribute('aria-hidden','true');
  portrait.innerHTML='<span class="town-recruit-portrait" '+unitMark(key)+'></span>';
  li.append(portrait,amount,label);return li;
 });
 $('armyGlanceTitle').textContent=heroName()==='Герой'?'Войско героя':'Войско · '+heroName();
 $('armyGlanceUnits').replaceChildren(...items);
}
function closeArmyGlance(restore=false){
 const box=$('armyGlance');
 if(!box||box.hidden)return;
 box.hidden=true;
 if(restore)armyGlanceAnchor?.focus?.({preventScroll:true});
 armyGlanceAnchor=null;
}
function openArmyGlance(e){
 if(view!=='map'||traveling||b||s.end||e?.currentTarget?.closest?.('.atlas')&&e.detail>0&&performance.now()-lastWalkEnd<280)return;
 const box=$('armyGlance');
 if(box.hidden===false){closeArmyGlance(e?.detail===0);return;}
 armyGlanceAnchor=e?.currentTarget??null;dismissVisit();
 box.hidden=false;syncArmyGlance();
 if(e?.detail===0)$('armyGlanceClose').focus({preventScroll:true});
}
$('armyGlanceClose').onclick=()=>closeArmyGlance(true);
$('armyGlanceDetails').onclick=()=>{closeArmyGlance();setView('hero')};
function pendingBattle(s0=s){
 const item=s0.pendingFight;
 if(!item||s0.end||s0.scenarioId!==item.scenarioId||!R.same(s0.hero,item.at))return null;
 if(item.id==='rival')return s0.rival?.alive&&R.same(s0.rival,item.at)?item:null;
 const target=R.LANDMARKS.find(x=>x.id===item.id&&R.same(x,item.at));
 if(!target||item.neutral&&(!target.neutral||R.roadRelation(s0,target).gone))return null;
 if(!item.neutral&&(!['keep','camp'].includes(item.id)||s0.owned[item.id]))return null;
 return item;
}
function offerFight(id,{from=null,forced=false,neutral=false}={}){
 const at={x:s.hero.x,y:s.hero.y};
 s.pendingFight={id,scenarioId:s.scenarioId,at,forced,neutral,
  from:from&&Math.max(Math.abs(from.x-at.x),Math.abs(from.y-at.y))===1?{x:from.x,y:from.y}:null};
 if(!pendingBattle()){delete s.pendingFight;return false;}
 s.destination=null;plan=null;view='map';render();
 return true;
}
function contestedLandmark(m){
 if(!m||!known(m))return false;
 if(m.id==='rival')return R.heroCanSeeRival(s)&&R.same(m,s.rival);
 if(m.neutral){const relation=R.roadRelation(s,m);return !relation.gone&&relation.ally!=='player';}
 return (m.id==='camp'||m.id==='keep')&&!R.scenario.peaceful&&R.scenario.chapter!==1&&
  !s.owned[m.id]&&(m.id!=='keep'||R.canAssault(s));
}
function inspectLandmark(m,event){
 event.preventDefault();
 if(traveling||view!=='map'||!known(m))return;
 closeArmyGlance();
 if(contestedLandmark(m)){
  const {tier}=battleOutlook(R.battle(s,m.id),R.battleSpec,R.count);
  const contact=m.neutral?'Подойти можно, не вступая в бой.':'Бой начнётся только после подтверждения.';
  showVisit(m.name,outlookLabel(tier)+'. '+contact);
 }else showVisit(m.name,R.landmarkStays(m)&&s.caches[m.id]?(m.shelter?'Припасы уже забраны.':'Бонус уже получен.'):m.hint);
}
const outlookLabel=tier=>({ahead:'+ Перевес у тебя',even:'= Силы близки',behind:'− Перевес у противника',danger:'−− Сильный перевес у противника'}[tier]);
function showFightPreview(item){
 const dlg=$('fightPreview');
 if(dlg.open)return;
 const {you,enemy,tier}=battleOutlook(R.battle(s,item.id),R.battleSpec,R.count);
 const name=item.id==='rival'?'Вражеский герой':R.LANDMARKS.find(m=>m.id===item.id).name;
 $('fightPreviewMode').textContent=item.forced?'Соперник напал':'Перед боем';
 $('fightPreviewTitle').textContent=name;
 const verdict=$('fightPreviewVerdict');
 verdict.dataset.tier=tier;
 verdict.textContent=outlookLabel(tier);
 $('fightDetails').open=false;
 const row=(title,info)=>{
  const holder=document.createElement('section'),heading=document.createElement('h3'),list=document.createElement('ul');
  heading.textContent=title+' · '+info.heads;
  for(const st of info.stacks){const li=document.createElement('li');li.textContent=st.name+' · '+st.count;list.append(li);}
  holder.append(heading,list);return holder;
 };
 $('fightPreviewForces').replaceChildren(row('Твои войска',you),row('Противник',enemy));
 $('fightPreviewLeave').hidden=item.forced||(!item.from&&!item.neutral);
 dlg.showModal();
 if(!$('fightPreviewLeave').hidden)$('fightPreviewLeave').focus({preventScroll:true});
 else $('fightPreviewAttack').focus({preventScroll:true});
}
$('fightPreviewAttack').onclick=()=>{
 const item=pendingBattle();
 if(!item){$('fightPreview').close();delete s.pendingFight;save();return;}
 $('fightPreview').close();delete s.pendingFight;
 if(item.neutral&&!R.roadDecision(s,'attack')?.attack){render();return;}
 b=R.battle(s,item.id);view='battle';tone(165);render();
};
function leaveFightPreview(){
 const item=pendingBattle();
 if(item?.forced)return;
 $('fightPreview').close();delete s.pendingFight;
 if(item?.neutral)R.roadDecision(s,'leave');
 else if(item?.from){s.hero=item.from;s.log='Ты отошёл без боя.';}
 view='map';render();
 if(item)showVisit('Боя не было','Герой отошёл. Можно набрать войско или найти другой путь.');
}
$('fightPreviewLeave').onclick=leaveFightPreview;
$('fightPreview').addEventListener('cancel',e=>{e.preventDefault();leaveFightPreview()});
function showRiverHelp(){
 const crossing=R.crossingRoute(s,known);
 if(!crossing){showVisit('Река','По воде герой не пройдёт. Разведай берег в обе стороны: на карте есть мосты.');return}
 showVisit('Река',crossing.across?'Через мост можно попасть на другой берег.':crossing.frontier?'Сначала разведай край берега в сторону моста.':'Ближайший разведанный подход к мосту.');
 const btn=$('visitRoute');btn.textContent='К мосту';btn.hidden=false;
 btn.onclick=()=>walk({...crossing.p,id:'tile-'+crossing.p.x+'-'+crossing.p.y,name:'Переправа'},true);
}
async function walk(m,confirm=false){
 if(traveling||view!=='map'||s.end||b||s.pendingTreasure||s.pendingFight)return;
 if(!m)return;
 closeArmyGlance();dismissVisit();
 // At our gate, opening the castle takes priority over canceling an old route.
 if(m.id==='home'&&atHome()){plan=null;s.destination=null;s.log='Герой в замке. Здесь можно строить и нанимать.';setView('castle');return}
 const selected=plan?.m??savedTarget();
 if(!confirm&&m.id!=='royal-caravan'&&R.same(s.hero,m)&&clearPlannedRoute())return;
 if(!known(m)){
  if((m.x>R.riverColumn(m.y))!==(s.hero.x>R.riverColumn(s.hero.y))){showRiverHelp();return}
  const edge=R.knownFrontier(s,m,known);
  if(edge)return walk({...edge,id:'fog-edge-'+edge.x+'-'+edge.y,name:'Край разведки'},confirm);
  showVisit('Дорога в тумане','Отсюда не пройти к этой части карты. Попробуй подойти с другой стороны.');return;
 }
 const path=R.routeHero(s,m,known);
 if(!path){
  const ground=R.terrain(m.x,m.y);
  s.log=describeMapTarget(m,{passable:false,ground});plan=null;s.destination=null;render();
  if(ground==='water'||(m.x>R.riverColumn(m.y))!==(s.hero.x>R.riverColumn(s.hero.y)))showRiverHelp();
  else showVisit(m.name,s.log);
  return;
 }
 const walkable=R.walkBudget(s.hero,path,s.move);
 if(path.length&&!confirm&&(!selected||selected.id!==m.id)){
  plan={m,path};s.destination={id:m.id,x:m.x,y:m.y,name:m.name};
  s.log=describeMapTarget(m,{later:walkable.n<path.length});render();return;
 }
 if(path.length&&!walkable.n){s.destination={id:m.id,x:m.x,y:m.y,name:m.name,queued:true};s.log='Маршрут сохранён. Заверши ход, чтобы продолжить.';render();showVisit('Маршрут сохранён',s.log);return}
 let interruption=null,metRival=false,unexpectedRival=false,previousStep=null;
 s.destination=null;
 const i=walkable.n;
 plan=null;
 if(i){
  traveling=true;visual.travelPath=path;render();
  const instant=matchMedia('(prefers-reduced-motion: reduce)').matches||travelTempo==='instant';
  const segments=travelSchedule(s.hero,path.slice(0,i),instant?'instant':travelTempo);
  const classic=$('layout').dataset.classicArt==='true';
  let index=0,camera={x:V.x,y:V.y,w:V.w,h:V.h};
  await animateTravel(segments.at(-1).end,elapsed=>{
   // A single timeline per route: reaching a tile no longer pauses the horse.
   while(index<segments.length&&elapsed>=segments[index].end){
    const seg=segments[index++], p=seg.to;
    visual.heroHeading=heading(seg.from,p,visual.heroHeading);
    visual.nativeHeroHeading=originalHeading(seg.from,p,visual.nativeHeroHeading);
    previousStep=s.hero;
    if(rivalAt(p)&&m.id!=='rival'){unexpectedRival=true;break}
    s.move=Math.max(0,s.move-R.walkBudget(s.hero,[p],s.move).spent);s.hero=p;scout();showMovementBudget();
    Object.assign(camera,trackCamera(p,camera,R.W,R.H));
    if(rivalAt(p)){metRival=true;break}
    const found=R.LANDMARKS.find(t=>R.same(p,t)&&((t.neutral&&!R.roadRelation(s,t).gone&&!R.roadRelation(s,t).pass&&R.roadRelation(s,t).ally!=='player')||R.sealedTreasure(s,t)||R.routeFind(s,t)||(R.scenario.chapter!==1&&!R.scenario.peaceful&&(t.id==='camp'||t.id==='keep')&&!s.owned[t.id])));
    if(found){interruption=found;break}
   }
   if(metRival||unexpectedRival||interruption||index>=segments.length)return false;
   visual.travelPath=path.slice(index);
   const {from,to,start,end}=segments[index], t=(elapsed-start)/(end-start);
   const gate=R.same(from,R.LANDMARKS[0])?1-t:R.same(to,R.LANDMARKS[0])?t:0;
   visual.heroHeading=heading(from,to,visual.heroHeading);
   visual.nativeHeroHeading=originalHeading(from,to,visual.nativeHeroHeading);
   const gait=gaitFrame(t),trot=instant||classic?{stride:0,lift:0}:trotPose(elapsed,segments.at(-1).end,travelTempo);
   // Game movement stays linear. Only the painted horse's two diagonal hoof
   // pairs and its body react to each beat.
   visual.heroPosition={...between(from,to,t),gate,frame:gait.frame,lift:trot.lift,trot:trot.stride,walking:!instant};
   Object.assign(camera,trackCamera(visual.heroPosition,camera,R.W,R.H));
   walkPreview=camera;paint(true);
  });
  visual.heroPosition=null;visual.travelPath=null;walkPreview=null;
  pan(Math.round(camera.x),Math.round(camera.y));
  traveling=false;lastWalkEnd=performance.now();
 }
 if(unexpectedRival){
  s.destination=null;s.log='Герой остановился перед соперником.';render();
  showVisit('Соперник на дороге','Герой остановился. Нажми на вражеского всадника, чтобы разведать отряд, или выбери другой путь.');return;
 }
 if(metRival||!path.length&&rivalAt(s.hero)){offerFight('rival',{from:previousStep});return}
 if(!interruption&&i<path.length){s.destination={x:m.x,y:m.y,id:m.id,name:m.name,queued:true};s.log='Дальше только на следующий день. Маршрут сохранён: заверши ход, чтобы продолжить.';render();tone(270);return}
 const arrived=interruption??m;
 s.destination=interruption&&!R.same(arrived,m)&&R.routeFind(s,arrived)&&!R.sealedTreasure(s,arrived)?{x:m.x,y:m.y,id:m.id,name:m.name}:null;
 if(arrived.id==='royal-caravan'&&R.same(s.hero,R.caravanAt(s)??{x:-1,y:-1})){
  s.log='Ты догнал обоз. Теперь реши, куда пойдёт груз.';tone(460);render();$('caravanDialog').showModal();return;
 }
 const unopenedChest=arrived.id==='chest'&&!s.caches.chest, goldBefore=s.gold;
 const beforeResource=arrived.resource?s[arrived.resource]:null;
 const beforeVisit={attack:s.attack,ownedTower:s.owned.tower,ownedWood:s.owned.wood,shrine:s.shrine,visited:s.caches[arrived.id]};
 const dest=R.arrival(s,arrived,previousStep);
 if(dest==='road-talk'){view='map';tone(460);render();return;}
 if(dest==='map'&&(arrived.neutral&&R.roadRelation(s,arrived).ally==='player'||arrived.id==='road-grain'))showVisit(arrived.name,s.log);
 const resultCard=arrived.id?.startsWith('fog-edge-')?['Край разведки','Открылась новая часть карты. Можно идти дальше.']:visitResult(s,arrived,beforeVisit,R.terrain(arrived.x,arrived.y));
 if(!R.LANDMARKS.includes(arrived))s.log=resultCard?.[1]??'Герой на новой позиции. Здесь нет отдельного объекта.';
 if(resultCard&&dest==='map')showVisit(...resultCard,(arrived.artifact||arrived.obelisk||arrived.magicWell||arrived.scout||arrived.training||arrived.resource||arrived.strategic||['wood','tower','shrine'].includes(arrived.id))?'reward':'note');
 if(dest==='treasure'){view='map';tone(460);render();return}
 if(dest==='battle'){offerFight(arrived.id,{from:previousStep});return;}else{
  if(dest==='castle'){s.log='Герой вошёл в замок. Здесь можно строить и нанимать.'}
  R.evaluateQuest(s);view=s.end?'end':dest;tone(460)
 }
 render();
 if(arrived.crossingSign)showRiverHelp();
 if(arrived.obelisk&&R.scenario.relic){
  const button=$('visitRoute');button.hidden=false;button.textContent='Карта-загадка';button.onclick=openRelicPuzzle;
 }
 if(arrived.resource&&s[arrived.resource]>beforeResource)showPickup(arrived.resource);
 if(unopenedChest&&s.caches.chest&&s.gold>goldBefore){$('chestReward').textContent='Ты нашёл '+(s.gold-goldBefore)+' золотых.';$('chestDialog').showModal()}
}
async function rideVisibleRival(path){
 if(view!=='map'||!$('atlas')||travelTempo==='instant'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const onScreen=p=>p.x>=V.x&&p.x<V.x+V.w&&p.y>=V.y&&p.y<V.y+V.h;
 const segments=path.slice(1).map((to,i)=>{
  const from=path[i];return {from,to,fromKnown:R.heroCanSeeRival(s,from),toKnown:R.heroCanSeeRival(s,to)};
 }).filter(({from,to,fromKnown,toKnown})=>(fromKnown||toKnown)&&(onScreen(from)||onScreen(to)));
 if(!segments.length)return;
 traveling=true;$('stageEnd').disabled=true;
 const pace=Math.min(145,720/segments.length);
 try{
  await animateTravel(pace*segments.length,elapsed=>{
   const i=Math.min(segments.length-1,Math.floor(elapsed/pace));
   const {from,to,fromKnown,toKnown}=segments[i],u=Math.min(1,(elapsed-i*pace)/pace);
   const t=fromKnown?(toKnown?u:u*.48):.52+u*.48;
   const alpha=fromKnown&&toKnown?1:fromKnown?Math.min(1,(1-u)*3.8):Math.min(1,u*3.8);
   visual.rivalHeading=heading(from,to,visual.rivalHeading);
   visual.nativeRivalHeading=originalHeading(from,to,visual.nativeRivalHeading);
   visual.rivalPosition={...between(from,to,t),frame:gaitFrame(t).frame,lift:1.75*Math.abs(Math.sin(elapsed/34)),alpha};
   paint(true);
  });
 }finally{visual.rivalPosition=null;traveling=false;}
}
async function march(){
 if(traveling||b||s.end||s.pendingTreasure)return;
 closeArmyGlance();dismissVisit();
 const gold=s.gold,wood=s.wood,wasCaravan=R.caravanAt(s);
 R.nextDay(s);recordFirstSteps(s,'day');plan=null;
 if(s.destination?.id==='royal-caravan')s.destination=null;
 s.log=(s.town?'Неделя '+Math.ceil(s.day/7)+' · День '+((s.day-1)%7+1):'День '+s.day)+': +'+(s.gold-gold)+' золотых'+(s.wood>wood?' и +'+(s.wood-wood)+' дерева.':'.');
 if(wasCaravan)s.log+=R.caravanAt(s)?' Обоз переместился.':' Обоз покинул долину.';
 if(!(R.scenario.challenge?.id==='hold')&&R.evaluateQuest(s)){render();return}
 const route=s.rival?[{x:s.rival.x,y:s.rival.y,alive:s.rival.alive}]:[];
 const collision=R.worldTurn(s,step=>{route.push(step);if(R.heroCanSeeRival(s,step))R.recordRivalSight(s,step)});
 await rideVisibleRival(route);
 const approach=route.at(-2)??route[0];
 visual.rivalHeading=heading(approach,s.rival,visual.rivalHeading);
 visual.nativeRivalHeading=originalHeading(approach,s.rival,visual.nativeRivalHeading);
 if(collision){offerFight(collision,{forced:true});return;}else R.evaluateQuest(s);
 tone(590);render();
 if(s.roadNotice&&!b&&!s.end){showVisit('Вести с дороги',s.roadNotice);s.roadNotice=null;save();}
 const target=s.destination?.queued?savedTarget():null;
 if(target&&view==='map'&&!b&&!s.end&&!document.querySelector('dialog[open]'))await walk(target,true);
}
const roadLabels={pact:'Договориться о проходе',promise:'Помочь вернуть муку',deliver:'Вернуть муку',later:'Вернуться на карту',yield:'Пусть уходят',surrender:'Принять в войско',attack:'Атаковать',leave:'Уйти без боя'};
function showRoadDialog(){
 const dlg=$('roadDialog'),offer=R.roadDialog(s);
 if(view!=='map'||!offer||dlg.open||!known(offer.site))return;
 const {site,actions,relation}=offer,millers=site.diplomacy;
 $('roadTitle').textContent=site.name;
 $('roadCompany').textContent=site.units.map(([id,n])=>R.unitSpec(id,true,'knight').name+' · '+n).join(' / ');
 $('roadSpeech').textContent=relation.ally==='rival'?'«Мы дали слово твоему сопернику. Эту тропу мы не уступим».':
  actions.includes('deliver')?'«Вот и наша мука! Сам привёз? Теперь и мы тебе поможем».':
  relation.promise?'«Мешки наверху по тропе. Ждём до конца дня '+relation.promise+'».':
  actions.includes('surrender')?'«Нам с тобой не справиться. Отпусти нас, или возьми с собой тех, кто согласен идти».':
  actions.includes('yield')?'«Нам с тобой не справиться. Отведи войско, и мы уступим дорогу».':
  millers?'«По этой тропе ходят наши семьи. Не тронешь нас — пропустим. А если хочешь помочь, выше по тропе осталась наша мука».':
  '«Дальше наш дозор. С дороги не уйдём».';
 $('roadActions').replaceChildren(...actions.map(action=>{
  const btn=document.createElement('button');
  btn.type='button';btn.dataset.roadAction=action;btn.textContent=roadLabels[action];
  btn.onclick=()=>finishRoadTalk(action);return btn;
 }));
 dlg.showModal();
 $('roadActions').querySelector('[data-road-action=leave]')?.focus({preventScroll:true});
}
function finishRoadTalk(action){
 const dlg=$('roadDialog'),offer=R.roadDialog(s);
 if(action==='attack'&&offer?.actions.includes(action)){
  dlg.close();offerFight(offer.site.id,{neutral:true,from:s.roadTalk?.from});return;
 }
 const r=R.roadDecision(s,action);
 if(!r){if(dlg.open)dlg.close();return;}
 dlg.close();plan=null;s.destination=null;
 if(r.attack){b=R.battle(s,r.target);view='battle';tone(165);render();return;}
 view='map';render();
 if(action!=='leave')showVisit(offer.site.name,r.log);
 tone(460);
}
$('roadDialog').addEventListener('cancel',e=>{e.preventDefault();finishRoadTalk('leave');});

function syncGrowthDialogs(){
 if(b||s.end||traveling||['frontMenu','kingdomDialog','mapCatalog','scenarioDialog','settings','townDialog','caravanDialog','roadDialog'].some(id=>$(id)?.open))return;
 if(s.pendingFight){
  const item=pendingBattle();
  if(item&&view==='map'){showFightPreview(item);return;}
  if(!item){delete s.pendingFight;save();}
 }
 if(view==='map'&&R.roadDialog(s)){showRoadDialog();return;}
 const reward=R.treasureAt(s);
 if(reward&&!$('treasureChoice').open){
  $('treasureTitle').textContent=R.LANDMARKS.find(m=>m.id===s.pendingTreasure)?.name??'Сундук с сокровищами';
  $('treasureGold').textContent='Взять '+reward.gold+' золотых';
  $('treasureXp').textContent='Получить '+reward.xp+' опыта';
  $('treasureChoice').showModal();
 }else if(!reward&&R.canTrain(s)&&!$('skillChoice').open){
  $('skillChoiceTitle').textContent='Герой вырос до уровня '+(R.heroGrowth(s).level+1);
  $('skillOptions').replaceChildren(...R.availableSkills(s).map(key=>{
   const button=document.createElement('button');
   const label=document.createElement('strong'), hint=document.createElement('span');
   button.type='button';button.className='framebutton';button.dataset.skill=key;
   label.textContent=R.SKILLS[key].name+' '+['I','II','III'][R.heroRank(s,key)];
   hint.textContent=R.SKILLS[key].hint;
   button.append(label,hint);button.onclick=()=>{
    if(!R.learnSkill(s,key))return;
    if(atHome())studyGuild(s);
    $('skillChoice').close();
    if(!R.canTrain(s))R.evaluateQuest(s);
    render();
   };
   return button;
  }));
  $('skillChoice').showModal();
 }
}
function resolveTreasure(choice){
 const label=R.LANDMARKS.find(m=>m.id===s.pendingTreasure)?.name??'Сундук';
 if(!R.chooseTreasure(s,choice))return;
 $('treasureChoice').close();
 if(!R.canTrain(s))R.evaluateQuest(s);
 render();
 if(!s.end&&!$('skillChoice').open)showVisit(label,s.log,'reward');
}
$('treasureGold').onclick=()=>resolveTreasure('gold');
$('treasureXp').onclick=()=>resolveTreasure('xp');
for(const id of ['treasureChoice','skillChoice'])$(id).addEventListener('cancel',event=>event.preventDefault());
function resolveCaravan(decision){
 if(!R.decideCaravan(s,decision))return;
 $('caravanDialog').close();plan=null;s.destination=null;
 s.log=decision==='gold'?'Казна пополнилась на 600 золотых. Старый брод закрыт.':'Плотники восстановили Старый брод. Через реку теперь могут пройти обе армии.';
 if(decision==='ford'){
  const x=R.riverColumn(R.OLD_FORD_ROW),y=R.OLD_FORD_ROW;
  pan(x-Math.floor(V.w/2),y-Math.floor(V.h/2));
 }
 tone(590);render();
}
$('caravanGold').onclick=()=>resolveCaravan('gold');
$('caravanFord').onclick=()=>resolveCaravan('ford');
let battleMotion=null, battleResultAfter=0;
const reducedBattleMotion=matchMedia('(prefers-reduced-motion: reduce)');
function playBattleAction(action,team){
 const bout=b,unit=bout&&R.active(bout);
 if(!unit||unit.team!==team||battleMotion)return;
 const finish=()=>{
  if(b!==bout||R.active(b)!==unit||!R.battleAction(b,action))return;
  tone(team==='e'?190:action.type==='hit'?180:action.type==='spell'?720:340);
  spellSelect=null;advance();
 };
 if(reducedBattleMotion.matches){finish();return}
 let pose, duration;
 if(action.type==='move'){
  const route=R.battleMovePath(bout,unit,action);
  if(!route)return;
  const travel=battleTravel(route,metrics,R.battleSpec(unit).flight,R.hexDist(unit,action));
  duration=travel.duration;
  const troop=R.battleSpec(unit),family=troop.type??(unit.faction==='knight'&&unit.key.split('~')[0]==='rider'?'CAVALRY':'');
  const gait=troop.flight?'wing':/CENTAU|WOLF|BOAR|UNICORN|CAVALR|CHAMPION/i.test(family)?'hoof':'foot';
  pose=elapsed=>battleTravelPose(travel,elapsed,unit.id,gait,unit.team==='e'?-1:1);
 }else if(action.type==='hit'||action.type==='spell'){
  const target=bout.units.find(u=>u.id===action.id&&u.hp>0);
  if(!target||(action.type==='hit'&&!R.targets(bout,unit).includes(target))||
     (action.type==='spell'&&(team!=='p'||!R.canBattleSpell(bout,action.spell??'blik',target))))return;
  const travel=battleTravel([unit,target],metrics,false,1);
  const distance=R.hexDist(unit,target);
  const kind=action.type==='spell'?'magic':distance>1?'shot':'melee';
  const weapon=kind==='shot'?rangedWeapon(R.battleSpec(unit),unit.key.split('~')[0]):undefined;
  travel.duration=duration=kind==='magic'?340:kind==='shot'?Math.min(585,425+19*distance):260;
  pose=elapsed=>battleStrikePose(travel,elapsed,unit.id,target.id,kind,weapon,unit.team==='e'?-1:1);
 }else{finish();return}
 const animation=battleMotion={bout,pose:pose(0)};
 $('fightGrid').inert=true;
 for(const id of ['wait','spell'])if($(id))$(id).disabled=true;
 let started;
 function step(now){
  if(battleMotion!==animation)return;
  if(b!==bout||R.active(b)!==unit){battleMotion=null;return}
  started??=now;
  const elapsed=now-started;
  if(elapsed>=duration){battleMotion=null;finish();return}
  animation.pose=pose(elapsed);
  if($('fight'))field($('fight'),b,animation.pose);
  requestAnimationFrame(step);
 }
 requestAnimationFrame(step);
}
function handleAction(action){playBattleAction(action,'p')}
function advance(){
 if(R.outcome(b))battleResultAfter=performance.now()+(reducedBattleMotion.matches?0:280);
 render();
}
function queueBattleResult(bout){
 const result=R.outcome(bout);
 if(!result)return;
 const show=()=>{
  const dlg=$('battleResult');
  if(b!==bout||dlg.open||document.querySelector('dialog[open]'))return;
  const survivors=bout.units.filter(u=>u.team==='p').reduce((n,u)=>n+R.count(u),0);
  const initial=bout.units.filter(u=>u.team==='p').reduce((n,u)=>n+(u.initial??R.count(u)),0);
  dlg.dataset.outcome=result;
  $('battleResultTitle').textContent=result==='won'?'Победа':'Поражение';
  const after=structuredClone(s);R.settle(after,bout);
  const terminalLoss=result==='lost'&&after.end==='lost';
  const gained=[after.gold>s.gold?'+'+(after.gold-s.gold)+' золотых':'',
   result==='won'&&R.heroGrowth(after).xp>R.heroGrowth(s).xp?'+'+(R.heroGrowth(after).xp-R.heroGrowth(s).xp)+' опыта':''].filter(Boolean);
  $('battleResultSummary').textContent=result==='won'
   ?'В строю: '+survivors+' · Потери: '+Math.max(0,initial-survivors)+(gained.length?' · '+gained.join(' · '):'')
   :terminalLoss?'Твой отряд разбит. Сценарий окончен.':'Твой отряд разбит. Другой герой продолжит поход.';
  $('battleResultBlow').textContent=bout.log;
  $('battleResultContinue').hidden=terminalLoss;
  $('battleResultExit').hidden=!terminalLoss;
  dlg.showModal();
  $(terminalLoss?'battleResultExit':'battleResultContinue').focus({preventScroll:true});
  tone(result==='won'?670:130);
 };
 const delay=battleResultAfter-performance.now();
 if(delay>0)timer=setTimeout(show,delay);else show();
}
function acceptBattleResult(action='continue'){
 if(!b||!R.outcome(b))return;
 if(action==='continue'&&$('battleResultContinue').hidden)return;
 const active=s.activeHeroId;
 R.settle(s,b);b=null;view=s.end?'end':'map';
 if(active!==s.activeHeroId)cameraReady=false;
 $('battleResult').close();
 if(action==='exit'){leaveLostScenario();return;}
 render();
}
function leaveLostScenario(){
 save();openFront();$('backToBoard').hidden=true;
}
$('battleResultContinue').onclick=()=>acceptBattleResult();
$('battleResultExit').onclick=()=>acceptBattleResult('exit');
document.addEventListener('close',()=>{
 if(b&&R.outcome(b)&&!document.querySelector('dialog[open]'))queueBattleResult(b);
},true);
$('battleResult').addEventListener('cancel',event=>{event.preventDefault();if(!$('battleResultContinue').hidden)acceptBattleResult()});
function bindBattle(){
 const a=R.active(b), player=a.team==='p', us=R.moves(b,a), ts=R.targets(b,a);
 const grid=$('fightGrid');
 for(let y=0;y<R.BH;y++)for(let x=0;x<R.BW;x++){
  const t=b.units.find(u=>u.hp>0&&u.x===x&&u.y===y), casting=!!spellSelect;
  const isMove=!casting&&us.some(p=>p.x===x&&p.y===y), canHit=casting?R.canBattleSpell(b,spellSelect,t):ts.includes(t);
  if(!player||!canHit&&!isMove)continue;
  const bt=document.createElement('button');
  bt.style.cssText='left:'+((metrics.sx+(x+(y%2)*.5)*metrics.cw)/metrics.w*100)+'%;top:'+((metrics.sy+y*metrics.row)/metrics.h*100)+'%;width:'+(metrics.cw/metrics.w*100)+'%;height:'+(metrics.ch/metrics.h*100)+'%';
  bt.setAttribute('aria-label',canHit?(casting?getSpell(spellSelect).name+' → ':'Атаковать ')+R.battleSpec(t).name:'Шаг '+(x+1)+', '+(y+1));
  bt.onclick=()=>handleAction(canHit?{type:casting?'spell':'hit',id:t.id,spell:spellSelect}:{type:'move',x,y});grid.append(bt);
 }
 if($('wait'))$('wait').onclick=()=>handleAction({type:'wait'});
 if($('spell'))$('spell').onclick=()=>{if(spellSelect){spellSelect=null;render();return}const panel=$('fightSpells');panel.hidden=!panel.hidden};
 for(const bt of $('surface').querySelectorAll('[data-cast]'))bt.onclick=()=>{spellSelect=bt.dataset.cast;render();};
 if(!player&&!$('frontMenu').open&&!$('mapCatalog').open&&!$('scenarioDialog').open){timer=setTimeout(()=>{if(b&&R.active(b).team==='e'){playBattleAction(R.aiMove(b),'e')}},390)}
}
function fitMapViewport(){
 const surface=$('surface');
 if(boardZoom==='wide')return;
 const {clientWidth:w,clientHeight:h}=surface;
 if(w<64||h<64)return;
 const tile=(boardZoom==='close'?53:40)*(w<520?.77:1);
 const cols=Math.min(R.W,boardZoom==='close'?20:31,Math.max(5,Math.round(w/tile)));
 const rows=Math.min(R.H,boardZoom==='close'?16:22,Math.max(5,Math.round(h/tile)));
 if(cols===V.w&&rows===V.h)return;
 const x=cameraReady?V.x+V.w/2:s.hero.x+.5,y=cameraReady?V.y+V.h/2:s.hero.y+.5;
 V.w=cols;V.h=rows;pan(Math.floor(x-cols/2),Math.floor(y-rows/2));
}
let resizeMapFrame=0;
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{
 cancelAnimationFrame(resizeMapFrame);
 resizeMapFrame=requestAnimationFrame(()=>{
  if(view!=='map'||!$('atlas')||traveling||mapDragging||boardZoom==='wide')return;
  const {w,h}=V;fitMapViewport();
  if(w!==V.w||h!==V.h){drawMap();if($('mini'))paintMini();}
 });
}).observe($('surface'));
let mapZoomLock=null;
function drawMap(){
 fitMapViewport();
 $('layout').dataset.mapZoom=boardZoom;
 $('layout').style.setProperty?.('--map-ratio',String(V.h/V.w));
 if(!cameraReady)follow(s.hero);
 $('surface').innerHTML='<div class="atlas"><canvas id="atlas" width="'+V.w*mapPixels+'" height="'+V.h*mapPixels+'" aria-label="Карта приключений. Перетаскивай для обзора; прокручивай для изменения масштаба" role="img"></canvas><span class="mapEdgeTip" id="mapEdgeTip" role="status" hidden></span><div class="mapButtons" id="mapButtons" style="grid-template-columns:repeat('+V.w+',1fr);grid-template-rows:repeat('+V.h+',1fr)"></div></div>';
 const el=$('atlas');
 wireMapDrag(el);
 el.addEventListener('click',e=>{const r=el.getBoundingClientRect(),lx=(e.clientX-r.left)*V.w/r.width,ly=(e.clientY-r.top)*V.h/r.height,
  x=V.x+Math.min(V.w-1,Math.max(0,Math.floor(lx))),y=V.y+Math.min(V.h-1,Math.max(0,Math.floor(ly)));
  const at=atHome(),heroX=s.hero.x-V.x+(at?.72:.50),heroY=s.hero.y-V.y+(at?.74:.45);
  const caravan=R.caravanAt(s);
  const home=R.LANDMARKS[0];
  if(Math.abs(lx-(home.x-V.x+.5))<1.13&&ly>=home.y-V.y-1.28&&ly<home.y-V.y+.96&&!(at&&Math.abs(lx-heroX)<.39&&Math.abs(ly-heroY)<.48)){setView('castle');return}
  if(caravan&&caravan.x===x&&caravan.y===y){walk(caravan);return}
  if(Math.abs(lx-heroX)<.36&&Math.abs(ly-heroY)<.46){openArmyGlance(e);return}
  walk(R.LANDMARKS.find(m=>m.x===x&&m.y===y)??{x,y,id:'tile-'+x+'-'+y,name:terrainLabelAt(known({x,y})?R.terrain(x,y):null)})});
 refreshMapTargets($('mapButtons'));
 paint(true);
}
function showMapEdge(dir,wide=false){
 const el=$('mapEdgeTip');if(!el)return;
 el.hidden=false;el.textContent=wide?'Вся карта уже на экране. Нажми «Приблизить», чтобы двигать обзор.':'Граница карты: '+dir+'. Туман внутри карты можно прокручивать.';
 clearTimeout(edgeTimer);edgeTimer=setTimeout(()=>{if(el.isConnected)el.hidden=true},2900);
}
function wireMapDrag(canvas){
 const layer=canvas.parentElement;
 if(!layer)return;
 const hotspot=$('mapButtons'),pointers=new Map();
 let base=null,blockClick=false,wheelEnd=null;
 const paintPreview=pos=>{blitMap(pos);if($('mini'))paintMini(pos)};
 const movable=()=>V.w<R.W||V.h<R.H;
 const centroid=()=>{
  let x=0,y=0;
  for(const p of pointers.values()){x+=p.x;y+=p.y}
  return {x:x/pointers.size,y:y/pointers.size};
 };
 const rebase=(moving)=>{
  const r=canvas.getBoundingClientRect();
  base={point:centroid(),origin:{...(dragPreview??V)},width:r.width,height:r.height,type:pointers.values().next().value.type,moved:moving};
 };
 const markDragging=()=>{mapDragging=true;layer.classList.add('mapIsDragging')};
 const finishView=(commit=true)=>{
  const active=$('atlas')===canvas;
  if(active&&commit&&dragPreview)pan(Math.round(dragPreview.x),Math.round(dragPreview.y));
  dragPreview=null;mapDragging=false;layer.classList.remove('mapIsDragging');
  if(active){refreshMapTargets(hotspot);paintPreview(V)}
 };
 layer.addEventListener('pointerdown',e=>{
  if(traveling||e.button!==0||pointers.has(e.pointerId)||pointers.size&&e.pointerType!=='touch')return;
  if(wheelEnd){clearTimeout(wheelEnd);wheelEnd=null;finishView()}
  if(!pointers.size)blockClick=false;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,type:e.pointerType});
  rebase(pointers.size>1||!!base?.moved);
  if(base.moved){
   blockClick=true;markDragging();
   for(const id of pointers.keys()){try{layer.setPointerCapture?.(id)}catch{}}
  }
 });
 layer.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p||!base)return;
  p.x=e.clientX;p.y=e.clientY;
  const now=centroid(),dx=now.x-base.point.x,dy=now.y-base.point.y;
  if(!base.moved){
   if(!isMapDrag(dx,dy,base.type))return;
   base.moved=true;blockClick=true;markDragging();
   try{layer.setPointerCapture?.(e.pointerId)}catch{}
  }
  dragPreview=dragCamera(base.origin,dx,dy,base.width,base.height,V.w,V.h,R.W,R.H);
  if(dragPreview.x===base.origin.x&&dragPreview.y===base.origin.y){
   const direction=Math.abs(dy)>Math.abs(dx)?(dy<0?'юг':'север'):(dx<0?'восток':'запад');
   showMapEdge(direction,!movable());
  }else if($('mapEdgeTip'))$('mapEdgeTip').hidden=true;
  paintPreview(dragPreview);
 });
 const finish=(e,cancel=false)=>{
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  const moved=base?.moved;
  if(pointers.size){rebase(moved);return}
  base=null;
  if(moved)finishView(!cancel);
 };
 layer.addEventListener('pointerup',e=>finish(e));
 layer.addEventListener('pointercancel',e=>finish(e,true));
 layer.addEventListener('lostpointercapture',e=>finish(e,true));
 layer.addEventListener('pointerleave',e=>{if(!base?.moved)finish(e,true)});
 layer.addEventListener('wheel',e=>{
  if(traveling||pointers.size||e.ctrlKey)return;
  if(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)*2&&Math.abs(e.deltaY)>9){
   e.preventDefault();
   if(!mapZoomLock){mapZoomLock=setTimeout(()=>{mapZoomLock=null},175);
    if(wheelEnd){clearTimeout(wheelEnd);wheelEnd=null;finishView();}
    changeZoom(e.deltaY<0?(boardZoom==='wide'?'normal':'close'):(boardZoom==='close'?'normal':boardZoom));
   }
   return;
  }
  if(!movable()){if(e.deltaY||e.deltaX){e.preventDefault();showMapEdge('',true)}return;}
  const r=canvas.getBoundingClientRect(),unit=e.deltaMode===1?18:e.deltaMode===2?Math.min(r.width,r.height):1;
  const deltaX=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*unit,deltaY=(e.shiftKey&&!e.deltaX?0:e.deltaY)*unit;
  if(!deltaX&&!deltaY)return;
  e.preventDefault();
  const axis=(delta,n,px)=>delta?Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta)*n/Math.max(1,px))):0;
  const from=dragPreview??V,pos=limitCamera(from.x+axis(deltaX,V.w,r.width),from.y+axis(deltaY,V.h,r.height),V.w,V.h,R.W,R.H);
  if(pos.x===from.x&&pos.y===from.y){
   const dir=Math.abs(deltaY)>=Math.abs(deltaX)?(deltaY>0?'юг':'север'):(deltaX>0?'восток':'запад');
   showMapEdge(dir);return;
  }
  if($('mapEdgeTip'))$('mapEdgeTip').hidden=true;dragPreview=pos;markDragging();paintPreview(pos);
  clearTimeout(wheelEnd);wheelEnd=setTimeout(()=>{wheelEnd=null;finishView()},125);
 },{passive:false});
 layer.addEventListener('click',e=>{
  if(blockClick){e.stopImmediatePropagation();e.preventDefault();blockClick=false}
 },true);
}
function refreshMapTargets(hotspot){
 if(!hotspot)return;
 hotspot.innerHTML='';
 for(const m of [...R.LANDMARKS,R.caravanAt(s)].filter(Boolean)){
  if((m.artifact||m.resource&&!R.landmarkStays(m))&&s.caches[m.id]||m.neutral&&R.roadRelation(s,m).gone||!R.grainShown(s,m)||!known(m)||m.x<V.x-(m.id==='home'?1:0)||m.x>=V.x+V.w+(m.id==='home'?1:0)||m.y<V.y-(m.id==='home'?1:0)||m.y>=V.y+V.h+(m.id==='home'?1:0))continue;
  const btn=document.createElement('button');btn.style.gridArea=(m.y-V.y+1)+' / '+(m.x-V.x+1);btn.title=m.name+' · '+(R.landmarkStays(m)&&s.caches[m.id]?(m.shelter?'Припасы уже забраны':'Бонус уже получен'):m.hint);btn.dataset.landmark=m.id;
  if(m.neutral){
   const relation=R.roadRelation(s,m),ally=relation.ally;
   btn.dataset.roadSide=ally??'neutral';
   if(m.company)btn.dataset.watchCompany='true';
   btn.title=m.name+' · '+(ally==='player'?'Твой союзник':ally==='rival'?'Союзник соперника':relation.pass?'Договор о проходе':'Нейтральный отряд · '+m.units.reduce((total,[,n])=>total+n,0)+' бойцов');
   btn.innerHTML='<span class="roadSentryMark" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M3 11V1m0 1h6L7.4 4l1.6 2H3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></span>';
  }
  const home=m.id==='home';
  if(home){
   // The castle artwork is nearly two tiles across, and its towers rise over the tile above.
   // Position its hit area over the picture rather than sending the rider to a background tile.
   btn.style.cssText='position:absolute;left:'+((m.x-V.x-.73)*100/V.w)+'%;top:'+((m.y-V.y-1.40)*100/V.h)+'%;width:'+(2.46*100/V.w)+'%;height:'+(2.55*100/V.h)+'%;z-index:4;clip-path:polygon(2% 28%,31% 4%,67% 4%,98% 28%,100% 93%,82% 100%,11% 100%,0 87%)';
   btn.title=atHome()?'Открыть замок':'Вернуть героя в замок';
  }
  btn.setAttribute('aria-label',home?(atHome()?'Открыть замок':'Вернуть героя в замок'):'На карте: '+m.name);
  btn.onclick=()=>home?setView('castle'):walk(m);btn.oncontextmenu=event=>inspectLandmark(m,event);hotspot.append(btn);
 }
 const relic=R.scenario.relic;
 if(!traveling&&relic&&s.relicMarked&&!s.relicFound&&s.relicClues?.length>=relic.fragments&&
    relic.x>=V.x&&relic.x<V.x+V.w&&relic.y>=V.y&&relic.y<V.y+V.h){
  const mark=document.createElement('button');mark.type='button';mark.className='relicDigMark';
  mark.setAttribute('aria-label','Место раскопок');mark.title='Место раскопок';mark.textContent='×';
  mark.style.gridArea=(relic.y-V.y+1)+' / '+(relic.x-V.x+1);
  mark.onclick=()=>R.same(s.hero,relic)?openRelicPuzzle():walk({...relic,id:'tile-'+relic.x+'-'+relic.y,name:'Место раскопок'});
  hotspot.append(mark);
 }
 if(!traveling){
  addRiderHit(hotspot,s.hero,true);
  addReserveHit(hotspot);
  if(R.heroCanSeeRival(s))addRiderHit(hotspot,s.rival,false);
  else if(s.rival?.alive&&known(s.rivalSight)){
   const last=s.rivalSight;
   if(last.x>=V.x&&last.x<V.x+V.w&&last.y>=V.y&&last.y<V.y+V.h){
    const mark=document.createElement('button');mark.type='button';
    mark.style.gridArea=(last.y-V.y+1)+' / '+(last.x-V.x+1);mark.dataset.rider='last-seen';
    mark.setAttribute('aria-label','Последнее место, где видели соперника');
    mark.title='Последний раз видели здесь · день '+last.day;
    mark.onclick=()=>showVisit('Соперник вне обзора','Последний раз замечен здесь, день '+last.day+'. Сейчас его позиция неизвестна.');
    hotspot.append(mark);
   }
  }
 }
}
function addReserveHit(layer){
 const reserve=s.heroReserve;if(!reserve||R.same(reserve.hero,s.hero)||R.same(reserve.hero,R.LANDMARKS[0]))return;
 const x=reserve.hero.x-V.x+.5,y=reserve.hero.y-V.y+.48;
 if(x<0||x>=V.w||y<0||y>=V.h)return;
 const button=document.createElement('button');button.type='button';button.className='mapRiderHit mapReserveHit';button.dataset.rider='reserve';
 button.title='Выбрать: '+partyName(reserve.id);button.setAttribute('aria-label',button.title);
 button.textContent='◆';button.style.cssText='position:absolute;left:'+((x-.35)*100/V.w)+'%;top:'+((y-.47)*100/V.h)+'%;width:'+(0.7*100/V.w)+'%;height:'+(0.94*100/V.h)+'%;z-index:5';
 button.onclick=()=>chooseReserve();layer.append(button);
}
function addRiderHit(layer,person,own){
 const home=own&&atHome(),x=person.x-V.x+(home?.72:.50),y=person.y-V.y+(home?.55:.45);
 if(x<0||y<0||x>=V.w||y>=V.h)return;
 const button=document.createElement('button');
 button.type='button';button.className=home?'mapRiderHit mapGarrisonMark':'mapRiderHit';button.dataset.rider=own?'own':'rival';
 if(home)button.dataset.station='inside-castle';
 else if(!own)button.innerHTML='<span class="roadSentryMark enemyRiderMark" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M3 11V1m0 1h6L7.4 4l1.6 2H3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></span>';
 const w=home?.78:.8,h=home?.93:1.1;
 button.style.cssText='position:absolute;left:'+((x-w/2)*100/V.w)+'%;top:'+((y-h/2)*100/V.h)+'%;width:'+(w*100/V.w)+'%;height:'+(h*100/V.h)+'%;z-index:5';
 button.title=home?'Герой в замке: посмотреть войско':own?'Посмотреть войско героя':'Разведать войско противника';
 button.setAttribute('aria-label',button.title);
 button.onclick=own?openArmyGlance:inspectRival;
 if(own)button.setAttribute('aria-controls','armyGlance');
 layer.append(button);
}
function inspectRival(){
 if(view!=='map'||traveling||!R.heroCanSeeRival(s))return;
 const range=n=>n<5?'1–4':n<10?'5–9':n<20?'10–19':n<50?'20–49':n<100?'50–99':'100+';
 const ranks=R.battle(s,'rival').units.filter(u=>u.team==='e'&&u.hp>0);
 const items=ranks.map(u=>'<li><span>'+R.battleSpec(u).name+'</span><b>'+range(R.count(u))+'</b></li>').join('');
 openTownDialog(townTitle('Вражеский герой')+'<p>Разведка видит типы отрядов и примерную численность.</p><ul class="heroUnits">'+items+'</ul><div class="town-actions"><button type="button" id="rivalPlan" class="primary">Наметить путь</button></div>');
 $('rivalPlan').onclick=()=>{
  $('townDialog').close();
  if(!R.heroCanSeeRival(s))return;
  const m={...s.rival,id:'rival',name:'Вражеский герой'},path=R.routeHero(s,m,known);
  if(!path){s.log='Дорога к противнику пока не разведана.';render();return}
  plan={m,path};s.destination={id:m.id,x:m.x,y:m.y,name:m.name};
  s.log='Путь намечен. Бой начнётся только при встрече.';render();
 };
}
const townBuildings=[
 {key:'hall',name:'Цитадель',zone:[1,9,46,46]},
 {key:'ward',name:'Казарма',zone:[2,67,39,29]},
 {key:'bow',name:'Стрельбище',zone:[59,7,40,53]},
 {key:'rider',name:'Конюшня',zone:[56,70,36,28]}
];
const townLabels={hall:'Цитадель',ward:'Хижина',bow:'Стрельбище',rider:'Арена',forge:'Кузница',armory:'Оружейная',well:'Колодец',tavern:'Таверна',cathedral:'Собор'};
const townScenes=new Map();
function realmArt(id){return id==='knight'?'./art/amber-town-day.webp':'./art/kingdoms/'+id+'.svg'}
function townImage(id){
 if(!townScenes.has(id)){
  const pic=new Image();pic.onload=()=>{if(view==='castle'&&kingdom(s.faction).id===id)paintTown();};
  pic.src=realmArt(id);townScenes.set(id,pic);
 }
 return townScenes.get(id);
}
function paintTown(){const el=$('townPhoto');if(!el)return;const id=kingdom(s.faction).id;
 if(id==='knight'&&el.height===256&&paintNativeTown(el,s))return;
 const img=townImage(id);if(!img.complete||!img.naturalWidth)return;
 const c=el.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(img,0,0,640,282);
}
townImage('knight');
function unitMark(k){
 const art=R.unitSpec(k,!!s.town,s.faction).art;
 return 'data-portrait="'+(k==='guest-peasants'?'ward':baseUnit(k))+'" data-grade="'+tierOf(k)+'"'+(art?' data-realm-unit="'+art+'" style="--realm-art:url(art/kingdom-units/'+art+'.svg)"':'');
}
function token(k,n,button=false,from='army'){
 const name=R.unitSpec(k,!!s.town,s.faction).name, count=n?'<span class="troop-count">'+n+'</span>':'·';
 const portrait=n?' '+unitMark(k):'', common='class="token '+(!n?'emptyslot':'')+'"'+portrait+' title="'+name+': '+n+'"';
 if(button)return '<button type="button" '+common+' data-troop="'+k+'" data-from="'+from+'" data-roster-slot draggable="true" aria-pressed="false" aria-label="'+(from==='army'?'Армия героя':'Гарнизон')+' · '+name+' · '+n+'" '+(!n||!atHome()||s.end?'disabled':'')+'>'+count+'<span class="stack-name" aria-hidden="true">'+name+'</span></button>';
 return '<span '+common+'>'+count+'</span>';
}
function rosterName(row){return row==='army'?'Армия героя':'Гарнизон';}
function row(from,title){
 const available=atHome()&&!s.end, occupied=Object.entries(s[from]).filter(([,n])=>n>0);
 const empty=()=>available?'<button type="button" class="token emptyslot" data-roster-slot data-from="'+from+'" aria-label="'+rosterName(from)+' · Пустая клетка" disabled></button>':'<span class="token emptyslot" aria-hidden="true"></span>';
 const label=from==='army'?(available?title:'Герой вне замка'):title;
 return '<div class="townrow" aria-label="'+label+'"><span class="roster-label">'+(from==='army'&&available?'<canvas id="townMounted" width="52" height="49" aria-label="Герой на коне в замке" role="img"></canvas>':'')+label+'</span>'+
  (from==='army'&&!available?'':occupied.map(([k,n])=>token(k,n,true,from)).join(''))+
  Array.from({length:from==='army'&&!available?5:Math.max(0,5-occupied.length)},empty).join('')+'</div>';
}
function openTownDialog(html){
 const el=$('townDialog');
 el.setAttribute('aria-labelledby','townDialogTitle');
 $('townDialogBody').innerHTML=html;
 if(!el.open)el.showModal();
 const exit=$('townDialogExit');if(exit)exit.onclick=leaveCastle;
 $('townDialogTitle')?.focus({preventScroll:true});
 el.scrollTop=0;

}
function townTitle(t){return '<form method="dialog" class="dialoghead"><h2 id="townDialogTitle" tabindex="-1">'+t+'</h2><button aria-label="'+(view==='castle'?'Вернуться к замку':'Закрыть')+'">✕</button></form>'+(view==='castle'?'<div class="townDialogReturn"><button id="townDialogExit" type="button">Выйти на карту</button></div>':'')}
function rideHome(){
 if(traveling||b||s.end||s.pendingTreasure)return;
 if(atHome()){setView('castle');return;}
 if($('townDialog').open)$('townDialog').close();
 const home=R.LANDMARKS[0];
 view='map';cameraReady=false;follow(s.hero);
 if(!s.move){s.destination={id:home.id,x:home.x,y:home.y,name:home.name,queued:true};plan=null;s.log='Путь к замку отмечен. Заверши ход, чтобы продолжить.';render();showVisit('Путь к замку',s.log);return;}
 showVisit('Путь к замку','Герой войдёт в замок, когда доберётся до ворот.');
 walk(home,true);
}
function leaveCastle(){
 if(view!=='castle')return;
 troopSelection=null;
 const done=measureScreen('townExit');
 if($('townDialog').open)$('townDialog').close();
 const departing=s;
 if(atHome())s.log='Герой пока в замке. Выбери место на карте, чтобы отправить его в путь.';
 setView('map');
 const finish=()=>{if(s!==departing||view!=='map')return;$('layout').scrollIntoView({block:'start',behavior:'instant'});done()};
 if(adventureTerrainReady())finish();else prepareAdventureTerrain(s).then(ok=>{if(ok)finish()});
}

const recruitBuildings={ward:'hut',bow:'range',rider:'arena'};
const legacyStableCost=[90,4];
const recruitPlace=target=>target==='army'?'армия героя':'гарнизон';
const recruitAction=(q,hireId,k)=>'<div class="town-hire-card">'+
 '<div class="town-hire-summary">'+'<span class="town-recruit-portrait hire-portrait" '+unitMark(q.unit??k)+' aria-hidden="true"></span><div><p><b>'+R.unitSpec(q.unit??k,!!s.town,s.faction).name+'</b></p><p><strong>В наличии: '+q.stock+'</strong> · '+q.price+' золотых за бойца</p><p>Назначение: '+recruitPlace(q.target)+' · В казне: '+s.gold+' золотых</p></div></div>'+
 (q.max?'<p>Можно нанять <strong>'+q.max+'</strong> из '+q.stock+'. Выбери количество ниже.</p>'+
 '<div class="town-quantity"><label for="hireN">Количество</label><div><button type="button" class="framebutton" id="hireLess" aria-label="Уменьшить количество">−</button><input id="hireN" type="number" inputmode="numeric" min="1" max="'+q.max+'" step="1" value="1" aria-describedby="hireTotal"><button type="button" class="framebutton" id="hireMore" aria-label="Увеличить количество">+</button><button type="button" class="framebutton" id="hireMax">'+(q.max===q.stock?'Все ':'Макс. ')+q.max+'</button></div></div>'+
 '<p id="hireTotal" aria-live="polite">Итого: '+q.price+' золотых</p>':'<p class="town-blocker">'+q.reason+'</p>')+
 '<button type="button" class="primary town-hire-submit" id="'+hireId+'" '+(q.max?'':'disabled')+'>Нанять'+(q.max?' 1':'')+'</button></div>';
function wireRecruit(k,q,hireId,again){
 const buy=$(hireId), input=$('hireN');
 if(!q.max||!buy||!input)return;
 const valid=()=>Number.isSafeInteger(input.valueAsNumber)&&input.valueAsNumber>=1&&input.valueAsNumber<=q.max;
 const refresh=()=>{
  const n=input.valueAsNumber,ok=valid();
  buy.disabled=!ok;
  buy.textContent=ok?'Нанять '+n:'Нанять';
  $('hireLess').disabled=ok&&n===1;
  $('hireMore').disabled=ok&&n===q.max;
  $('hireTotal').textContent=ok?'Итого: '+n*q.price+' золотых':'Введи целое число от 1 до '+q.max+'.';
 };
 const set=n=>{input.value=String(Math.max(1,Math.min(q.max,n)));refresh()};
 input.oninput=refresh;
 $('hireLess').onclick=()=>set((valid()?input.valueAsNumber:2)-1);
 $('hireMore').onclick=()=>set((valid()?input.valueAsNumber:0)+1);
 $('hireMax').onclick=()=>set(q.max);
 refresh();
 buy.onclick=()=>{
  const n=input.valueAsNumber;
  if(!valid()){input.reportValidity();return}
  if(!R.hireMany(s,k,n)){again('Проверь наличие, золото и свободные ячейки.');return}
  const result='Нанято: '+R.unitSpec(q.unit??k,!!s.town,s.faction).name.toLowerCase()+' · '+n+' ('+n*q.price+' золотых). Назначение: '+recruitPlace(q.target)+'.';
  s.log=result;tone(510);R.evaluateQuest(s);
  $('townDialog').close();render();
  if(!s.end&&view==='castle'){
   const what=q.unit??k;
   const slot=$('surface').querySelector('[data-from="'+q.target+'"][data-troop="'+what+'"]');
   if(slot){slot.dataset.recruited='true';slot.focus({preventScroll:true});}
   const receipt=$('townHireReceipt');
   receipt.textContent='В '+(q.target==='army'?'войско':'гарнизон')+': '+n+' × '+R.unitSpec(what,!!s.town,s.faction).name+' · −'+n*q.price+' золота';
   receipt.hidden=false;
   setTimeout(()=>{receipt.hidden=true;if(slot)delete slot.dataset.recruited},3400);
  }
 };
}
const recruitFeedback=text=>text?'<p class="town-feedback" role="status">'+text+'</p>':'';
const townBack=()=>'<button type="button" class="framebutton" id="allWorks">Все постройки</button>';
function showBuilding(k,result='',origin=''){
 building=k;
 const h=townBuildings.find(m=>m.key===k)??townBuildings[0];
 if(k==='hall'){openRecruitMenu();return;}
 if(k==='rider'&&!s.stable){
  const need=shortage(s,legacyStableCost),here=atHome(),canBuild=here&&!need&&!s.end;
  openTownDialog(townTitle(h.name)+'<p>Построй конюшню, чтобы открыть найм всадников. Стоимость: 90 золотых · 4 дерева</p>'+
   (!here?'<p class="town-blocker">Верни героя в замок для строительства.</p>':need?'<p class="town-blocker">Не хватает: '+need+'.</p>':'')+
   '<div class="town-actions"><button type="button" class="framebutton" id="stable" '+(canBuild?'':'disabled')+'>Построить конюшню</button></div>');
  $('stable').onclick=()=>{if(R.buildStable(s)){s.log='Конюшня готова. Теперь можно нанять всадников.';tone(520);render();showBuilding(k,s.log)}};
  return;
 }
 const q=R.hireQuote(s,k);
 openTownDialog(townTitle(h.name)+recruitFeedback(result)+recruitAction(q,'recruit',k)+(origin==='recruit'?'<button class="framebutton" id="backHire" type="button">К списку войск</button>':''));
 if($('backHire'))$('backHire').onclick=openRecruitMenu;
 wireRecruit(k,q,'recruit',text=>showBuilding(k,text,origin));
}
function bindRoster(){
 const roster=$('surface').querySelector('.townRoster');
 const status=$('rosterHint');
 if(!roster||!status)return;
 const quick=$('quickTransfer');
 const hint='';
 function paintSelection(message=''){
  for(const btn of roster.querySelectorAll('[data-roster-slot]')){
   const selected=!!troopSelection&&btn.dataset.from===troopSelection.from&&btn.dataset.troop===troopSelection.key;
   if(btn.dataset.troop)btn.setAttribute('aria-pressed',String(selected));
   const target=!!troopSelection&&btn.dataset.from!==troopSelection.from;
   if(!btn.dataset.troop)btn.disabled=!target;
   btn.classList.toggle('rosterTarget',target);

  }
  const q=troopSelection?R.transferQuote(s,troopSelection.key,troopSelection.from):null;
  const canMove=q&&q.max>=s[troopSelection.from][troopSelection.key];
  if(quick){
   quick.hidden=!canMove;
   quick.textContent=q?.target==='army'?'В войско героя':'В гарнизон';
  }
  status.textContent=message||(troopSelection?(canMove?'Выбери клетку в другом ряду.':q?.reason||'В войске героя должен остаться хотя бы один боец. Выбери другой отряд для обмена.'):hint);
  status.parentElement.hidden=!status.textContent&&!canMove;

 }
 function moveTo(btn,keyboard){
  const source=troopSelection;
  if(!source||!btn||btn.dataset.from===source.from)return;
  const result=R.moveTroopStack(s,source.from,source.key,btn.dataset.from,btn.dataset.troop??null);
  if(!result.ok){paintSelection(result.reason);return;}
  const to=btn.dataset.from;
  troopSelection=null;
  s.log=result.swap?'Отряды поменялись местами.':R.unitSpec(source.key,!!s.town,s.faction).name+': '+result.amount+' → '+(to==='army'?'в армию героя.':'в гарнизон.');
  tone(500);render();
  if(keyboard)$('surface').querySelector('[data-from="'+to+'"][data-troop="'+source.key+'"]')?.focus({preventScroll:true});
  const feedback=$('rosterHint');
  if(feedback){feedback.textContent=s.log;feedback.parentElement.hidden=false;}

 }
 if(quick)quick.onclick=()=>{
  if(!troopSelection)return;
  const from=troopSelection.from==='army'?'garrison':'army';
  const row=[...roster.querySelectorAll('[data-from="'+from+'"]')];
  const dest=row.find(btn=>btn.dataset.troop===troopSelection.key)||row.find(btn=>!btn.dataset.troop);
  if(dest)moveTo(dest,true);
 };
 roster.onclick=e=>{
  const btn=e.target.closest('[data-roster-slot]');if(!btn||btn.disabled)return;
  const from=btn.dataset.from,key=btn.dataset.troop;
  if(troopSelection&&from!==troopSelection.from){moveTo(btn,e.detail===0);return;}
  if(!key)return;
  troopSelection=troopSelection?.key===key&&troopSelection.from===from?null:{from,key};
  paintSelection();
 };
 roster.ondragstart=e=>{
  const btn=e.target.closest('[data-troop]');if(!btn||btn.disabled){e.preventDefault();return;}
  troopSelection={from:btn.dataset.from,key:btn.dataset.troop};
  e.dataTransfer?.setData('text/plain',R.unitSpec(troopSelection.key,!!s.town,s.faction).name);
  if(e.dataTransfer)e.dataTransfer.effectAllowed='move';paintSelection();
 };
 roster.ondragover=e=>{
  const btn=e.target.closest('[data-roster-slot]');
  if(troopSelection&&btn&&!btn.disabled&&btn.dataset.from!==troopSelection.from){
   e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move';
  }
 };
 roster.ondrop=e=>{
  const btn=e.target.closest('[data-roster-slot]');if(!btn||!troopSelection)return;
  e.preventDefault();moveTo(btn,false);
 };
 roster.setAttribute('aria-describedby','rosterHint');
 paintSelection();
}
function costOf(w){return w.cost.map((n,i)=>n?RES_RU[i]+': '+n:'').filter(Boolean).join(' · ')}
function openWorks(){
 const states={ready:[],waiting:[],built:[]};
 for(const [id,w] of Object.entries(townWorks(s))){
  const built=s.town.built[id], reason=built?'':whyNotBuild(s,id), q=built&&w.unit?R.hireQuote(s,w.unit):null;
  const state=built?'built':reason?'waiting':'ready';
  const upgrade=built?dwellingUpgradeQuote(s,id,atHome()):null;
  states[state].push('<button type="button" class="work" data-state="'+state+'" data-work="'+id+'"><b>'+w.name+'</b><span>'+(built?(q?'Можно нанять: '+q.max:'Построено'):costOf(w))+'</span>'+(reason?'<small>'+reason+'</small>':upgrade?'<small>Улучшение → '+upgrade.after.name+'</small>':'')+'</button>');
 }
 const groups=[['ready','Можно построить'],['waiting','Пока недоступно'],['built','Уже построено']];
 const order=['range','well','forge','tavern','armory','arena','cathedral'];
 const next=order.find(key=>!s.town.built[key]&&!whyNotBuild(s,key)), fallback=order.find(key=>!s.town.built[key]);
 const plan=next??fallback,pw=plan&&townWorks(s)[plan];
 const nextHTML=pw?'<aside class="buildPath"><div><strong>Что строить дальше</strong><p>'+pw.name+(pw.unit?' → '+R.unitSpec(pw.unit,true,s.faction).name:'. '+pw.effect)+'</p></div><button class="framebutton" id="buildNext" type="button">Открыть</button></aside>':'<p class="buildPath">Все ступени найма открыты. У некоторых жилищ есть улучшения.</p>';
 openTownDialog(townTitle('Строительство')+nextHTML+'<div class="works-day"><b>День '+s.day+'</b><span>'+(s.town.workedDay===s.day?'На сегодня строительство закончено. Следующая постройка завтра.':'За день можно построить одно здание.')+'</span></div><div class="works-ledger">'+groups.filter(([id])=>states[id].length).map(([id,title])=>'<section><h3>'+title+'</h3><div class="works">'+states[id].join('')+'</div></section>').join('')+'</div>');
 if($('buildNext'))$('buildNext').onclick=()=>showWork(plan);
 for(const n of $('townDialogBody').querySelectorAll('[data-work]'))n.onclick=()=>showWork(n.dataset.work);
}
function showWork(id,result='',origin=''){
 const w=townWorks(s)[id],k=w.unit,built=s.town.built[id],reason=whyNotBuild(s,id),q=built&&k?R.hireQuote(s,k):null,need=shortage(s,w.cost);
 const detail=q?recruitAction(q,'hireKnight',k):built?'<p>'+w.effect+'</p>':'<p>'+(k?'Открывает найм: '+R.unitSpec(k,true,s.faction).name+'. ':'')+'Стоимость: '+costOf(w)+'</p>'+
  (reason?'<p class="town-blocker">'+reason+'</p>':'')+(need&&!reason.startsWith('Не хватает:')?'<p>Дополнительно нужно: '+need+(need.endsWith('.')?'':'.')+'</p>':'')+'<div class="town-actions"><button type="button" id="buildKnight" class="primary" '+(reason?'disabled':'')+'>Построить</button></div>';
 const up=built?dwellingUpgradeQuote(s,id,atHome()):null;
 const nav=origin==='recruit'?'<button type="button" class="framebutton" id="allWorks">К списку войск</button>':townBack();
 const improvement=up?'<section class="buildPath"><div><strong>'+up.before.name+' → '+up.after.name+'</strong><p>Стоимость: '+costOf(up)+'. Новые бойцы будут сильнее. Уже набранный отряд не меняется.</p>'+
 (up.reason?'<p>'+up.reason+'</p>':'')+'</div><button class="framebutton" id="upgradeDwelling" type="button" '+(up.ok?'':'disabled')+'>Улучшить жилище</button></section>':'';
 const steps=!built&&k?dwellingPath(s,id):[];
 const route=steps.length>1?'<section class="dwellingPath"><h3>Путь к отряду: '+R.unitSpec(k,true,s.faction).name+'</h3><ol>'+steps.map(step=>'<li><span aria-hidden="true">'+(step.built?'✓':'○')+'</span> '+(step.id===id||step.built?'<strong>'+step.name+'</strong>':'<button type="button" class="framebutton" data-need-work="'+step.id+'">'+step.name+'</button>')+' <small>'+(step.built?'Готово':step.id===id?'Открывает найм':whyNotBuild(s,step.id)||'Можно построить')+'</small></li>').join('')+'</ol></section>':'';
 const nextTier=built&&k&&!up&&id==='hut'?'<p class="nextTier">У хижины нет улучшения. Следующий отряд открывает <button type="button" class="framebutton" data-need-work="range">'+townWorks(s).range.name+'</button>.</p>':'';
 openTownDialog(townTitle(w.name)+recruitFeedback(result)+detail+route+improvement+nextTier+'<div class="town-actions">'+nav+'</div>');
 for(const bt of $('townDialogBody').querySelectorAll('[data-need-work]'))bt.onclick=()=>showWork(bt.dataset.needWork,'',origin);
 if($('upgradeDwelling'))$('upgradeDwelling').onclick=()=>{
  if(!upgradeDwelling(s,id,atHome()))return;
  s.log='Жилище улучшено. Теперь можно нанять: '+up.after.name+'.';tone(520);render();showWork(id,s.log,origin);
 };
 $('allWorks').onclick=origin==='recruit'?openRecruitMenu:openWorks;
 if($('buildKnight'))$('buildKnight').onclick=()=>{if(R.buildWorks(s,id)){s.log='Готово: '+w.name+'.';recordFirstSteps(s,'build');tone(520);R.evaluateQuest(s);if(s.end)$('townDialog').close();render();if(!s.end)showWork(id,s.log,origin)}};
 if(q)wireRecruit(k,q,'hireKnight',text=>showWork(id,text,origin));
}
function recruitRoster(){
 const options=s.town?Object.entries(townWorks(s)).filter(([,w])=>w.unit):townBuildings.filter(b=>b.key!=='hall').map(b=>[b.key,{unit:b.key,name:b.name}]);
 const ready=options.filter(([,w])=>R.hireQuote(s,w.unit).max>0).length;
 options.sort(([,a],[,b])=>Number(R.hireQuote(s,b.unit).max>0)-Number(R.hireQuote(s,a.unit).max>0));
 return '<section class="town-recruitment" aria-label="Доступные отряды"><div class="town-recruithead"><strong>'+(ready?'Доступно сейчас: '+ready+' из '+options.length:'Сейчас нет доступных отрядов')+'</strong><small>Назначение: '+(atHome()?'войско героя':s.town?'гарнизон':'верни героя в замок')+'</small></div><div class="town-recruit-grid">'+options.map(([id,w])=>{
  const k=w.unit,q=R.hireQuote(s,k),name=R.unitSpec(q.unit??k,!!s.town,s.faction).name, built=q.built;
  let info,badge;
  if(built){badge='В наличии: '+q.stock;info=q.max?'Можно нанять '+q.max+' · '+q.price+' золотых/боец':q.reason}
  else{badge='Нет здания: '+w.name;info=(s.town?whyNotBuild(s,id)||'Можно построить за '+costOf(w):'Сначала построй конюшню.')||''}
  return '<button class="town-recruit-option" type="button" data-recruit="'+id+'" data-ready="'+Boolean(q.max)+'"><span class="town-recruit-portrait" '+unitMark(q.unit??k)+' aria-hidden="true"></span><b>'+name+'</b><small>'+badge+'</small><span>'+info+'</span></button>';
 }).join('')+'</div></section>';
}
function townTreasury(){
 const counts=[['gold','Золото',s.gold],['wood','Дерево',s.wood],...(s.town?[['ore','Руда',s.ore],['crystal','Кристаллы',s.crystal]]:[])];
 return '<aside class="townTreasury" aria-label="Казна">'+counts.map(([id,name,n])=>'<button type="button" class="townResource" data-r="'+id+'" aria-label="'+name+': '+n+'" title="'+resourceUse[id]+'">'+uiGlyph(id)+'<small>'+name+'</small><b>'+n+'</b></button>').join('')+'<p id="townResourceHint" role="status" hidden></p></aside>';
}
let warmedCastle=null;
function prepareMapAfterTownPaint(){
 if(warmedCastle===s)return;
 warmedCastle=s;
 // No picture is painted to the DOM here; the terrain worker starts under the town view.
 prepareAdventureTerrain(s);
}
function showLeaderRecruit(){
 const q=R.heroHireQuote(s,R.LANDMARKS[0]),name=partyName(q.id),unit=R.unitSpec('ward',!!s.town,s.faction).name;
 openTownDialog(townTitle('Нанять героя')+'<p><strong>'+name+'</strong> · '+q.price+' золотых</p><p>Начнёт в этом замке с 6 бойцами: '+unit+'. У героя своё войско, опыт и запас движения.</p>'+
 (q.ok?'<button id="confirmHeroHire" type="button" class="primary">Нанять за '+q.price+' золотых</button>':'<p class="town-blocker">'+q.reason+'</p>'));
 if($('confirmHeroHire'))$('confirmHeroHire').onclick=()=>{
  if(!R.enlistHero(s,R.LANDMARKS[0]))return;
  troopSelection=null;$('townDialog').close();
  s.log=name+' присоединился к походу. Выбирай героя над картой или замком.';tone(520);render();
 };
}
function openRecruitMenu(){
 openTownDialog(townTitle('Найм войск')+recruitRoster());
 for(const bt of $('townDialogBody').querySelectorAll('[data-recruit]'))
  bt.onclick=()=>s.town?showWork(bt.dataset.recruit,'','recruit'):showBuilding(bt.dataset.recruit,'','recruit');
}
function drawCastle(){
 if(atHome())studyGuild(s);
 const realm=kingdom(s.faction), native=realm.id==='knight'&&nativeTownAvailable();
 const hotspots=(native?nativeTownHotspots(s):townBuildings).map(m=>{
  const label=s.town?(realm.id==='knight'?townLabels[m.key]:(townWorks(s)[recruitBuildings[m.key]??m.key]?.name??realm.castle)):townBuildings.find(b=>b.key===m.key)?.name??townLabels[m.key];
  return '<button type="button" class="townHit" data-building="'+m.key+'" aria-label="'+label+'" style="left:'+m.zone[0]+'%;top:'+m.zone[1]+'%;width:'+m.zone[2]+'%;height:'+m.zone[3]+'%"><span>'+label+'</span></button>';
 }).join('');
 $('surface').innerHTML='<div class="castle-scene" data-kingdom="'+realm.id+'"><div class="town-command"><h2>'+realm.castle+'</h2>'+townTreasury()+'<button type="button" id="townExit" aria-label="Выйти на карту" title="Выйти на карту (Esc)">×</button></div><div class="townArt'+(native?' town-art-native':'')+'"><div class="townPanorama"><canvas id="townPhoto" width="640" height="'+(native?256:282)+'" role="img" aria-label="'+(native?'Панорама рыцарского замка Heroes II':'Панорама: '+realm.castle)+'"></canvas>'+hotspots+'</div><p id="townHireReceipt" role="status" hidden></p></div><div class="townbar"><div class="townRoster">'+row('army','Войско героя')+row('garrison','Гарнизон замка')+'</div><div class="rosterFeedback" hidden><p id="rosterHint" role="status" class="rosterHint"></p><button id="quickTransfer" type="button" hidden></button></div></div><div class="townDock"><button class="primary" type="button" id="keepHelp">Строительство</button><button id="townHirePanel" type="button">Найм войск</button>'+(s.town?'<button type="button" id="townMageGuild">Гильдия магии</button>':'')+(s.town&&!s.heroReserve?'<button type="button" id="hireSecondHero">Нанять героя</button>':'')+'<button type="button" id="townGoal">Задача</button></div></div>';
 paintTown();townMountedPortrait($('townMounted'));
 for(const btn of document.querySelectorAll('.townResource[data-r]'))btn.onclick=()=>{
  const note=$('townResourceHint');note.textContent=resourceUse[btn.dataset.r];note.hidden=false;
 };
 $('townExit').onclick=leaveCastle;$('keepHelp').onclick=()=>s.town?openWorks():showBuilding('rider');
 $('townGoal').onclick=()=>$('quest').click();
 if($('hireSecondHero'))$('hireSecondHero').onclick=showLeaderRecruit;
 $('townHirePanel').onclick=openRecruitMenu;
 if($('townMageGuild'))$('townMageGuild').onclick=showMageGuild;
 prepareMapAfterTownPaint();
 for(const bt of $('surface').querySelectorAll('[data-build-shortcut]'))bt.onclick=()=>showWork(bt.dataset.buildShortcut);
 for(const bt of $('surface').querySelectorAll('[data-building]'))bt.onclick=()=>{
  const key=bt.dataset.building;
  if(!s.town){showBuilding(key);return}
  if(key==='hall'){openWorks();return}
  showWork(recruitBuildings[key]??key);
 };
 for(const bt of $('surface').querySelectorAll('[data-recruit]'))bt.onclick=()=>s.town?showWork(bt.dataset.recruit):showBuilding(bt.dataset.recruit);
 bindRoster();
}
function statsPanel(){
 if(!s.town)return '';
 const stats=primaryStats(s);
 const notes={attack:'Повышает урон твоего войска',defense:'Уменьшает входящий урон',power:'Усиливает заклинания',knowledge:'10 маны за единицу'};
 return '<dl class="heroPrimary">'+STAT_KEYS.map(k=>'<div title="'+notes[k]+'"><dt>'+STAT_NAMES[k]+'</dt><dd>'+stats[k]+'</dd></div>').join('')+'</dl><p>Мана: '+(s.mana??manaMax(s))+' / '+manaMax(s)+'</p>';
}
function openRelicPuzzle(){
 const dlg=$('relicPuzzle'),r=R.scenario.relic;if(!r||!s.relicClues?.length)return;
 const clues=new Set(s.relicClues),full=clues.size>=r.fragments,here=R.same(r,s.hero),fresh=s.move>=R.dayBudget(s);
 const x0=Math.max(0,Math.min(R.W-12,r.x-5)),y0=Math.max(0,Math.min(R.H-8,r.y-3)),tones={grass:'#668656',pine:'#3a5942',bridge:'#be965e',water:'#526f8b',rock:'#858075'};
 const box=[];
 for(let y=0;y<8;y++)for(let x=0;x<12;x++){
  const part=1+Math.floor(x/4)+3*Math.floor(y/4);
  const color=clues.has(part)?tones[R.terrain(x+x0,y+y0)]??tones.grass:'#30251f';
  box.push('<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+color+'"/>');
 }
 const mark=full?'<text x="'+(r.x-x0+.5)+'" y="'+(r.y-y0+.73)+'" text-anchor="middle" fill="#fff2a5" font-size=".7" font-weight="bold">×</text>':'';
 $('relicMap').innerHTML='<svg viewBox="0 0 12 8" role="img" aria-label="Карта-загадка: '+clues.size+' из '+r.fragments+' фрагментов">'+box.join('')+'<path d="M4 0v8m4-8v8M0 4h12" fill="none" stroke="#16120f" stroke-width=".05"/>'+mark+'</svg>';
 $('relicCount').textContent=s.relicFound?'Корона Семи Троп найдена.':full?'Карта собрана. На месте метки копай в начале хода.':'Открыто '+clues.size+' из '+r.fragments+' фрагментов. Ищи обелиски на обоих берегах.';
 const markButton=$('relicMark'),dig=$('relicDig');
 markButton.hidden=!full||s.relicFound;
 dig.hidden=!full||s.relicFound||!here;
 dig.disabled=!fresh;
 dig.textContent=fresh?'Копать · потратить весь ход':'Для раскопок нужен полный запас движения';
 markButton.onclick=()=>{dlg.close();s.relicMarked=true;save();if(view!=='map')setView('map');if(boardZoom==='wide')changeZoom(detailZoom());pan(r.x-Math.floor(V.w/2),r.y-Math.floor(V.h/2));refreshCamera();};
 dig.onclick=()=>{if(!R.digHere(s))return;dlg.close();render();showVisit('Найден главный артефакт',s.log,'reward');};
 if(!dlg.open)dlg.showModal();
}
$('puzzleOpen').onclick=openRelicPuzzle;
function drawHero(){
 const magicButton=(s.town||s.shrine)?'<button class="framebutton" id="heroSpellbook" type="button">Книга заклинаний</button>':'';
 const items=s.attack?'<p>Янтарный перстень · +1 к атаке</p>':'<p>Нет артефактов.</p>';
 const growth=R.heroGrowth(s),next=R.xpForLevel(growth.level+1);
 const ranks=['','I','II','III'];
 const progress=s.town?'<p><b>Уровень '+growth.level+'</b> · '+growth.xp+(growth.level<10?' / '+next:'')+' опыта</p><p>Навыки: '+(Object.entries(R.SKILLS).filter(([k])=>growth.skills[k]).map(([k,v])=>v.name+' '+ranks[growth.skills[k]]).join(', ')||'пока нет')+'</p>':'';
 const armyList='<ul class="heroUnits">'+Object.entries(s.army).filter(([,n])=>n>0).map(([k,n])=>
  '<li>'+token(k,n)+'<span>'+R.unitSpec(k,!!s.town,s.faction).name+'</span><b>'+n+'</b></li>').join('')+'</ul>';
 $('surface').innerHTML='<section class="heroClassic"><div class="heroHeading"><h2 dir="auto">'+safeHeroName()+'</h2><button id="backMap" class="framebutton" aria-label="Закрыть окно героя" title="На карту (Esc)" type="button">×</button></div><div class="heroDetails"><figure><img src="./art/hero-afoot.svg" alt="Герой в плаще, пешком" width="192" height="224"></figure><div class="banner"><h3>Герой</h3>'+progress+statsPanel()+'<p>Движение сегодня: '+s.move+' из '+R.dayBudget(s)+'</p><h3>Артефакты</h3>'+items+(s.artifacts??[]).map(id=>'<p><strong>'+RELICS[id].name+'</strong> · '+relicText(id)+'</p>').join('')+magicButton+'</div></div><section class="heroArmy"><h3>Войско героя</h3>'+armyList+'</section></section>';
 $('backMap').onclick=()=>setView('map');
 if($('heroSpellbook'))$('heroSpellbook').onclick=()=>{
  const spells=spellList(s);
  openTownDialog(townTitle('Книга заклинаний')+'<section class="spellbookPage"><p>Мана: '+(s.mana??0)+' / '+manaMax(s)+'</p>'+
   (spells.length?spells.map(p=>'<p><b>'+p.name+'</b> · '+p.effect+'</p>').join(''):'<p>В замке открой Гильдию магии, чтобы получить книгу и выучить первое заклинание.</p>')+'</section>');
 };
}
function showMageGuild(){
 const q=guildQuote(s,atHome());studyGuild(s);
 const book=hasBook(s),needed=Math.max(0,BOOK_PRICE-s.gold);
 const tiers=MAGIC.map(p=>{
  const state=p.level>q.level?'Этаж ещё не построен':!book?'Нужна книга':p.level>mageLimit(s)?'Нужна Мудрость':'Изучено';
  return '<li><span>'+ROMAN[p.level]+'</span><div><strong>'+p.name+'</strong><small>'+p.effect+'</small></div><em>'+state+'</em></li>';
 }).join('');
 const opening=book?'<p><b>Мана '+s.mana+' / '+manaMax(s)+'</b> · Герой может изучить заклинания до '+ROMAN[mageLimit(s)]+' круга.</p>':'<p>Рыцарь и варвар начинают без книги. Она стоит 500 золотых.</p>';
 const build=q.level<5?'<section class="guildActions"><p><b>Следующий этаж: '+ROMAN[q.next]+'</b> · '+costOf(q)+'</p>'+
 (q.reason?'<p class="town-blocker">'+q.reason+'</p>':'')+'<button type="button" id="raiseGuild" class="primary" '+(q.ok?'':'disabled')+'>Построить этаж '+ROMAN[q.next]+'</button></section>':'';
 const purchase=!book&&q.level>=1?'<button type="button" id="buyMagicBook" class="framebutton" '+(needed?'disabled':'')+'>'+(needed?'Для книги не хватает '+needed+' золота':'Купить книгу · 500 золота')+'</button>':'';
 openTownDialog(townTitle('Гильдия магии')+opening+'<ol class="guildTiers">'+tiers+'</ol>'+build+purchase);
 if($('raiseGuild'))$('raiseGuild').onclick=()=>{if(!raiseGuild(s,atHome()))return;tone(510);s.log='Готов этаж '+ROMAN[s.town.guild]+' Гильдии магии.';render();showMageGuild();};
 if($('buyMagicBook'))$('buyMagicBook').onclick=()=>{if(!buyBook(s,atHome()))return;tone(560);render();showMageGuild();};
}
function drawBattle(){
 const a=R.active(b),motion=battleMotion?.bout===b?battleMotion.pose:null,result=R.outcome(b),mine=a.team==='p'&&!motion&&!result;
 const spells=[...(b.spell?['blik']:[]),...(b.guildSpells??[])].map(getSpell).filter(Boolean);
 const spellPicker=spells.length?'<div id="fightSpells" class="fightSpells" hidden>'+spells.map(p=>{
  const ready=mine&&b.units.some(t=>R.canBattleSpell(b,p.id,t));
  return '<button class="framebutton" data-cast="'+p.id+'" type="button" '+(ready?'':'disabled')+'><strong>'+p.name+'</strong><small>'+p.effect+(p.cost?' '+p.cost+' маны.':'')+'</small></button>';
 }).join('')+'</div>':'';
 $('surface').innerHTML='<div class="combat"><canvas id="fight" width="1440" height="684" aria-label="Поле пошагового боя" role="img"></canvas><div class="battleButtons" id="fightGrid"></div></div>'+
 '<div class="tactic battleConsole"><div class="battleControls"><button id="wait" '+(!mine?'disabled':'')+'>'+uiGlyph('shield')+'<span>Пропуск хода</span></button>'+
 (spells.length?'<button id="spell" '+(!mine?'disabled':'')+'>'+uiGlyph('wand')+'<span>'+(spellSelect?'Отменить: '+getSpell(spellSelect).name:'Заклинания'+((b.guildSpells??[]).length?' · мана '+b.mana:''))+'</span></button>':'')+
 '</div><span class="battleRound">РАУНД '+b.round+'</span><span class="badge">'+(result?'Бой окончен':(a.team==='p'?'Твой ход':'Ход противника')+' · '+R.battleSpec(a).name)+'</span></div>'+spellPicker;
 field($('fight'),b,motion);if(result)queueBattleResult(b);else if(!motion)bindBattle();
}
function drawEnd(){
 if(s.scenarioId===FIRST_STEPS_ID&&s.end==='won'){
  $('surface').innerHTML='<section class="scene end guideFinal"><span>Первое знакомство завершено</span><h2>Ты готов к первой партии</h2><p>Теперь ты знаешь, где посмотреть войско, где строить и как передать ход.</p><button id="afterGuide" class="primary">Выбрать обычную карту</button> <button id="againGuide" class="framebutton">Повторить обучение</button></section>';
  $('afterGuide').onclick=()=>$('openMapList').onclick();
  $('againGuide').onclick=()=>{s=R.fresh(0,FIRST_STEPS_ID,true);b=null;view='map';observedEnd=null;plan=null;syncMapDimensions();render();};
  return;
 }
 if(s.end==='lost'){
  $('surface').innerHTML='<section class="quietScenarioLoss"><div><small>Сценарий окончен</small><h2>Поражение</h2><p id="scenarioLossReason"></p><div class="battleResultActions"><button id="scenarioExit" type="button" class="framebutton">Выйти из сценария</button></div></div></section>';
  $('scenarioLossReason').textContent=s.log;
  $('scenarioExit').onclick=leaveLostScenario;return;
 }
 const won=s.end==='won',ch=R.scenario.chapter,march=R.scenario.march,group=campaignFor(R.CAMPAIGNS,currentCollection()),next=march?group.chapters[march]:ch&&R.CHAPTERS[ch];
 $('surface').innerHTML='<div class="scene end"><small>СЦЕНАРИЙ ЗАВЕРШЁН · ДЕНЬ '+s.day+'</small><h2>'+(won?(march===group.chapters.length?'Кампания завершена':'Победа'):'Поражение')+'</h2><p>'+s.log+'</p><p>'+(won?'В строю осталось: '+totals()+'.':'Сохранён последний результат. Можно начать заново.')+'</p>'+(won&&next?'<button id="nextChapter" class="primary">Следующая глава · '+next.title+'</button>':'')+'<button id="again" class="framebutton">Переиграть</button> <button id="showCampaign" class="framebutton">Выбрать сценарий</button></div>';
 $('again').onclick=openSettings;$('showCampaign').onclick=()=>openScenarios(march?'march':ch?'story':'free');if($('nextChapter'))$('nextChapter').onclick=()=>chooseScenario(next.id);
}
function chooseReserve(request='map'){
 if(traveling||b||s.end||!R.switchPartyHero(s))return false;
 closeArmyGlance();
 troopSelection=null;plan=null;cameraReady=false;follow(s.hero);
 view=request==='castle'&&atHome()?'castle':request==='current'&&view==='castle'&&atHome()?'castle':'map';
 s.log='Выбран герой: '+heroName()+'.';tone(390);render();return true;
}
function drawPartyHeroes(){
 const panel=$('partyHeroBar');
 panel.hidden=!s.heroReserve||!!b||!!s.end;
 if(panel.hidden)return;
 const reserve=s.heroReserve, home=R.LANDMARKS[0], amount=army=>Object.values(army).reduce((a,n)=>a+n,0);
 const slot=(label,state,other)=>'<button type="button" data-party-choice="'+(other?'reserve':'active')+'" aria-pressed="'+!other+'" '+(traveling?'disabled':'')+'><strong>'+label+'</strong><small>'+amount(state.army)+' в войске · Движение '+state.move+(R.same(state.hero,home)?' · в замке':'')+'</small></button>';
 const escaped=t=>t.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 panel.innerHTML=slot(escaped(heroName()),s,false)+slot(escaped(partyName(reserve.id)),reserve,true);
 panel.querySelector('[data-party-choice=reserve]').onclick=()=>chooseReserve('current');
 panel.querySelector('[data-party-choice=active]').onclick=openArmyGlance;
}
function setView(next){
 if(traveling||b||s.end||s.pendingTreasure)return;
 if(next==='castle'&&!atHome()){
  if(s.heroReserve&&R.same(s.heroReserve.hero,R.LANDMARKS[0])){chooseReserve('castle');return;}
  rideHome();return;
 }
const previous=view;view=next;recordFirstSteps(s,next);if(next==='map'&&previous!=='hero'){cameraReady=false;follow(s.hero)};plan=null;tone(390);render();
}
function drawSide(){
 $('resources').innerHTML='<div class="resourceLedger">'+resourceTag('gold',s.gold)+resourceTag('wood',s.wood)+
  (s.town?resourceTag('ore',s.ore)+resourceTag('crystal',s.crystal):'')+
  '</div><div class="ledgerDay">'+uiGlyph('day')+'День '+s.day+(s.town?' · Неделя '+Math.ceil(s.day/7):'')+'</div>';
 for(const btn of $('resources').querySelectorAll('[data-resource]'))btn.onclick=()=>showVisit(resourceNames[btn.dataset.resource],resourceUse[btn.dataset.resource]);
 if(view!=='map')return;
 $('sideTop').innerHTML='<section class="scoutPanel" aria-label="Разведка"><div class="hud-section-title"><span>Разведка</span><span class="hud-coordinate" id="scoutSector"></span></div><div class="minimap"><button id="miniPan" aria-label="Переместить обзор по карте разведки" title="Нажми на карту, чтобы переместить обзор"><canvas id="mini" width="280" height="'+Math.max(110,Math.round(280*R.H/R.W))+'" role="img" aria-label="Карта разведки: герой, дороги, реки и открытые ориентиры"></canvas><span class="scoutNorth" aria-hidden="true">С</span></button></div><div class="scoutPosition"><button id="scoutCenter" type="button" class="scoutHere" title="Вернуть обзор к герою"><i aria-hidden="true"></i><span><b>Вы здесь</b><small id="scoutWhere"></small></span></button><p id="scoutAround" hidden><b>Рядом</b><span id="scoutNearby"></span></p></div><div class="scout-actions"><button id="zoomWide" type="button" aria-pressed="false">Вся карта</button></div></section><section class="partyPanel" aria-label="Герой и замок"><div class="hud-section-title">Под твоим знаменем</div><div class="portrait-pair"><button id="sideHero" type="button" aria-label="Герой: войско и навыки" title="Войско, навыки и очки пути"><i class="character-tile"></i><span>Герой</span><small class="heroNick" dir="auto">'+safeHeroName()+'</small></button><button id="sideCastle" type="button" aria-label="Замок: постройки и найм" title="Строительство и найм"><i class="character-tile keep-tile"></i><span>Замок</span><small>'+(atHome()?'Постройки и найм':'Вернуть героя')+'</small></button></div></section>';
 paintMini();syncZoom();
 $('scoutCenter').onclick=()=>{if(boardZoom==='wide')changeZoom(detailZoom());pan(s.hero.x-Math.floor(V.w/2),s.hero.y-Math.floor(V.h/2));refreshCamera()};
 $('zoomWide').onclick=()=>{changeZoom(boardZoom==='wide'?detailZoom():'wide');};
 $('miniPan').onclick=e=>{const r=$('mini').getBoundingClientRect();const x=e.detail?Math.floor((e.clientX-r.left)*R.W/r.width):s.hero.x,y=e.detail?Math.floor((e.clientY-r.top)*R.H/r.height):s.hero.y;pan(x-Math.floor(V.w/2),y-Math.floor(V.h/2));refreshCamera()};
 $('sideHero').onclick=openArmyGlance;$('sideCastle').onclick=()=>setView('castle');
 const muster=R.scenario.challenge?.id==='muster'&&known(R.LANDMARKS[1])?'<div class="storyChecklist"><button data-place="wood">'+(s.owned.wood?'✓ ':'○ ')+'Лесопилка</button><button id="musterBuild">'+(s.town.built.range?'✓ ':'○ ')+'Стрельбище</button><button data-place="home">'+(atHome()?'✓ ':'○ ')+'К воротам</button></div>':'';
 const detail=$('sideDetail');const expanded=!!detail.querySelector('details[open]');
 detail.innerHTML=(plan?'<button class="route-go" id="go">Идти · '+plan.m.name+'</button>':s.destination&&s.move?'<button class="route-go" id="continueRoute">Продолжить путь</button>':'')+muster+(R.scenario.chapter===1?'<div class="storyChecklist" aria-label="Цели разведки">'+[[3,s.owned.tower],[5,s.shrine],[7,s.caches.port]].filter(([i])=>known(R.LANDMARKS[i])).map(([i,done])=>'<button data-place="'+R.LANDMARKS[i].id+'">'+(done?'✓ ':'○ ')+R.LANDMARKS[i].name+'</button>').join('')+'</div>':'')+'<details class="route-nav" '+(expanded?'open':'')+'><summary>Места карты</summary><div class="route-buttons">'+R.LANDMARKS.filter(known).map(m=>'<button data-place="'+m.id+'" title="'+m.hint+'"><span>'+icon(m)+'</span>'+m.name+((s.owned[m.id]||s.caches[m.id]||m.id==='shrine'&&s.shrine)?' <b class="objectiveDone">✓</b>':'')+'</button>').join('')+'</div></details><div class="side-objective"><span class="hud-section-title">Задача</span><strong>'+R.scenario.title+'</strong><span class="objective-text">'+(R.scenario.catalog?catalogBrief(R.scenario)[0]:R.scenario.challenge?.label??'Возьми крепость за рекой')+'</span></div>';
 if(R.scenario.march){
  const objective=R.scenario.challenge, local={
   collect:objective.cache==='chest'?'chest':objective.cache==='port'?'port':null,visit:objective.site,skirmish:'camp',race:'keep'
  }[objective.id];
  const place=local&&R.LANDMARKS.find(m=>m.id===local&&known(m));
  const inTown=['construct','recruit'].includes(objective.id);
  const group=campaignFor(R.CAMPAIGNS,currentCollection());
  const hint='<div class="marchBrief"><p>'+group.title+' · Глава '+R.scenario.march+' / '+group.chapters.length+'<br>'+chapterAct(group,R.scenario.march)+'</p><strong>'+objective.label+'</strong>'+(place?'<button id="marchObjective" class="framebutton">'+(local==='chest'?'Показать сундук':place.name)+'</button>':inTown?'<button id="marchObjective" class="framebutton">Открыть замок</button>':'')+'</div>';
  detail.innerHTML=hint+detail.innerHTML;
  const shortcut=$('marchObjective');
  if(shortcut)shortcut.onclick=()=>{if(inTown)setView('castle');else if(place){const next=R.routeHero(s,place,known);if(!R.same(s.hero,place)&&next){plan={m:place,path:next};s.destination={id:place.id,x:place.x,y:place.y,name:place.name};s.log=routeStatus(R.walkBudget(s.hero,next,s.move).n,next.length);render()}else walk(place)}};
 }
 if($('musterBuild'))$('musterBuild').onclick=()=>{setView('castle');showWork('range')};
 if($('go'))$('go').onclick=()=>walk(plan.m,true);
 if($('continueRoute'))$('continueRoute').onclick=()=>walk(savedTarget(),true);
 $('sideMarch').disabled=traveling||!s.move||!($('go')||$('continueRoute'));
 $('sideMarch').onclick=()=>($('go')||$('continueRoute'))?.onclick?.();
 $('sideQuest').onclick=()=>$('quest').onclick();
 $('sideMaps').onclick=()=>openScenarios(R.scenario.march?'march':R.scenario.chapter?'story':'free');
 $('sideOptions').onclick=openSettings;
 for(const bt of detail.querySelectorAll('[data-place]'))bt.onclick=()=>{if(traveling)return;const m=R.LANDMARKS.find(m=>m.id===bt.dataset.place);if(m&&known(m))pan(m.x-Math.floor(V.w/2),m.y-Math.floor(V.h/2));walk(m)};
}
function drawGuide(){
 const guide=$('hudGuide'),stage=firstStepsStage(s);
 $('layout').dataset.guide=String(stage>=0&&stage<4);
 if(!guide)return;
 guide.hidden=stage<0||stage>=4||view==='battle'||view==='end';
 if(guide.hidden)return;
 const step=FIRST_STEPS[stage],offMap=view==='hero'||view==='castle',buildingStep=stage===2&&view==='castle';
 guide.innerHTML='<div class="guideCopy"><span>Первое знакомство · '+(stage+1)+' из 4</span><strong>'+step.title+'</strong><p>'+step.body+'</p></div>'+
  ((!buildingStep&&(offMap||stage!==3))?'<button type="button" id="guideAction">'+(offMap?'Вернуться на карту':step.action)+'</button>':'');
 if(!$('guideAction'))return;
 $('guideAction').onclick=()=>{
  if(offMap){setView('map');return}
  if(stage===0)setView('hero');
  else if(stage===1){
   const chest=R.LANDMARKS.find(x=>x.id==='chest');
   if(!chest)return;
   if(boardZoom==='wide')changeZoom(detailZoom());
   pan(chest.x-Math.floor(V.w/2),chest.y-Math.floor(V.h/2));
   refreshCamera();$('mapButtons')?.querySelector?.('[data-landmark=chest]')?.focus?.({preventScroll:true});
  }else if(stage===2)walk(R.LANDMARKS[0],true);
  else endAdventureDay();
 };
}
let waitingForTerrain=null;
function awaitAdventureArt(){
 if(view!=='map'||adventureTerrainReady())return false;
 if(waitingForTerrain?.party===s)return true;
 const entry={party:s};waitingForTerrain=entry;
 document.querySelector('#layout').setAttribute('aria-busy','true');
 entry.hint=setTimeout(()=>{
  if(waitingForTerrain===entry&&s===entry.party&&view==='map'&&document.documentElement.dataset.enteringScenario!=='true')$('mapReadyStatus').hidden=false;
 },180);
 prepareAdventureTerrain(s).then(ok=>{
  clearTimeout(entry.hint);
  if(waitingForTerrain!==entry)return;
  waitingForTerrain=null;$('mapReadyStatus').hidden=true;$('layout').removeAttribute('aria-busy');
  if(s!==entry.party||view!=='map')return;
  if(ok||!adventureTerrainReady())render();
 });
 return true;
}
function render(){
 drawnRoute=undefined;nextGuideCache=null;R.syncLivingRoad(s);scout();
 clearTimeout(timer);
 if(b)view='battle';else if(s.end)view='end';
 if(awaitAdventureArt())return;
 boardPrepared=true;
 $('layout').dataset.view=view;
 $('puzzleOpen').hidden=view!=='map'||!R.scenario.relic||!s.relicClues?.length;
 $('fieldGuideOpen').hidden=view==='battle'||view==='end';
 $('viewname').textContent=({map:'КАРТА ВЛАДЕНИЙ',castle:'ЭКРАН ЗАМКА',hero:'ЛИСТ ГЕРОЯ',battle:'ПОЛЕ СРАЖЕНИЯ',end:'ИТОГ ПАРТИИ'})[view];
 $('day').textContent='День '+s.day+' · '+R.LEVELS[s.level];
 drawPartyHeroes();
 $('log').textContent=(b?.log??s.log)
  .replace(/(?<!\p{L})(Лада|Лады|Ладу|Ладе)(?!\p{L})/gu,name=>({Лада:'Герой',Лады:'героя',Ладу:'героя',Ладе:'герою'}[name]));
 for(const id of ['map','castle','hero','endTurn','stageEnd'])$(id).disabled=traveling||!!b||!!s.end;
 $('stageEnd').hidden=!!b||!!s.end;
 $('hintRequest').hidden=!!b||!!s.end||view!=='map';
 $('stageEnd').dataset.queued=String(view==='map'&&!!s.destination?.queued);
 $('stageEnd').title=s.destination?.queued?'Завершить ход и продолжить маршрут (E)':'Завершить ход (E)';
 $('stageEnd').dataset.exhausted=String(view==='map'&&!R.hasAdventureStep(s,known));
 showMovementBudget();
 if(view==='map')drawMap();else if(view==='castle')drawCastle();else if(view==='hero')drawHero();else if(view==='battle')drawBattle();else drawEnd();
 drawGuide();drawSide();syncMapAction();syncArmyGlance();
 delete document.documentElement.dataset.enteringScenario;
 rememberVictory();save();syncGrowthDialogs();
}
let visitTimer;
function showVisit(title,body,kind='note'){
 const visit=$('mapVisit');
 clearTimeout(visitTimer);visit.dataset.kind=kind;$('visitRoute').hidden=true;
 $('visitTitle').textContent=title;$('visitBody').textContent=body;visit.hidden=false;
 if(kind==='reward')visitTimer=setTimeout(dismissVisit,9500);
}
function dismissVisit(){clearTimeout(visitTimer);$('mapVisit').hidden=true;}
let pickupTimer;
function showPickup(resource){
 const ledger=$('resources').querySelector('[data-resource="'+resource+'"]');
 if(ledger)ledger.dataset.gained='true';
 clearTimeout(pickupTimer);pickupTimer=setTimeout(()=>{if(ledger)delete ledger.dataset.gained},3100);
}
$('visitClose').onclick=dismissVisit;
function nextGuide(){
 if(nextGuideCache)return nextGuideCache;
 const [id,description]=objectiveStep(R.scenario,s);
 const label=R.scenario.challenge?.label??'Возьми крепость за рекой';
 const target=id==='rival'?(R.heroCanSeeRival(s)?{...s.rival,id:'rival',name:'Вражеский герой'}:R.LANDMARKS[6]):R.LANDMARKS.find(m=>m.id===id);
 if(!target||R.same(s.hero,target))return nextGuideCache={label,description,id,here:!!target};
 const path=R.routeHero(s,target);
 const waypoint=surveyedWaypoint({hero:s.hero,target,path,known,isBridge:p=>R.terrain(p.x,p.y)==='bridge'});
 const suffix=waypoint?waypoint!==target?' · '+waypoint.name+' ('+compass(s.hero,waypoint)+')':' · '+target.name+' ('+compass(s.hero,target)+')':'';
 return nextGuideCache={label,description:description+suffix,id,p:waypoint};
}
function syncNextGuide(){
 const g=nextGuide(), button=$('guideRoute');
 $('goalText').textContent=g.label;
 $('nextGuideText').textContent='Дальше: '+g.description+'.';
 button.hidden=traveling||!!plan||!!s.destination||(!g.p&&!(g.id==='home'&&g.here));
 button.textContent=g.here?'Открыть замок':'Показать путь';
 button.onclick=()=>{
  $('questDialog').close();
  if(g.here){setView('castle');return;}
  if(!g.p)return;
  const p=g.p.id?g.p:{...g.p,id:'tile-'+g.p.x+'-'+g.p.y};
  walk(p);
 };
}
const objectiveChest=()=>R.scenario.challenge?.id==='collect'&&R.scenario.challenge?.cache==='chest';
function syncMapAction(){
 const active=view==='map'&&!b&&!s.end;
 $('mapAction').hidden=!active;
 if(!active){dismissVisit();return;}
 const go=$('go')||$('continueRoute');
 const m=plan?.m??savedTarget();
 const cue=$('mapThreat');
 const risk=!traveling&&contestedLandmark(m);
 cue.hidden=!risk;
 if(risk){
  const {tier}=battleOutlook(R.battle(s,m.id),R.battleSpec,R.count);
  cue.textContent=outlookLabel(tier);cue.dataset.tier=tier;
 }
 const convoy=R.caravanAt(s);
 const hint=R.scenario.livingRoad?(convoy?'Дорожный обоз · Стоянка '+s.day+' из 4. Найди золотой вымпел.':s.caravanDeal==='ford'?'Старый брод открыт для обеих армий.':s.caravanDeal==='gold'?'Гонорар в казне. Старый брод закрыт.':'Обоз ушёл. Поход продолжается.'):'';
 const route=plan?.path??(m?currentRoute():null),n=route?.length?R.walkBudget(s.hero,route,s.move).n:null;
 $('mapInstruction').textContent=traveling?'Герой в пути…':!s.move?'Сегодня движения больше нет. Заверши ход.':m?n===0?'На следующий шаг не хватает очков. Заверши ход.':'Цель: '+m.name:atHome()&&R.scenario.march===1&&objectiveChest()?'Нажми на сундук, затем ещё раз, чтобы пойти.':hint||'Выбери путь по разведанной земле. Камеру можно двигать и в туман.';
 $('mapGo').hidden=!go||traveling||!s.move;
 $('mapGo').disabled=n===0;
 if($('sideMarch')&&n===0)$('sideMarch').disabled=true;
 $('mapGo').textContent=plan?'Идти':'Продолжить путь';
 $('mapClear').hidden=traveling||!m;
 $('mapFindHero').disabled=traveling;
 $('mapOpenCastle').disabled=traveling;
 $('mapOpenCastle').textContent=atHome()?'Открыть замок':'Вернуть героя в замок';
 $('mapWorld').disabled=traveling;
 $('mapWorld').textContent=boardZoom==='wide'?'Приблизить':'Вся карта';
}
$('mapClear').onclick=clearPlannedRoute;
$('mapOpenCastle').onclick=()=>setView('castle');
const detailZoom=()=>matchMedia('(max-width:600px)').matches?'close':'normal';
$('mapFindHero').onclick=()=>{if(boardZoom==='wide')changeZoom(detailZoom());setView('map')};
$('mapWorld').onclick=()=>{changeZoom(boardZoom==='wide'?detailZoom():'wide');syncMapAction()};
$('mapGo').onclick=()=>($('go')||$('continueRoute'))?.onclick?.();
async function endAdventureDay(){
 if(!booted||traveling||b||s.end)return;
 const dialog=document.querySelector?.('dialog[open]');
 if(dialog){dialog.querySelector('button:not(:disabled)')?.focus();return;}
 dismissVisit();
 await march();
}
$('stageEnd').onclick=endAdventureDay;
document.addEventListener?.('keydown',e=>{
 if(e.key==='Escape'&&!$('armyGlance').hidden&&!document.querySelector('dialog[open]')){e.preventDefault();closeArmyGlance(true);return;}
 if(e.key==='Escape'&&view==='hero'&&!document.querySelector('dialog[open]')&&!e.defaultPrevented){e.preventDefault();setView('map');return;}
 if(e.key==='Escape'&&view==='castle'&&!document.querySelector('dialog[open]')&&!e.defaultPrevented){e.preventDefault();if(troopSelection){troopSelection=null;bindRoster()}else leaveCastle();return}
 if((e.code!=='KeyE'&&e.key?.toLowerCase()!=='e')||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 if(e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
 if(!booted||traveling||b||s.end||document.querySelector?.('dialog[open]'))return;
 e.preventDefault();endAdventureDay();
});
const fieldGuideData=new Map();
function fieldRoster(){
 const campaign=!!(R.scenario.classic||R.scenario.march||R.scenario.catalog);
 if(!fieldGuideData.has(campaign))fieldGuideData.set(campaign,battleGuideRoster(R,KINGDOMS,{campaign}));
 return {campaign,groups:fieldGuideData.get(campaign)};
}
const fieldFactionTitles={knight:'Рыцари',sorceress:'Волшебницы',wizard:'Маги',warlock:'Чернокнижники',barbarian:'Варвары',necromancer:'Некроманты',neutral:'Нейтральные'};
const fieldCard=(u)=>'<article class="fieldGuideCard" data-field-unit="'+u.id+'"><header><div><span class="fieldGuideRole">'+u.role+(u.grade>1?' · улучшение '+u.grade:'')+'</span><h4>'+u.name+'</h4></div>'+
 (u.art?'<img alt="" width="52" height="52" src="./art/kingdom-units/'+u.art+'.svg">':'<span class="fieldGuideEmblem" aria-hidden="true">'+(u.range>1?'➶':u.flight?'◇':'⚔')+'</span>')+
 '</header><ul><li><b>'+u.hpEach+'</b> здоровье</li><li><b>'+u.damageEach+'</b> урон</li><li><b>'+u.speed+'</b> скорость</li></ul>'+
 '<p class="fieldGuideReach">'+u.reach+'</p><p>'+u.tip+'</p></article>';
function openFieldGuide(faction=s.faction??'knight'){
 const dialog=$('fieldGuide');
 if(dialog.open||traveling||b&&!$('frontMenu').open)return;
 const {campaign,groups}=fieldRoster(),flat=groups.flatMap(group=>group.units);
 const tabs=$('fieldGuideTabs'), attacker=$('fieldGuideAttacker'),target=$('fieldGuideTarget'), estimate=$('fieldGuideEstimate');
 const options=groups.map(group=>'<optgroup label="'+fieldFactionTitles[group.id]+'">'+group.units.map(u=>'<option value="'+u.id+'">'+u.name+'</option>').join('')+'</optgroup>').join('');
 attacker.innerHTML=options;target.innerHTML=options;
 target.value='knight:ward';
 $('fieldGuideCount').value='10';$('fieldGuideDistance').value='range';
 $('fieldGuideCompare').open=false;
 function compare(){
  const a=flat.find(u=>u.id===attacker.value),t=flat.find(u=>u.id===target.value);
  const quote=battleGuideRosterStrike(a,t,R,{campaign,attackerCount:Number($('fieldGuideCount').value),targetCount:10,adjacent:$('fieldGuideDistance').value==='near'});
  estimate.textContent=quote?.canHit?quote.damage+' урона за атаку'+(quote.retaliation?' · ответный удар: '+quote.retaliation:'')+'.':quote?.note||'Укажи от 1 до 999 бойцов.';
 }
 function choose(id,focus=false){
  const group=groups.find(g=>g.id===id)??groups[0];
  for(const button of tabs.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.fieldFaction===group.id));
  $('fieldGuideGroup').textContent=group.castle??group.label;
  $('fieldGuideSummary').textContent=group.summary;
  $('fieldGuideCards').innerHTML=group.units.map(fieldCard).join('');
  attacker.value=(group.units.find(u=>u.range>1)??group.units[0]).id;
  compare();
  if(focus)tabs.querySelector('[data-field-faction="'+group.id+'"]')?.focus({preventScroll:true});
 }
 tabs.innerHTML=groups.map(g=>'<button type="button" data-field-faction="'+g.id+'" aria-pressed="false">'+fieldFactionTitles[g.id]+'</button>').join('');
 for(const btn of tabs.querySelectorAll('button'))btn.onclick=()=>choose(btn.dataset.fieldFaction,true);
 for(const id of ['fieldGuideAttacker','fieldGuideTarget','fieldGuideCount','fieldGuideDistance'])$(id).oninput=compare;
 choose(faction);dialog.showModal();dialog.scrollTop=0;
}
$('fieldGuideOpen').onclick=() =>openFieldGuide();
$('fightFieldGuide').onclick=()=>openFieldGuide(pendingBattle()?.id==='rival'?nemesisProfile(s.faction??'knight').faction:'neutral');
let selectedTroopCastle='knight';
function refreshTroopBook(id){
 selectedTroopCastle=id;$('troopBookContent').innerHTML=troopReferenceMarkup(id,classicMonsterImage);
 $('troopBookArt').hidden=Boolean(classicMonsterImage(0));
 for(const el of $('troopBookContent').querySelectorAll('[data-troop-book]'))el.onclick=()=>{
  refreshTroopBook(el.dataset.troopBook);
  document.querySelector('[data-troop-book="'+el.dataset.troopBook+'"]')?.focus?.();
 };
}
function openTroopBook(){
 const dlg=$('troopBook');if(dlg.open||traveling)return;
 refreshTroopBook(selectedTroopCastle);dlg.showModal();
}
$('troopReferenceOpen').onclick=openTroopBook;
function openSettings(){if(traveling)return;const ch=R.scenario.chapter||R.scenario.march;$('scenarioChoice').innerHTML=(ch?[[s.scenarioId,R.scenario]]:Object.entries(R.MAPS).filter(([,m])=>!m.chapter&&!m.march)).map(([id,v])=>'<option value="'+id+'">'+v.title+'</option>').join('');$('scenarioChoice').disabled=!!ch;$('difficulty').disabled=!!ch;$('scenarioChoice').value=s.scenarioId;$('difficulty').value=s.campaignLevel??s.level;$('sound').checked=sound;$('menuMusicEnabled').checked=menuMusic;confirmReset=false;$('reset').textContent='Начать новую партию';if(!$('settings').open)$('settings').showModal()}
$('scenarioChoice').innerHTML=Object.entries(R.MAPS).filter(([id,m])=>!m.chapter&&!m.march||id===s.scenarioId).map(([id,v])=>'<option value="'+id+'">'+v.title+'</option>').join('');
$('difficulty').innerHTML=R.LEVELS.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('');
$('hintRequest').ontoggle=()=>{if($('hintRequest').open&&view==='map')syncNextGuide()};
$('scenarios').onclick=()=>openScenarios(R.scenario.march?'march':R.scenario.chapter?'story':scenarioMode);$('quest').onclick=()=>{$('hintRequest').open=false;$('questTitle').textContent=R.scenario.title;const scale=scenarioScale(R.scenario);$('questScale').textContent=scale.label+' карта · '+scale.width+' × '+scale.height;$('questText').textContent=R.scenario.description+(R.scenario.challenge?'':' Сундук, лесопилка и монолит помогут подготовиться.');$('questDialog').showModal()};$('options').onclick=openSettings;$('map').onclick=()=>setView('map');$('hero').onclick=openArmyGlance;$('castle').onclick=()=>setView('castle');$('endTurn').onclick=endAdventureDay;
$('sound').onchange=()=>{sound=$('sound').checked;tone(580);save()};
$('reset').onclick=()=>{if(!confirmReset&&(s.day>1||!!b||!!s.end||s.move!==R.dayBudget(s))){confirmReset=true;$('reset').textContent='Подтвердить сброс партии';return} s=R.fresh(Number($('difficulty').value),$('scenarioChoice').value,catalogDefaultSize($('scenarioChoice').value));observedEnd=s.end??null;syncMapDimensions();b=null;plan=null;spellSelect=null;view=initialAdventureView(null);$('settings').close();tone(520);render()};
function openFront(){
 if(traveling)return;
 partyOnScreen=false;rememberParty(window.history,null);
 $('backToBoard').hidden=!!s.end||!explicitPilot&&!openedBoard&&!bootSave;
 clearTimeout(timer);
 if(!$('frontMenu').open)$('frontMenu').showModal();
 syncMenuMusic();
}
let openedBoard=explicitPilot||s.scenarioId!==R.DEFAULT_SCENARIO||s.day>1||s.move!==R.dayBudget(s)||!!s.end||!!b;
function syncMenuMusic(){
 const chooser=$('mapCatalog').open||$('kingdomDialog').open||($('scenarioDialog').open&&scenarioFromFront);
 menuTheme(!menuMusic?false:chooser?'scenarios':$('frontMenu').open||$('friendModes').open?'title':false);
}
$('menuMusicEnabled').onchange=e=>{
 menuMusic=e.target.checked;setMenuMusicPreference(menuMusic);
 syncMenuMusic();
};
for(const id of ['mapCatalog','scenarioDialog','kingdomDialog','friendModes'])$(id).addEventListener('close',syncMenuMusic);
$('frontMusicSettings').onclick=async()=>{
 const d=$('menuMusicSettings');d.showModal();await restoreMenuTrack();
 $('menuTrackStatus').textContent=localMenuTrack()?'Свой файл: '+localMenuTrack():'Сейчас: «Свечи над трактом», оригинальная тема игры.';
 $('builtinMenuTrack').disabled=!localMenuTrack();
};
$('menuTrackFile').onchange=async e=>{
 const f=e.target.files?.[0];if(!f)return;
 $('menuTrackStatus').textContent='Проверяю аудиофайл…';
 try{
  const result=await setLocalMenuTrack(f);$('builtinMenuTrack').disabled=false;
  $('menuTrackStatus').textContent='Свой файл: '+localMenuTrack()+(result.stored?'':' · только до конца этого сеанса');
  syncMenuMusic();
 }catch(err){$('menuTrackStatus').textContent=err.message;}
 e.target.value='';
};
$('builtinMenuTrack').onclick=async()=>{
 await setLocalMenuTrack(null);
 $('builtinMenuTrack').disabled=true;$('menuTrackStatus').textContent='Сейчас: «Свечи над трактом», оригинальная тема игры.';
 syncMenuMusic();
};
$('frontMenu').addEventListener('close',()=>{
 syncMenuMusic();
 if((b||!boardPrepared)&&!$('mapCatalog').open&&!$('scenarioDialog').open&&!$('troopBook').open)render();
});
$('startMarch').onclick=()=>fromMenu('campaigns');
const sizeOptions=NEW_MAP_SIZES.map(id=>[id,CATALOG_SIZES[id]]).map(([id,x])=>'<option value="'+id+'">'+x.label+' · '+x.side+' × '+x.side+'</option>').join('');
let kingdomLevel=2,selectedKingdomSize='epic';
function openKingdoms(){
 const dlg=$('kingdomDialog'), level=$('kingdomLevel'), size=$('kingdomSize'), explanation=$('kingdomLevelHelp');
 level.innerHTML=R.LEVELS.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('');
 level.value=String(kingdomLevel);size.innerHTML=sizeOptions;size.value=selectedKingdomSize;
 const explain=()=>{explanation.textContent='До дня '+R.scoutingUntilDay(Number(level.value),size.value)+' соперник остаётся на своём берегу. Если сам перейдёшь реку, можешь встретить его раньше.';};
 function fillKingdoms(){
  $('kingdomChoices').innerHTML=Object.values(KINGDOMS).map(realm=>{
   const saved=loadSlot(kingdomScenario(realm.id))?.s,matching=saved&&!saved.end&&saved.catalogClassic===size.value;
   return '<button type="button" class="kingdomChoice" data-choose-kingdom="'+realm.id+'" style="--realm-color:'+realm.color+'"><img src="'+realmArt(realm.id)+'" alt="" width="640" height="282"><span><b>'+realm.label+'</b><small>'+realm.summary+'</small><em>'+(matching?'Продолжить · день '+saved.day+' · '+R.LEVELS[saved.level]:'Начать партию')+'</em></span></button>';
  }).join('');
  for(const choice of $('kingdomChoices').querySelectorAll('[data-choose-kingdom]'))choice.onclick=()=>{
   const id=kingdomScenario(choice.dataset.chooseKingdom),old=loadSlot(id)?.s;
   openedBoard=true;dlg.close();chooseScenario(id,kingdomLevel,{size:size.value,restart:!!old&&(!!old.end||old.catalogClassic!==size.value)});
  };
 }
 level.onchange=()=>{kingdomLevel=Number(level.value);explain();};
 size.onchange=()=>{selectedKingdomSize=size.value;explain();fillKingdoms();};
 explain();fillKingdoms();
 if(!dlg.open)dlg.showModal();
 if($('frontMenu').open)$('frontMenu').close();
}
$('catalogKingdoms').onclick=()=>{pauseAtlasPaint();openKingdoms();$('mapCatalog').close();};
$('kingdomBack').onclick=()=>{$('kingdomDialog').close();openFront();};
$('kingdomDialog').addEventListener('cancel',e=>{e.preventDefault();$('kingdomBack').click()});
$('frontFriends').onclick=()=>$('friendModes').showModal();
$('backToBoard').onclick=()=>{
 if(s.end)return;
 partyOnScreen=true;save();$('frontMenu').close();openedBoard=true;
 if(!boardPrepared)render();else syncGrowthDialogs();
};
$('mainMenu').onclick=()=>{openFront()};
$('exitGame').onclick=()=>{if(traveling)return;save();openedBoard=true;openFront()};
let catalogSelected='c-1',catalogOpening=0,catalogPreviewTimer,catalogPreviewTicket=0;
const catalogPreviews=new Map();
let atlasWorker=null,atlasPainting=null,atlasNext=null,atlasWorkerDisabled=false;
const readAtlasPreview=(canvas,bitmap,source)=>{
 const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(bitmap,0,0);
 canvas.dataset.ready='true';canvas.dataset.renderer=source;
};
function rememberAtlasPreview(key,canvas){
 catalogPreviews.delete(key);catalogPreviews.set(key,canvas);
 if(catalogPreviews.size>8)catalogPreviews.delete(catalogPreviews.keys().next().value);
}
function fallbackAtlasRender(job){
 Promise.resolve(initialMapArt).then(()=>{
  if(job.ticket!==catalogPreviewTicket)return;
  catalogPreviewTimer=setTimeout(()=>{
   if(job.ticket===catalogPreviewTicket)catalogFrame(job.canvas,job.id,job.classic);
  },110);
 });
}
function kickAtlasWorker(){
 if(atlasPainting||!atlasNext)return;
 const job=atlasNext;atlasNext=null;
 if(job.ticket!==catalogPreviewTicket)return;
 atlasPainting=job;
 atlasWorker.postMessage({id:job.id,classic:job.classic,ticket:job.ticket});
}
function requestAtlasPreview(canvas,id,classic,ticket){
 const canCache=$('layout').dataset.classicArt!=='true',key=id+':'+classic;
 if(canCache&&catalogPreviews.has(key)){readAtlasPreview(canvas,catalogPreviews.get(key),'cache');return}
 const job={canvas,id,classic,ticket,key};
 if(!canCache||atlasWorkerDisabled||typeof Worker!=='function'||typeof OffscreenCanvas!=='function'){fallbackAtlasRender(job);return}
 try{
  if(!atlasWorker){
   atlasWorker=new Worker(new URL('./atlas-worker.mjs?v=113',import.meta.url),{type:'module'});
   atlasWorker.onmessage=({data})=>{
    const finished=atlasPainting;atlasPainting=null;
    if(data.bitmap&&finished?.ticket===catalogPreviewTicket&&finished.ticket===data.ticket&&finished.canvas.isConnected){
     readAtlasPreview(finished.canvas,data.bitmap,'worker');rememberAtlasPreview(finished.key,finished.canvas);
    }else if(data.error&&finished?.ticket===catalogPreviewTicket)fallbackAtlasRender(finished);
    data.bitmap?.close();kickAtlasWorker();
   };
   atlasWorker.onerror=()=>{
    atlasWorker?.terminate();atlasWorker=null;atlasWorkerDisabled=true;
    const last=atlasNext??atlasPainting;atlasNext=null;atlasPainting=null;
    if(last)fallbackAtlasRender(last);
   };
  }
  atlasNext=job;kickAtlasWorker();
 }catch{atlasPainting=null;atlasNext=null;atlasWorkerDisabled=true;fallbackAtlasRender(job)}
}

const nextPaint=fn=>typeof requestAnimationFrame==='function'?requestAnimationFrame(()=>setTimeout(fn,0)):setTimeout(fn,0);
const unfinishedCatalogSave=id=>{const slot=id&&loadSlot(id);return slot?.s&&!slot.s.end?slot:null};
function pickCatalogPreview(btn){
 if(catalogSelected!==btn.dataset.map||$('catalogPreview')?.dataset.ready!=='true'){
  const list=$('catalogList'),previous=list.querySelector('[aria-pressed=true]');
  if(previous){previous.setAttribute('aria-pressed','false');const row=previous.closest('[data-choice]');if(row)row.dataset.selected='false'}
  catalogSelected=btn.dataset.map;
  btn.setAttribute('aria-pressed','true');const row=btn.closest('[data-choice]');if(row)row.dataset.selected='true';
  catalogDetails();
 }
 if(matchMedia('(max-width:700px)').matches){
  $('catalogDetail').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
}

$('catalogList').onclick=e=>{
 const btn=e.target.closest?.('.catalog-row[data-map]');
 if(btn)pickCatalogPreview(btn);
};
const normalizeSearch=value=>value.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
function populateCatalog(){
 const query=normalizeSearch($('catalogQuery').value||''), region=$('catalogRegion').value;
 const onlyId=/^#?\s*\d+$/.test(query)?String(Number(query.replace('#','').trim())):null;
 $('catalogClear').hidden=!query&&region==='';
 const matches=catalogMaps.filter(([id,m])=>{
  const num=id.slice(2);
  return (region===''||region===String(m.challenge.regionIndex))&&(!query||(onlyId?num===onlyId:normalizeSearch(m.title+' '+m.challenge.label).includes(query)));
 });
 if(!matches.some(([id])=>id===catalogSelected))catalogSelected=matches[0]?.[0]??null;
 const groups=new Map();
 for(const pair of matches){
  const idx=pair[1].challenge.regionIndex;
  if(!groups.has(idx))groups.set(idx,[]);
  groups.get(idx).push(pair);
 }
 $('catalogList').innerHTML='<p class="catalog-count">'+matches.length+' из '+catalogMaps.length+' карт</p>'+
 [...groups].map(([idx,entries])=>'<div class="atlas-region"><h3>'+R.REGIONS[idx][0]+'</h3>'+
 entries.map(([id,m])=>{
  const saved=unfinishedCatalogSave(id);
  return '<div class="catalog-choice" data-choice="'+id+'" data-selected="'+(id===catalogSelected)+'"><button type="button" title="'+m.title+'" data-map="'+id+'" class="catalog-row" aria-pressed="'+(id===catalogSelected)+'" aria-controls="catalogDetail"><b>'+id.slice(2).padStart(3,'0')+'</b><span>'+m.challenge.label+'</span>'+(saved?'<small title="Есть незавершённая партия" aria-label="Есть незавершённая партия">✓</small>':'')+'</button></div>';
 }).join('')+'</div>').join('');
 $('mapCatalog').removeAttribute?.('aria-busy');
 catalogDetails();
}
const terrainLabel={coast:'Побережье',snow:'Снежная долина',amber:'Холмы и леса'};
const goalHints={
 siege:['Захвати крепость противника.','У тебя есть время развить замок и набрать войско. Гарнизон противника крепнет каждую неделю.'],
 race:['Захвати крепость до конца дня {limit}.','Сравни маршруты до переправ: здесь дорога важнее лишнего набора войск.'],
 patrol:['Посети башню, монолит и старый причал.','Штурм не нужен. Ищи путь между постами противника.'],
 relief:['Разбей отряд на заставе и вернись в свой замок.','Оставь очки движения на обратный путь.'],
 tribute:['Привези в свой замок {amount} золотых.','Тайники дадут старт, но доход замка здесь ниже обычного.'],
 frontier:['Владей лесопилкой и пограничной заставой одновременно.','Противник может отобрать уже занятый объект. Одного визита недостаточно.'],
 hold:['Удержи замок до дня {limit}.','Сначала разведай окрестности и укрепи гарнизон. Позже соперник выйдет к твоему берегу.'],
 riders:['Приведи к дозорной башне: {riders} всадника.','В замке сначала понадобится конюшня. Штурмовать другой замок не нужно.'],
 hunt:['Найди и разбей вражеского героя.','Захватывать крепость для победы не нужно. Башня расширяет обзор.'],
 spell:['Выучи «Блик» и примени его в победном бою за крепость.','Сначала найди монолит. Не начинай осаду без заклинания.']
};
function catalogBrief(m){
 const c=m.challenge??{}, text=goalHints[c.id]??[c.rule??'Возьми крепость за рекой.',''];
 const fill=v=>v.replace(/\{(limit|amount|riders)\}/g,(_,name)=>c[name]??'');
 return text.map(fill);
}
function catalogFrame(canvas,id,classic){
 if(!canvas?.isConnected||catalogSelected!==id||!$('mapCatalog').open)return;
 const key=id+':'+classic,canCache=$('layout').dataset.classicArt!=='true';
 const hit=canCache?catalogPreviews.get(key):null;
 if(hit){canvas.getContext('2d').drawImage(hit,0,0);canvas.dataset.ready='true';return}
 canvas.dataset.ready='false';
 try{
  // Rasterize the chosen scenario with the actual adventure renderer,
  // without opening it or mutating the active party or save slots.
  const sample=R.fresh(2,id,classic),tile=32*adventureDensity();
  const buffer=document.createElement('canvas');
  buffer.width=R.W*tile;buffer.height=R.H*tile;
  updateScouting(sample,R.W,R.H,R.LANDMARKS);
  const w=Math.min(R.W,13),h=Math.min(R.H,8);
  const view=limitCamera(sample.hero.x-4,sample.hero.y-4,w,h,R.W,R.H);
  mapArt(buffer,sample,null,{tick:9,previewFallback:true});
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.drawImage(buffer,view.x*tile,view.y*tile,w*tile,h*tile,0,0,canvas.width,canvas.height);
  canvas.dataset.ready='true';
  if(canCache){
   rememberAtlasPreview(key,canvas);
  }
 }finally{
  R.selectScenario(s.scenarioId,s.catalogClassic);R.syncLivingRoad(s);
 }
}
function catalogDetails(){
 const ticket=++catalogPreviewTicket;clearTimeout(catalogPreviewTimer);
 const id=catalogSelected,size=$('catalogSize').value,old=unfinishedCatalogSave(id),existing=old?.s.catalogClassic===size?old:null,m=R.catalogMap(id,size);
 if(m){
  const [goal,hint]=catalogBrief(m), scale=scenarioScale(m,size), location=R.REGIONS[m.challenge?.regionIndex]?.[0]??m.land;
  $('catalogHeading').innerHTML='<p class="catalog-kicker"><span>Карта '+id.slice(2).padStart(3,'0')+'</span><span>'+(m.width??24)+' × '+(m.height??16)+'</span><span>'+terrainLabel[m.look]+'</span></p><h3>'+m.title+'</h3>';
  $('catalogBrief').innerHTML='<div class="catalog-scale"><strong>'+scale.label+' карта · '+scale.width+' × '+scale.height+'</strong><span>'+scale.pace+'</span></div>'+
   '<section class="catalog-brief"><h4>Условие победы</h4><p>'+goal+'</p>'+(hint?'<p class="catalog-hint">'+hint+'</p>':'')+'</section>'+
   (existing?'<p class="catalog-save">Сохранение · день '+existing.s.day+' · '+R.LEVELS[existing.s.level]+'</p>':'');
  $('catalogArtwork').innerHTML='<figure class="catalog-frame"><span class="atlas-render-note" aria-hidden="true">Рисую карту…</span><canvas id="catalogPreview" width="768" height="480" aria-label="Стартовый район карты «'+m.title+'»" role="img"></canvas><figcaption>Стартовый район · '+location+'</figcaption></figure>';
  const image=$('catalogPreview');
  requestAtlasPreview(image,id,size,ticket);
 }else{
  $('catalogHeading').innerHTML='<p>Ничего не найдено. Попробуй другой номер или выбери «Все области».</p>';
  $('catalogBrief').textContent='';
  $('catalogArtwork').innerHTML='';
 }
 $('catalogConfig').hidden=!m;
 $('catalogLaunch').hidden=!m;
 $('catalogDifficulty').disabled=!m||!!existing;
 $('catalogBegin').textContent=existing?'Продолжить':'Войти в сценарий';
 $('catalogBegin').disabled=!m;
  const savedMap=old?(old.s.catalogClassic?R.catalogMap(id,old.s.catalogClassic):R.MAPS[id]):null;
 $('catalogFresh').hidden=!m||!old||!!existing;
 $('catalogFresh').textContent=savedMap?'Продолжить сохранение · '+(savedMap.width??24)+' × '+(savedMap.height??16):'Продолжить сохранение';
 syncLevelNote();
}
$('catalogRegion').innerHTML='<option value="">Все области</option>'+R.REGIONS.map(([label],i)=>'<option value="'+i+'">'+label+'</option>').join('');
$('catalogRegion').value='';
$('catalogDifficulty').innerHTML=R.LEVELS.map((label,i)=>'<option value="'+i+'">'+label+'</option>').join('');
$('catalogDifficulty').value='2';
$('catalogSize').innerHTML=sizeOptions;$('catalogSize').value='huge';$('catalogSize').onchange=catalogDetails;
const levelNotes=['Не торопится на карте, в бою бьёт ближайших.','Двигается быстрее и выбирает удар с большим уроном.','Предпочитает добивать отряды и держит обычный темп.','Быстрее идёт к цели и старается убрать стрелков.','Быстрее всех на карте и в бою просчитывает ближайший ответ.'];
function syncLevelNote(){
 const slot=unfinishedCatalogSave(catalogSelected)?.s,size=$('catalogSize').value,saved=slot?.catalogClassic===size?slot:null;
 const level=saved?.level??Number($('catalogDifficulty').value);
 const opening=!saved?' До дня '+R.scoutingUntilDay(level,size)+' соперник остаётся на своём берегу.':'';
 $('catalogLevelNote').textContent=(saved?'В сохранении: ':'')+(saved&&!saved.rival?.development?levelNotes[level]:RIVAL_LEVEL_NOTES[level])+opening;
}
$('catalogDifficulty').onchange=syncLevelNote;
$('catalogBegin').onclick=()=>{if(catalogSelected)playFromCatalog(catalogSelected)};
$('catalogFresh').onclick=()=>{if(catalogSelected)playFromCatalog(catalogSelected,true)};

$('catalogClear').onclick=()=>{
 $('catalogQuery').value='';$('catalogRegion').value='';populateCatalog();
 $('catalogList').scrollTop=0;$('catalogQuery').focus({preventScroll:true});
};
$('catalogQuery').oninput=populateCatalog;
$('catalogRegion').onchange=populateCatalog;
function pauseAtlasPaint(){catalogPreviewTicket++;catalogOpening++;clearTimeout(catalogPreviewTimer);atlasNext=null;if(atlasPainting){atlasWorker?.terminate();atlasWorker=null;atlasPainting=null;}}
function catalogBack(){pauseAtlasPaint();$('mapCatalog').close();openFront()}
$('catalogBack').onclick=catalogBack;
$('mapCatalog').addEventListener('cancel',e=>{e.preventDefault();catalogBack()});
function playFromCatalog(id,resumeOther=false){
 if(!R.MAPS[id])return;
 const size=$('catalogSize').value,old=loadSlot(id)?.s;
 const restart=!resumeOther&&!!old&&(old.catalogClassic!==size||!!old.end);
 pauseAtlasPaint();catalogSelected=id;openedBoard=true;document.documentElement.dataset.enteringScenario='true';$('mapCatalog').close();chooseScenario(id,Number($('catalogDifficulty').value),{restart,size});
}
$('openMapList').onclick=()=>{
 const dlg=$('mapCatalog');if(dlg.open)return;
 clearTimeout(timer);const opening=++catalogOpening;
 const list=$('catalogList');
 dlg.setAttribute('aria-busy','true');
 list.innerHTML='<p class="atlas-opening" role="status">Открываю атлас…</p>';
 $('catalogHeading').innerHTML='<p class="atlas-opening">Выбери карту, чтобы узнать цель</p>';
 $('catalogBrief').textContent='';$('catalogLaunch').hidden=true;
 $('catalogArtwork').innerHTML='';$('catalogBegin').disabled=true;$('catalogFresh').hidden=true;
 dlg.showModal();if($('frontMenu').open)$('frontMenu').close();syncMenuMusic();
 nextPaint(()=>{
  if(opening!==catalogOpening||!dlg.open)return;
  // A user can already close the book or use its search before the artwork completes.
  populateCatalog();
  const selected=list.querySelector('[aria-pressed=true]');
  if(selected)list.scrollTop=Math.max(0,selected.getBoundingClientRect().top-list.getBoundingClientRect().top+list.scrollTop-list.clientHeight/2);
 });
};

window.addEventListener('amber-art',()=>{
 if(!booted||!boardPrepared)return;
 if(view==='map'&&!$('frontMenu').open&&!$('mapCatalog').open&&!$('scenarioDialog').open){
  if(!adventureTerrainReady())render();else if(!waitingForTerrain)paint();
 }
 else if(view==='battle'&&$('fight'))field($('fight'),b);

 else if(view==='castle'&&$('townPhoto'))paintTown();
});

function coverReady(){
 if(typeof Image==='undefined')return Promise.resolve();
 return Promise.all(['amber-alley.webp','menu-sign.svg'].map(file=>new Promise(resolve=>{
  const im=new Image();im.fetchPriority='high';im.onload=resolve;im.onerror=resolve;
  im.src=new URL('./art/'+file,import.meta.url);
  if(im.complete&&im.naturalWidth)resolve();
 })));
}
function withStartupLimit(promise,max=700){
 let alarm;
 return Promise.race([promise,new Promise(resolve=>{alarm=setTimeout(resolve,max)})]).finally(()=>clearTimeout(alarm));
}
async function startGame(){
 const lobby=launchMode.get('lobby'),troops=launchMode.get('show')==='troops';
 const qaGroup=R.CAMPAIGNS.find(c=>c.id===launchMode.get('testCampaign'));
 const qaNumber=Number(launchMode.get('testChapter'));
 const living=!explicitPilot&&launchMode.get('test')==='living-road';
 const guided=!explicitPilot&&launchMode.get('tutorial')==='1', grand=!explicitPilot&&launchMode.get('adventure')==='1';
 const grandId=kingdomScenario(launchMode.get('kingdom'));
 const qaChapter=!explicitPilot&&qaGroup&&Number.isSafeInteger(qaNumber)&&qaGroup.chapters[qaNumber-1];
 if(tabSave){
  openedBoard=true;partyOnScreen=true;
  if(b)await withStartupLimit(initialBattleArt);
  render();
 }else if(explicitPilot||qaChapter||living||guided||grand){
  // Direct links show the playable board, not the title scene. Detail paints in the background.
  const saved=grand?loadSlot(grandId):living?loadSlot('living-road'):qaChapter&&loadSlot(qaChapter.id);
  const fighting=living||qaChapter||grand?saved?.b:b;
  if(fighting)await withStartupLimit(initialBattleArt);
  if(grand){openedBoard=true;const level=Math.min(4,Math.max(0,Number.parseInt(launchMode.get('difficulty'),10)||0));chooseScenario(grandId,launchMode.has('difficulty')?level:2,{restart:launchMode.get('restart')==='1',size:NEW_MAP_SIZES.includes(launchMode.get('size'))?launchMode.get('size'):catalogDefaultSize(grandId)})}
  else if(guided){openedBoard=true;chooseScenario(FIRST_STEPS_ID,0)}
  else if(living){openedBoard=true;chooseScenario('living-road',2)}
  else if(qaChapter){openedBoard=true;chooseScenario(qaChapter.id,2)}
  else{partyOnScreen=true;save();render()}
 }else if(launchMode.get('kingdoms')==='1'){openKingdoms();syncMenuMusic();}
 else if(troops)openTroopBook();
 else if(launchMode.get('show')==='army'){openFront();openFieldGuide('neutral');}
 else if(lobby==='maps'){
  const card=Number(launchMode.get('map'));
  if(Number.isSafeInteger(card)&&card>=1&&card<=catalogMaps.length)catalogSelected='c-'+card;
  if(NEW_MAP_SIZES.includes(launchMode.get('size')))$('catalogSize').value=launchMode.get('size');
  $('openMapList').onclick();
 }else if(qaGroup||lobby==='campaigns')fromMenu(qaGroup?'march':'campaigns',qaGroup?.id);
 else {
  // Opening art and buttons appear together. Do not rasterize a hidden board.
  if(menuMusic)menuTheme('title');
  await withStartupLimit(coverReady());openFront();
 }
 booted=true;document.documentElement?.classList?.remove('gameBoot');
}
// Slow, low-contrast ambient details; no background frames under menus or in reduced motion.
if(typeof window.setInterval==='function')window.setInterval(()=>{
 if(!booted||!boardPrepared||document.hidden||traveling||mapDragging||view!=='map'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(['frontMenu','kingdomDialog','mapCatalog','scenarioDialog','settings','questDialog','townDialog','chestDialog','caravanDialog','treasureChoice','skillChoice'].some(id=>$(id)?.open))return;
 visual.tick=(visual.tick+1)%45;paint(true);
},175);

const classicStatus=$('classicStatus'),classicOff=$('classicOff'),classicFile=$('classicFile');
let classicChange=0;
const nativeMapButtons={map:0,sideMarch:2,castle:4,hero:6,endTurn:8,sideQuest:10,sideMaps:12,sideOptions:14};
function nativeFrame(pack){
 const root=$('layout'),frame=pack?classicUiImage('ADVBORD',0):null,strip=pack?classicUiImage('TEXTBAR',8):null;
 root.dataset.classicFrame=frame?'true':'false';
 if(frame)root.style.setProperty('--classic-frame','url("'+frame+'")');else root.style.removeProperty('--classic-frame');
 if(strip)root.style.setProperty('--classic-textbar','url("'+strip+'")');else root.style.removeProperty('--classic-textbar');
 for(const [id,j] of Object.entries(nativeMapButtons)){
  const btn=$(id), bitmap=pack?classicUiImage('ADVBTNS',j):null, pushed=bitmap?classicUiImage('ADVBTNS',j+1):null;
  btn.dataset.nativeArt=bitmap?'true':'false';
  if(bitmap){btn.style.setProperty('--native-released','url("'+bitmap+'")');btn.style.setProperty('--native-pressed','url("'+(pushed||bitmap)+'")');}
  else{btn.style.removeProperty('--native-released');btn.style.removeProperty('--native-pressed');}
 }
}

function showClassic(pack,notice){
 $('layout').dataset.classicArt=pack?'true':'false';setClassicLand(pack);nativeFrame(pack);classicOff.hidden=!pack;
 if(view==='castle'&&$('townPhoto')){warmedCastle=null;drawCastle();}
 const root=document.documentElement;let portraits=false;
 for(const k of ['ward','bow','pike','sword','rider','paladin']){
  const image=pack?classicTroopPortrait(k):null,variable='--h2-'+k;
  if(image){root.style.setProperty(variable,'url("'+image+'")');portraits=true}
  else root.style.removeProperty(variable);
 }
 root.dataset.nativeTroops=portraits?'true':'false';
 if($('troopBook').open)refreshTroopBook(selectedTroopCastle);
 classicStatus.textContent=notice??(pack?(nativeTownAvailable()?'Классическая графика включена для карты, боя и замка.':'Классическая графика включена для карты и боя. Чтобы добавить оригинальный замок, заново выбери AGG или ZIP.')+' Сценарии и правила не меняются.':'Включена авторская графика.');
}
classicFile.onchange=async()=>{
 const my=++classicChange,f=classicFile.files?.[0];classicFile.value='';if(!f)return;
 if(f.size>96*1024*1024){classicStatus.textContent='Поддерживаются файлы до 96 МБ.';return}
 classicStatus.textContent='Читаю файл на устройстве…';
 try{
  const pack=await readClassicFile(await f.arrayBuffer());if(my!==classicChange)return;
  showClassic(pack);try{await groundCache('put',pack)}catch{if(my===classicChange)classicStatus.textContent='Классическая графика включена до закрытия страницы.'}
 }catch(e){if(my===classicChange)classicStatus.textContent=e.message}
};
classicOff.onclick=()=>{classicChange++;showClassic(null);groundCache('del').catch(()=>{})};
const classicRestore=groundCache('get').then(pack=>{if(pack&&!classicChange)showClassic(pack)}).catch(()=>{});
await startGame();
