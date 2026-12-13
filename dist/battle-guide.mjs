// The in-game field guide describes the current game engine, not the classic
// reference tables. Never mutates the battle or advances a turn.
const alive = unit => unit && unit.hp > 0;
const specs = (rules, unit) => rules.battleSpec(unit);
const byUnit = (battle, value) => typeof value === 'string'
  ? battle.units.find(unit => unit.id === value) : value;

const tips = {
 PEASANT: 'Слаб по одному. Группой может прикрывать стрелков, но не отправляй его одного на крепкий отряд.',
 ARCHER: 'Держи за пехотой: лучник силён издалека, но теряет часть урона в ближнем бою.',
 RANGER: 'Держи за пехотой. Если рядом встал враг, сначала освободи лучнику пространство.',
 HALFLING: 'Праща бьёт издалека, но сам стрелок уязвим. Заставь его драться вблизи.',
 PIKEMAN: 'Ставь на подступах к своим стрелкам: копейщик лучше держит удар, чем крестьянин.',
 VETERAN_PIKEMAN: 'Держит переднюю линию. Прикрывай им стрелков и встречай быстрые отряды.',
 WOLF: 'Быстрый отряд. Может быстро подойти к стрелкам и помешать им стрелять.',
 VAMPIRE: 'Перелетает через отряды; его удар не вызывает ответного удара.',
 VAMPIRE_LORD: 'Перелетает через отряды; его удар не вызывает ответного удара.',
 ORC: 'Опасен издали. Подведи подвижный отряд вплотную, чтобы ослабить его атаку.',
 ELF: 'Дальним ударом ослабляет цель до подхода пехоты. Прикрывай фланги.',
 GRAND_ELF: 'Подвижный стрелок. Не оставляй его без прикрытия у передней линии.',
 DRUID: 'Атакует издалека. Против него помогает быстрое сближение.',
 MAGE: 'Бьёт издали. В ближнем бою наносит меньше урона.',
 LICH: 'Сильный дальний удар. Не давай ему спокойно стрелять несколько ходов.',
 POWER_LICH: 'Сильный дальний удар. Не давай ему спокойно стрелять несколько ходов.',
};
function advice(unit, spec) {
 if (spec.type && tips[spec.type]) return tips[spec.type];
 if (unit.key === 'guest-peasants' || (!spec.type && spec.name === 'Крестьяне')) return tips.PEASANT;
 if (unit.key === 'slinger') return tips.HALFLING;
 if (spec.range > 1) return 'Сильнее издалека. Если подобраться вплотную, его урон снизится.';
 if (spec.flight) return spec.noRetaliation
   ? 'Летает над препятствиями и бьёт без ответного удара.'
   : 'Перелетает через препятствия и может быстро добраться до стрелков.';
 if (spec.hp >= 20) return 'Крепкий отряд для передней линии. Лучше ослабить его стрельбой до сближения.';
 if (spec.speed >= 4) return 'Быстро сокращает расстояние. Пригодится, чтобы связать чужих стрелков.';
 return 'Атакует только вплотную. Может прикрывать более уязвимые отряды.';
}

export function battleGuideStrike(battle, attackerOrId, targetOrId, rules) {
 if (!battle || !rules) return null;
 const a = byUnit(battle, attackerOrId), t = byUnit(battle, targetOrId);
 if (!alive(a) || !alive(t) || a.team === t.team) return null;
 const as = specs(rules, a), ts = specs(rules, t);
 const distance = rules.hexDist(a, t);
 const canHit = rules.targets(battle, a).some(enemy => enemy.id === t.id);
 const damage = canHit ? rules.damage(battle, a, t) : null;
 const remainingHp = damage === null ? null : Math.max(0, t.hp - damage);
 const remaining = remainingHp === null ? null : rules.count({...t, hp: remainingHp});
 const losses = remaining === null ? null : rules.count(t) - remaining;
 const canReply = canHit && remainingHp > 0 && !as.noRetaliation && distance === 1 &&
  (battle.campaign ? t.retaliated !== battle.round : ts.range === 1);
 const retaliation = canReply ? Math.max(1, Math.floor(rules.damage(battle, {...t, hp: remainingHp}, a) * .5)) : 0;
 const mode = distance > 1 && as.range > 1 ? 'shot' : 'melee';
 const adjacent = as.range > 1 && distance === 1;
 const engaged = as.range > 1 && battle.campaign && battle.units.some(u =>
  alive(u) && u.team !== a.team && rules.hexDist(a, u) === 1);
 const note = !canHit ? (engaged ? 'Стрелок связан ближним боем.' : 'Цель пока вне досягаемости.')
  : adjacent ? 'Вблизи стрелок наносит меньше урона.' : '';
 return {damage,distance,canHit,retaliation,remaining,remainingHp,losses,mode,note,
  isTurn: rules.active(battle)?.id === a.id};
}

export function battleGuide(battle, rules, {examples = true} = {}) {
 const stacks = battle?.units?.filter(alive) ?? [];
 const activeId = battle ? rules.active(battle)?.id ?? null : null;
 const units = stacks.map(unit => {
  const spec = specs(rules, unit);
  const ranged = spec.range > 1;
  const reach = ranged ? (battle.campaign ? 'Всё поле, пока рядом нет врага' : 'До '+spec.range+' клеток') : 'Соседняя клетка';
  const role = ranged ? 'Стрелок' : spec.flight ? 'Летающий отряд' : 'Ближний бой';
  return {
   id:unit.id,name:spec.name,team:unit.team,count:rules.count(unit),hp:unit.hp,hpEach:spec.hp,
   damageEach:spec.damage,speed:spec.speed,role,range:spec.range,reach,tip:advice(unit,spec),
   examples: examples ? stacks.filter(target => target.team !== unit.team).map(target => ({
    targetId:target.id,targetName:specs(rules,target).name,
    ...battleGuideStrike(battle,unit,target,rules),
   })) : [],
  };
 });
 return {activeId,units,byId:Object.fromEntries(units.map(unit => [unit.id,unit]))};
}

const castleSlots = ['ward','bow','pike','sword','rider','paladin'];
function guideCard(rules, {key,faction,grade,tier,classic,campaign,meta}) {
 const spec=rules.unitSpec(key,classic,faction);
 if(!spec)return null;
 const ranged=spec.range>1;
 const reach=ranged?(campaign?'Всё поле, пока рядом нет врага':'До '+spec.range+' клеток'):'Соседняя клетка';
 return {
  id:faction+':'+key,key,faction,grade,tier,classic,name:spec.name,
  hpEach:spec.hp,damageEach:spec.damage,speed:spec.speed,
  role:ranged?'Стрелок':spec.flight?'Летающий отряд':'Ближний бой',range:spec.range,reach,
  tip:advice({key}, {...meta,...spec}),flight:!!spec.flight,noRetaliation:!!spec.noRetaliation,
  price:spec.price??null,growth:spec.growth??null,art:spec.art??meta?.art??null,portrait:spec.portrait??meta?.portrait??null,
 };
}

export function battleGuideRoster(rules, kingdoms, {campaign=true}={}) {
 const factions=Object.values(kingdoms).map(({id,label,castle,summary,units})=>({
  id,label,castle,summary,
  units:castleSlots.flatMap((slot,n)=>{
   const normal=units[slot];
   if(!normal)return [];
   return [normal,...(normal.variants??[])].map((meta,i)=>guideCard(rules,{
    key:slot+(i?'~'+(i+1):''),faction:id,grade:i+1,tier:n+1,classic:true,campaign,meta,
   })).filter(Boolean);
  }),
 }));
 const neutral=['guest-peasants','raider','slinger','guard'].map(key=>guideCard(rules,{
  key,faction:'neutral',grade:1,tier:null,classic:key==='guest-peasants',campaign,
 })).filter(Boolean);
 return [...factions,{
  id:'neutral', label:'Нейтральные отряды', castle:null,
  summary:'Отряды вне замков. Их сила зависит прежде всего от численности.',
  units:neutral,
 }];
}

// A standalone comparison without hero artifacts or skills, not a combat action.
export function battleGuideRosterStrike(attackerEntry,targetEntry,rules,
 {attackerCount=10,targetCount=10,adjacent=false,campaign=true}={}) {
 if(!attackerEntry||!targetEntry||![attackerCount,targetCount].every(n=>Number.isSafeInteger(n)&&n>0&&n<=10000))return null;
 const stack=(entry,team,count,x)=>({
  id:team+'-sample',team,key:entry.key,faction:entry.faction,classic:entry.classic,
  hp:count*entry.hpEach,x,y:0,
 });
 const a=stack(attackerEntry,'p',attackerCount,1),t=stack(targetEntry,'e',targetCount,adjacent?2:4);
 const battle={campaign,idx:0,round:1,bonus:0,heroAttack:0,heroDefense:0,units:[a,t]};
 return battleGuideStrike(battle,a,t,rules);
}
