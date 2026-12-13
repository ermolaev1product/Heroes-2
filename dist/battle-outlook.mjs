// A pre-engagement estimate from the deployed stacks, not a win probability.
export function battleOutlook(b,spec,count){
 const estimate=(side)=>{
  const stacks=b.units.filter(u=>u.team===side&&u.hp>0).map(u=>{
   const k=spec(u),n=count(u);
   const attack=k.damage+(side==='p'?(b.bonus??0):0);
   const offense=side==='p'?1+(b.heroAttack??0)*.05:1-(b.heroDefense??0)*.05;
   const tempo=(k.range>1?1.42:1)+(k.flight?.14:0)+(k.noRetaliation?.19:0)+.04*Math.max(0,k.speed-2);
   return {name:k.name,count:n,hp:u.hp,force:n*attack*tempo*offense,ranged:k.range>1,fast:k.speed>=4};
  });
  const sum=key=>stacks.reduce((total,u)=>total+u[key],0);
  return {stacks,heads:sum('count'),power:Math.sqrt(sum('hp')*sum('force')),
   ranged:stacks.filter(u=>u.ranged).length,fast:stacks.filter(u=>u.fast).length};
 };
 const you=estimate('p'),enemy=estimate('e'),ratio=you.power/Math.max(1,enemy.power);
 const tier=ratio>=1.45?'ahead':ratio>=.83?'even':ratio>=.56?'behind':'danger';
 return {you,enemy,tier,ratio};
}
