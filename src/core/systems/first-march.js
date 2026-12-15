// Derive the next instruction from campaign data so other tabs and old saves can rejoin at any step.
export function firstMarch(game,battle,now){
  const s=game.state;
  if(s.guideDone)return null;
  const step=(number,title,description,action,code,extra={})=>({number,title,description,action,code,...extra});
  const seconds=end=>Math.max(0,Math.ceil((end-now)/1000));
  if(s.mission){
    const m=s.mission,p=battle.progress(m,now);
    if(m.grid)return step(5,'九宫出征 · '+battle.targets[m.targetId].name,'在沙盘查看行军进度并指挥部队，归营后查看战报。','查看沙盘','resume');
    const phase={march:'行军中',fight:'正在自动交战',return:'正在回营',done:'正在结算'}[p.phase];
    return step(5,phase,'部队会自动战斗和回城。归营后，这里会出现战报。',seconds(m.end)?'距归营 '+seconds(m.end)+' 秒':'正在收取战报','wait',{waiting:true});
  }
  const report=s.reports[0];
  if(report)return step(5,'首战'+battle.outcomes[report.outcome]+'，战报已到',report.count+' 人出征，'+report.player+' 人归营。打开战报看将领出手和双方伤亡。','查看首战战报','report');
  if(s.hunt?.active)return step(4,'讨寇部队已出城','等这支部队归营后，就能继续首战。','等待归营','wait',{waiting:true});
  if(!s.owned.length&&s.wallet.orders>0)
    return step(1,'招来第一位武将','用 1 张普通券招将。稍后这位武将会带队出征。','招募一次 · 1 普通券','recruit');

  if(s.owned.length<3)return step(1,'补齐三将','九宫出征需三名武将。青川将免费指派常备武将补齐空位。','领取首战武将','officers');
  const count=battle.total(s.units),kinds=battle.unitIds.filter(k=>s.units[k]>0);
  const unit=s.units.spear?'bow':'spear',spec=game.jobSpec('camp',unit);
  const number=count>=battle.MIN_TROOPS?3:2;
  function gather(id,why){
    const stock=game.production(id,now),name=id==='farm'?'粮草':'木材';
    if(stock.batches)return step(number,'收取成熟的'+name,why,'收取 '+stock.bank+' '+name,'gather-'+id);
    return step(number,'等待'+name+'入库',why,seconds(stock.end)+' 秒后可收取','wait',{waiting:true});
  }
  const job=s.jobs.camp;
  if(job&&count<game.troopCap()){
    const name=battle.unitTypes[job.unit||'spear'].name;
    if(now>=job.end)return step(number,'士兵练好了','点兵后，'+name+'会加入你的队伍。','点兵入伍 · '+name+' × '+Math.min(job.amount,game.troopCap()-count),'collect-'+(job.unit||'spear'));
    if(!s.harvests&&game.production('farm',now).batches)return gather('farm','军营正在练兵。趁这段时间收粮，军营会继续训练。');
    return step(number,name+'正在训练','不用反复点击。练好后，这个按钮会变成「点兵入伍」。','训练中 · '+seconds(job.end)+' 秒','wait',{waiting:true});
  }
  if(count<1000){
    if(s.wallet.food<spec.cost.food)return gather('farm','粮草不足。农田会自动生产，收粮后就能继续征兵。');
    if(s.wallet.wood<spec.cost.wood)return gather('forest','木材不足。林场会自动生产，收取后就能继续征兵。');
    const name=battle.unitTypes[unit].name;
    const lead=s.owned.length?game.heroes[s.owned[0]].name+'已就位。':'';
    return step(number,number===2?'训练第一队士兵':'给队伍补上第二种兵',lead+'训练'+name+'需要 '+spec.cost.food+' 粮草、'+spec.cost.wood+' 木材。','训练'+name,'train-'+unit);
  }
  if(!s.harvests&&game.production('farm',now).batches)return gather('farm','出征前收下已经成熟的粮草，之后仍会自动生长。');
  const army=battle.spearRoster(0);
  let total=0;
  const ceiling=1000;
  if(s.wallet.food<game.marchFood(ceiling,battle.targets.bandits))return gather('farm','备足行粮再出发。');
  while(total<Math.min(count,ceiling)){
    for(const k of kinds)if(army[k]<s.units[k]&&total<ceiling){army[k]++;total++;}
  }
  const team=game.expeditionTeams().find(Boolean)||s.owned.slice(0,3),leader=team.length?game.heroes[team[0]].name:'青川守军';
  const roster=kinds.filter(k=>army[k]).map(k=>battle.unitTypes[k].name+' '+army[k]).join('、');
  return step(4,'首战编队已备好',leader+'领'+roster+'。敌方有 '+battle.targets.bandits.troops+' 人，已选能克制雁行阵的锋矢阵。','九宫出征 · 流寇营地 · '+total+' 人','dispatch',{army,team,total});
}

