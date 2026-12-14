export const gateRequirements={town:2,lands:2};

export function frontierPlan(g,b,now){
  const s=g.state,ids=Object.keys(b.regions);
  const established=Object.keys(s.territory).length||Object.keys(s.campaign).length;
  if(!s.guideDone||(!established&&!s.reports.length))return null;
  const sites=Object.entries(b.targets).filter(([,t])=>!t.archived);
  const routes=ids.map(id=>{
    const [gateId,gate]=sites.find(([,t])=>t.campaign&&t.region===id);
    const lands=sites.filter(([,t])=>t.region===id&&t.yield).sort((a,b)=>a[1].level-b[1].level);
    return {id,name:b.regions[id].name,gateId,gate,lands,count:g.controlled(id),done:!!s.campaign[gateId]};
  });
  const open=routes.filter(r=>!r.done);
  const focus=open.find(r=>r.id===s.frontRegion)||open.slice().sort((a,b)=>b.count-a.count)[0]||routes[0];
  const {id,gate,gateId,count,lands}=focus,needs=gateRequirements;
  const reward=b.victoryLoot(gate,g.regionalPact(id));
  const priced=cost=>Object.entries(cost).map(([k,n])=>g.resources[k][0]+' '+n).join('、');
  const beat=Object.keys(b.formations).find(k=>b.formations[k].beats===gate.formation);
  const labels=lands.map(([key,t])=>(Object.hasOwn(s.territory,key)?'已占 ':'未占 ')+t.name);
  const plan={routes,focus,collapsed:!!s.frontCollapsed,complete:routes.length-open.length,
    title:gate.name+' · '+(g.campaignLock(gateId)?'准备进军':'关卡可攻'),
    progress:'本区资源地 '+count+' / '+lands.length+'，破关需 '+needs.lands+' 块 · 主城 '+s.levels.town+' 级（需 '+needs.town+' 级）',
    holdings:labels.join('、'),reward:'首胜可得 '+priced(reward)+'，全军攻击永久 +5%。',
    pact:g.regionalPact(id)?.name||'',canPact:count>0&&!g.regionalPact(id),detail:'',action:null,support:null};
  if(!open.length){
    plan.title='三关均已告捷';plan.progress=routes.map(r=>r.gate.name+' ✓').join('　');
    plan.detail='三路首胜均已结算，可以继续经营领地和探索沙盘。';plan.action={op:'map',id,label:'自由探索沙盘'};return plan;
  }
  const land=lands.find(([key])=>!Object.hasOwn(s.territory,key));
  const [targetId,target]=count<needs.lands&&land?land:[gateId,gate];
  const missing=[];
  if(count<needs.lands)missing.push('还需占 '+(needs.lands-count)+' 块本区资源地');
  if(s.levels.town<needs.town)missing.push('主城需升至 '+needs.town+' 级');
  plan.progress+='。'+(missing.length?missing.join('，'):'已满足攻关条件');
  function supplyOr(cost,action){
    const short=Object.entries(cost).filter(([k,n])=>s.wallet[k]<n);
    if(!short.length)return action;
    const [key]=short[0],building={food:'farm',wood:'forest',stone:'quarry'}[key];
    const inventory=g.production(building,now);
    const wait=Math.max(0,Math.ceil((inventory.end-now)/1000));
    return {op:'work',id:building,label:inventory.batches?'领取'+g.buildings[building].name+'产出':'等待'+g.resources[key][0]+' · '+wait+' 秒',disabled:!inventory.batches,
      detail:'尚缺'+priced(Object.fromEntries(short.map(([k,n])=>[k,n-s.wallet[k]])))+'。'+g.buildings[building].name+'会自动生产。'};
  }
  function recruit(){
    const job=s.jobs.camp;
    if(job){const left=Math.max(0,Math.ceil((job.end-now)/1000));return {op:'work',id:'camp',disabled:left>0,label:left?'练兵中 · '+left+' 秒':'点兵入伍',detail:'军营已有 '+job.amount+' 名士兵正在训练。'};}
    const spec=g.jobSpec('camp','spear');
    return supplyOr(spec.cost,{op:'work',id:'camp',label:'征长矛兵 · '+priced(spec.cost),detail:'先补兵再出征，当前在册 '+s.wallet.troops+' 人。'});
  }
  if(s.mission||s.hunt?.active){
    plan.detail=s.armyVersion===2?'可在诸军调度查看战况，另选空闲三将继续出征。':s.mission?'部队已出征至'+(b.reportTarget(s.mission)?.name||'野外营地')+'，归营后即可再战。':'部队正在天下讨寇，归营后即可再战。';
    plan.action={op:s.mission?'mission':'hunt',label:'查看在外部队'};
  }else if(targetId===gateId&&s.levels.town<needs.town){
    const cost=g.buildings.town.costs[s.levels.town-1];
    plan.action=supplyOr(cost,{op:'upgrade',id:'town',label:'升级主城 · '+priced(cost),detail:'占地已达标。升级主城后可以编队攻关。'});
    plan.detail=plan.action.detail;
  }else if(s.wallet.troops<b.MIN_TROOPS){
    plan.action=recruit();plan.detail=plan.action.detail+' 最少 '+b.MIN_TROOPS+' 人可出征。';
  }else{
    plan.detail=targetId===gateId?gate.name+'守军 '+gate.troops+' 人，'+b.formations[gate.formation].name+'。可用'+b.formations[beat].name+'克阵。':
      '下一块是'+target.name+'，'+target.enemy+' '+target.troops+' 人。占领后可手动领取'+g.resources[target.land][0]+'。';
    plan.action={op:'site',id:targetId,label:'编队攻'+target.name};
    if(s.wallet.troops<target.troops&&s.wallet.troops<g.troopCap()){
      plan.support=recruit();plan.detail+=' 我军 '+s.wallet.troops+' 人，可先补兵。';
    }
  }
  return plan;
}

