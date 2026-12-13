const labels={rock:'Скалы',water:'Вода',bridge:'Переправа',pine:'Лес'};
export function terrainLabelAt(kind){
 return labels[kind]??'Точка на карте';
}
export function describeMapTarget(target,{passable=true,later=false,ground}={}){
 if(!passable){
  if(ground==='rock')return 'Скалы. Через них не пройти.';
  if(ground==='water')return 'Вода. Ищи мост или брод.';
  return target?.hint?target.name+' · По разведанной земле сюда пока не пройти.':'По разведанной земле сюда пока не пройти.';
 }
 const suffix=later?'Часть пути останется на следующий день.':'Нажми ещё раз, чтобы идти.';
 return target?.hint?[target.name,target.hint,suffix].filter(Boolean).join(' · '):suffix;
}
