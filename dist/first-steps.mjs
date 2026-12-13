export const FIRST_STEPS_ID='first-steps';
export function firstStepsStage(s){
 if(s.scenarioId!==FIRST_STEPS_ID)return -1;
 if(!s.guide?.hero)return 0;
 if(!s.caches?.chest)return 1;
 if(!s.guide?.castle)return 2;
 if(!s.guide?.day)return 3;
 return 4;
}
export function recordFirstSteps(s,action){
 const i=firstStepsStage(s);
 if(i<0||s.end)return false;
 s.guide??={};
 if(action==='hero'&&i===0){s.guide.hero=true;return true}
 if(action==='build'&&i===2){s.guide.castle=true;return true}
 if(action==='day'&&i===3){s.guide.day=true;return true}
 return false;
}
export const FIRST_STEPS=[
 {title:'Познакомься с героем',body:'Герой ездит по карте. В его листе видны войско, навыки и остаток хода.',action:'Открыть лист героя'},
 {title:'Дойди до сундука',body:'Нажми на сундук один раз, чтобы увидеть путь, и ещё раз, чтобы поехать.',action:'Показать сундук'},
 {title:'Построй колодец',body:'Открой замок и выбери колодец. С ним каждую неделю в замке будет больше новобранцев.',action:'Открыть замок'},
 {title:'Передай ход',body:'Когда закончишь свои дела, нажми «Завершить ход» над картой: начнётся следующий день.',action:'Завершить ход'}
];
