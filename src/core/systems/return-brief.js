export function returnBrief(state,battle,now){
  const label=report=>battle.reportTarget(report)?.name||report.opponent?.name||'野战';
  if(state.mission){
    const m=state.mission;
    const phase=now<m.arrive?'行军中':now<m.battleEnd?'交战中':'回营中';
    return {kind:'mission',action:'查看出征军情',detail:label(m)+' · '+phase};
  }
  if(state.hunt?.active)return {kind:'hunt',action:'查看野战军情',detail:'队伍在野外行动，可查看行军与交战进度'};
  if(state.preparation)return {kind:'preparation',action:'继续横江备战',detail:'已保留目标、阵型和编队'};
  const batch=state.jobs?.camp;
  if(batch)return {kind:'camp',action:'前往军营',detail:(battle.unitTypes[batch.unit]?.name||'士兵')+' × '+batch.amount+' · '+(batch.end<=now?'征毕待入伍':'正在训练')};
  const last=state.reports[0];
  if(last)return {kind:'report',action:'查看最近战报',detail:label(last)+' · '+(battle.outcomes[last.outcome]||'已归营')};
  return null;
}
