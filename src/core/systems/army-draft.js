export function fillRoster(battle,stock,seed,total,priority=battle.unitIds){
  const result=battle.spearRoster(0);
  for(const available of [id=>seed[id]||0,id=>stock[id]]){
    for(const id of priority){
      const picked=Math.min(total,Math.max(0,Math.min(available(id),stock[id])-result[id]));
      result[id]+=picked;
      total-=picked;
    }
  }
  return result;
}

export function optimizeRoster(battle,stock,seed,total,rate){
  const units=battle.unitIds;
  let best=fillRoster(battle,stock,seed,total),score=rate(best);
  for(const preferred of units){
    const candidate=fillRoster(battle,stock,{},total,[preferred,...units.filter(id=>id!==preferred)]);
    const value=rate(candidate);
    if(value>score){best=candidate;score=value;}
  }
  for(const step of (total>=300?[800,300,100,25,1]:[8,3,1])){
    for(let pass=0;pass<4;pass++){
      let improved=false;
      for(const from of units)for(const to of units){
        if(from===to)continue;
        const move=Math.min(step,best[from],stock[to]-best[to]);
        if(move<1)continue;
        const candidate={...best,[from]:best[from]-move,[to]:best[to]+move};
        const value=rate(candidate);
        if(value>score+1e-9){best=candidate;score=value;improved=true;}
      }
      if(!improved)break;
    }
  }
  return best;
}
