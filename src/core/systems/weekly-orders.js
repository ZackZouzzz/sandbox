// Both resolution modes evaluate the same order from that turn's opening roster.
export function weeklyTactic(id,turn,opening,live,formation){
  let met,crew,label,percent;
  if(id==='weekly-fire'&&turn===2){
    met=opening.bow>=16;crew='出发弓兵 '+opening.bow+' / 16';label='火船撞阵';percent=55;
  }else if(id==='weekly-cables'&&turn===2){
    met=live.engineer>=8&&live.spear>=8;crew='存活工兵 '+live.engineer+' / 8 · 长矛兵 '+live.spear+' / 8';label='铁索封江';percent=65;
  }else if(id==='weekly-landing'&&turn<=2){
    met=formation==='square'&&live.spear>=12;crew=(formation==='square'?'方圆阵已列阵':'需方圆阵')+' · 存活长矛兵 '+live.spear+' / 12';label='突骑反扑';percent=50;
  }else return null;
  return {met,crew,label,side:'enemy',percent:met?0:percent,weekly:true,fullPercent:percent};
}

export const riverPlans={
  'weekly-fire':{power:10,focus:['bow'],shape:2,skill:'引火连舟',hint:'火船瞄准弓兵聚集的四格，分散弓兵或用工兵掩护。',army:{spear:14,horse:12,engineer:6,bow:16},formation:'wedge'},
  'weekly-cables':{power:18,focus:['engineer','spear'],shape:1,skill:'横索扫阵',hint:'铁索营横扫前排，优先压制工兵和矛兵，保留后排断缆人手。',army:{spear:17,horse:6,engineer:17,bow:8},formation:'crane'},
  'weekly-landing':{power:24,focus:['bow','horse'],shape:0,skill:'轻骑穿营',hint:'突骑优先贯穿弓骑所在纵列，同路前排放矛兵可护住后军。',army:{spear:26,horse:6,engineer:6,bow:10},formation:'square'}
}
export function riverOrder(plan,ready,targets){
  const options=[]
  for(const u of ready){
    for(const aim of u.shape===2?[0,1,3,4]:[0]){
      const hits=targets(u,aim)
      if(!hits.length)continue
      const score=hits.reduce((sum,t)=>sum+1+(plan.focus.includes(t.type)?2:0)+(t.hp<=2 ? .5 : 0),0)
      options.push({id:u.id,aim,count:hits.length,score})
    }
  }
  return options.sort((a,b)=>b.score-a.score)[0]||{id:null,aim:0}
}
