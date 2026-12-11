// Only settled awards link a report to the player's own officers.
export function officerAwards(report){
  if(Array.isArray(report.awards))return report.awards;
  const leader=report.commander;
  return Number.isInteger(leader?.index)&&Number.isFinite(report.xp)&&report.xp>0?
    [{index:leader.index,name:leader.name,xp:report.xp}]:[];
}
export function latestOfficerBattle(reports,index,hero){
  for(const report of reports){
    const award=officerAwards(report).find(row=>row.index===index);
    if(!award)continue;
    const skills=[];
    for(const [roundIndex,round] of (report.rounds||[]).entries()){
      for(const effect of round.effects||[]){
        if(effect.side==='enemy'||!(effect.asset===hero.asset||effect.caster===hero.name))continue;
        if(effect.name&&!skills.some(skill=>skill.name===effect.name))skills.push({round:roundIndex+1,name:effect.name});
      }
    }
    return {report,xp:award.xp,skills};
  }
  return null;
}
