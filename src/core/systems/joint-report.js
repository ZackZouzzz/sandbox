const resources={food:'粮',wood:'木',stone:'石',iron:'锻铁',tokens:'信物',xp:'每位参战武将战功'};
export function jointLines(joint){
  if(!joint)return [];
  return [joint.name+' · 守军 '+joint.before+' → '+joint.after+' 人',...joint.rows.map(row=>{
    const loot=Object.entries(row.reward).filter(([,n])=>n>0).map(([k,n])=>resources[k]+' +'+n).join('、');
    return (row.no===joint.self?'我军':'友军')+' · 第 '+row.no+' 路 · '+row.commander+'　出兵 '+row.count+'，击退 '+row.damage+'，损兵 '+row.loss+'　'+(loot||'本次无战利品');
  })];
}
export function rallyLines(r,now){
  if(!r)return [];
  const secs=t=>Math.max(0,Math.ceil((t-now)/1000));
  return r.parties.map(p=>(p.mine?'我军':'友军')+' · 第 '+p.no+' 路 · '+p.commander+' '+p.size+' 人 · '+
    (r.waiting?'行程 '+Math.ceil(p.travel/1000)+' 秒':p.phase==='return'?'归营还需 '+secs(p.due)+' 秒':now<p.landing?'距抵达 '+secs(p.landing)+' 秒':'已抵达，等待合击'));
}
