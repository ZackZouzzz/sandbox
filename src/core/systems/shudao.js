// Sample route data shared by the battle engine and the authoritative trial service.
export const shudaoSites = {
  'shu-bandits': {name:'涪道山贼营', kind:'普通营寨', region:'west',geo:[104.79,31.44],enemy:'劫粮山贼',troops:6,formation:'crane',terrain:'food',march:12500,loot:{food:45,wood:24},respawn:60000},
  'shu-pass': {name:'剑阁前哨', kind:'精锐营寨',region:'west',geo:[105.49,32.28],enemy:'关隘叛军',troops:16,formation:'square',terrain:'stone',march:18000,loot:{stone:65,wood:35},respawn:90000}
};
export function patrolAt(now){
  const start=Math.floor(now/80000)*80000;
  return {kind:'patrol',targetId:'shu-bandits',start,arrive:start+40000,battleEnd:start+51000,end:start+80000};
}
export function marchView(m,kind){
  const {targetId,start,arrive,battleEnd,end}=m;
  return {kind,targetId,start,arrive,battleEnd,end};
}
export function corridorSnapshot(slots,own,now){
  const patrol=patrolAt(now),marches=[patrol],sites={};
  for(const id of Object.keys(shudaoSites)){
    const m=slots[id];
    if(m&&m.end>now)marches.push(marchView(m,m.owner===own?'ally':'other'));
    let state='idle',until=0;
    if(m&&m.until>now){
      state=now<m.arrive?'claimed':now<m.battleEnd?'fight':'cooldown';
      until=state==='claimed'?m.arrive:state==='fight'?m.battleEnd:m.until;
    }else if(patrol.targetId===id&&patrol.arrive<=now&&now<patrol.battleEnd){
      state='patrol';until=patrol.battleEnd;
    }
    sites[id]={state,until,departureHint:departureBlock(id,slots,now,shudaoSites[id].march)};
  }
  return {now,sites,marches};
}
export function departureBlock(id,slots,now,travel){
  if(slots[id]?.until>now)return '已有部队优先接战或守军正在补充，请查看蜀道军情。';
  const p=patrolAt(now+travel);
  if(p.targetId===id && now+travel>=p.arrive && now+travel<p.battleEnd)return '巡军将先抵达山贼营，请稍候或改攻剑阁前哨。';
  return '';
}


export function personalSlots(state){
    const slots={};
    for(const m of [state.mission,...(state.wings||[]),...state.reports]){
      if(!m||!Object.hasOwn(shudaoSites,m.targetId)||slots[m.targetId])continue;
      slots[m.targetId]={...m,owner:'local',until:m.battleEnd+(m.outcome==='win'?shudaoSites[m.targetId].respawn:4000)};
    }
    return slots;
}
