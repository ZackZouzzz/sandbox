const names={volley:'弓兵截火',cable:'工兵断缆',impact:'迎击火船'};
export function preparationMode(b,army){
  const n=b.total(army);
  return army.bow*3>=n?'volley':army.engineer*4>=n?'cable':'impact';
}
// Round the source mix under the tactic's exact integer thresholds and available stock.
function allocate(b,weights,count,stock){
  const total=b.total(weights),mode=preparationMode(b,weights);
  const lo=b.spearRoster(0),hi=Object.fromEntries(b.unitIds.map(k=>[k,stock?stock[k]:count]));
  const bows=Math.ceil(count/3),engineers=Math.ceil(count/4);
  if(mode==='volley')lo.bow=bows;
  else{
    hi.bow=Math.min(hi.bow,bows-1);
    if(mode==='cable')lo.engineer=engineers;
    else hi.engineer=Math.min(hi.engineer,engineers-1);
  }
  if(b.unitIds.some(k=>lo[k]>hi[k])||b.total(hi)<count)return null;
  const army={...lo};
  for(let n=b.total(army);n<count;n++){
    let best=null,deficit=-Infinity;
    for(const k of b.unitIds){
      const need=weights[k]*count/total-army[k];
      if(army[k]<hi[k]&&need>deficit){best=k;deficit=need;}
    }
    army[best]++;
  }
  return army;
}
export function selectPreparationTeam(g,preferred){
  const ranked=g.state.owned.slice().sort((a,b)=>g.heroRecord(b).level-g.heroRecord(a).level||a-b);
  return Array.from(new Set([...preferred.filter(i=>ranked.includes(i)),...ranked])).slice(0,3);
}
export function plannedArmy(b,weights,limit){return allocate(b,weights,limit,null);}
export function availableArmy(b,draft,stock){
  for(let n=Math.min(b.total(draft.army),b.total(stock));n>=b.MIN_TROOPS;n--){
    const army=allocate(b,draft.weights,n,stock);if(army)return army;
  }
  return null;
}
export function preparationStatus(g,b){
  const d=g.state.preparation;if(!d)return null;
  const missing=Object.fromEntries(b.unitIds.map(k=>[k,Math.max(0,d.army[k]-g.field.available()[k])]));
  const needed=b.total(missing),n=b.total(d.army),limit=g.commandLimit(d.team);
  const food=b.large?g.marchFood(n,g.campaignTarget(d.target)):0;
  const blocked=g.state.wallet.food<food?'行粮不足，需 '+food+' 粮草。':g.field.busy(d.team)||(!needed&&g.field.orderBlock(d.target,d.team,d.army))?'所需兵将或目标已被占用，请核对在外部队。':
    d.team.some(i=>!g.state.owned.includes(i))||n>limit?'武将或统兵上限已变化，请重新备战。':g.campaignLock(d.target)||'';
  const room=g.freeBeds();
  const hint=needed>room?'驻军空位 '+room+'，尚缺 '+needed+' 人。可升级主城，或按现兵重配。':'';
  return {missing,needed,count:n,limit,blocked,hint,ready:!blocked&&!needed,
    name:names[preparationMode(b,d.weights)],shortage:b.unitIds.filter(k=>missing[k]).map(k=>b.unitTypes[k].name+' '+missing[k]+' 人').join('、')};
}
