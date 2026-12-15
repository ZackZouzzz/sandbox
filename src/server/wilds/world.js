import {campaignGrid,resolveGrid} from '../../core/systems/grid-campaign';
import {reserve,canAssemble,findInvitation,releaseInvitation,launchPair,rallyView,fightPair} from './rally';
import {alliance} from '../../core/systems/formation';
import {newWorld,spawn,retire,event,visible,zones,kinds,distance,minute} from './spawn';
import {plan,position,lengthOf,validParty,unitIds,count} from './march';
import {send,deliver,huntState,victory,bossPayout,elitePayout,commonReward} from './rewards';

export {newWorld,deliver};
const combat=()=>globalThis.SanguoBattle;
const byId=(world,id)=>world.nodes.find(n=>n.id===id);
const targetOf=(node,hp=node.hp)=>({...kinds[node.kind],enemy:kinds[node.kind].name,troops:hp,loot:{},march:0});
const lost=(start,end)=>Object.fromEntries(unitIds.map(k=>[k,start[k]-end[k]]));
const compensation=m=>({food:Math.floor(m.cost/2),xp:m.reports.length?3:0});

function retreat(w,m,at,text,reward={},from=m.to){
  const n=byId(w,m.node);
  if(n.owner===m.id){n.owner=null;if(n.status!=='cooldown')n.status='idle';}
  Object.assign(m,{phase:'return',path:[from,zones.west.home],from,to:zones.west.home,start:at,arrive:at+3500,due:at+3500,text,reward});
}
function report(m,target,at,random){
  // Shared fronts resolve at a single server timestamp. Only fight the remaining garrison.
  const battle=campaignGrid(combat(),'bandits',target,m.formation,m.army,m.team,at,m.bonus,null);
  if(!resolveGrid(battle,{start:at,round:1,finish:true},at))throw Error('野战军令未完成');
  battle.slot=m.slot;
  battle.encounter=target.tier;
  battle.wild={name:target.name,kind:target.kind||'野外遭遇',terrain:target.terrain};
  m.army={...battle.playerUnits};
  return battle;
}
function begin(w,m,n,at){
  if(n.status==='cooldown'||n.generation!==m.generation)return retreat(w,m,at,'目标已被清除，部队折返',compensation(m));
  const tier=kinds[n.kind].tier;
  if(tier!=='boss'&&n.owner&&n.owner!==m.id&&!(tier==='elite'&&m.intent==='assist'))
    return retreat(w,m,at,'友军或对手先到，退还部分行粮',compensation(m));
  m.phase='prepare';m.due=at+4000;
  if(tier!=='boss'&&!n.owner)n.owner=m.id;
  if(tier==='boss'&&!n.deadline)n.deadline=at+12*minute;
  if(n.status==='idle')n.status='locked';
  event(w,at,n,'第 '+m.no+' 路军抵达，准备接战');
}
// Re-index the recorded frames, never fight a second battle for the defender.
function reverseDuel(fight,def){
  const {opening,frames}=fight.grid;
  const flip=id=>(id+7)%14,swap=rows=>rows.slice(7).concat(rows.slice(0,7));
  const outcome=v=>v==='胜利'?'败北':v==='败北'?'胜利':v;
  const label='平原 · 敌'+opening.field.formationNames[fight.formation];
  const target={formation:fight.formation,defenders:fight.army,enemyBonus:opening.field.bonus,march:0,loot:{}};
  const field=campaignGrid(combat(),'bandits',target,def.formation,def.army,def.team,fight.start,def.bonus,null).grid.opening.field;
  const units=swap(opening.units).map(u=>({...u,side:1-u.side,id:flip(u.id)}));
  return {opening:{...opening,units,field,bonds:opening.bonds.slice().reverse()},reward:{},frames:frames.map(f=>({
    ...f,over:outcome(f.over),title:f.over?'战局已定 · '+outcome(f.over):f.title,
    ...(f.field?{field:label,enemyFormation:fight.formation}:{}),
    rows:swap(f.rows).map(row=>{
      const status={};
      for(const [key,v] of Object.entries(row[5]))status[key]={...v,source:flip(v.source)};
      return [...row.slice(0,5),status];
    }),
    rest:f.rest.slice().reverse(),fx:f.fx.map(e=>({...e,a:flip(e.a),t:flip(e.t)})),
    casts:f.casts.map(c=>({...c,id:flip(c.id)}))
  }))};
}
function duel(w,m,def,n,at,random){
  const site={name:'截击第 '+def.no+' 路军',enemy:def.team[0]?.name||'敌方军阵',troops:count(def.army),formation:def.formation,
    defenders:def.army,opposition:def.team,enemyBonus:def.bonus,loot:{},march:0};
  const fight=report(m,site,at,random);fight.duel=true;m.reports.push(fight);
  const reverse=event=>({...event,side:event.side==='enemy'?'ally':'enemy'});
  const rounds=fight.rounds.map(r=>({...r,player:r.enemy,enemy:r.player,playerUnits:r.enemyUnits,enemyUnits:r.playerUnits,
    playersLost:r.enemiesLost,enemiesLost:r.playersLost,effects:r.effects.map(reverse),field:'平原 · 敌'+combat().formations[fight.formation].name,enemyFormation:fight.formation}));
  def.reports.push({...fight,grid:reverseDuel(fight,def),slot:def.slot,formation:def.formation,commander:def.team[0]||null,team:def.team,alliance:alliance(def.team),
    wild:{name:'迎击第 '+m.no+' 路军',kind:'野外截击'},opponent:{name:m.team[0]?.name||'截击军阵',formation:m.formation,troops:fight.count,team:m.team},
    army:fight.enemyArmy,enemyArmy:fight.army,count:site.troops,player:fight.enemy,enemy:fight.player,
    outcome:{win:'loss',draw:'draw',loss:'win'}[fight.outcome],playerUnits:rounds[rounds.length-1].playerUnits,rounds});
  def.army={...fight.rounds[fight.rounds.length-1].enemyUnits};
  const winner=fight.outcome==='win'&&count(m.army)>0;
  event(w,at,n,'第 '+m.no+' 路军截击第 '+def.no+' 路军，'+(winner?'截击成功':'未能夺取归属'));
  if(winner||!count(def.army))retreat(w,def,at,'遭遇截击，余部归营',compensation(def),m.to);
  if(!winner)return retreat(w,m,at,'截击失利，余部归营',compensation(m));
  m.intent='attack';m.opponent=null;
  const remaining=distance(m.to,n.geo);
  if(remaining>.01){
    const path=m.onward||[m.to,n.geo],travel=Math.max(1000,Math.round(m.fullTravel*lengthOf(path)/Math.max(.01,m.fullLength)));
    Object.assign(m,{phase:'march',path,from:m.to,to:n.geo,start:at,arrive:at+travel,due:at+travel});
  }else begin(w,m,n,at);
}
function resolveWild(w,m,n,at,random){
  if(n.generation!==m.generation||n.status==='cooldown')return retreat(w,m,at,'其他部队已清除此处',compensation(m));
  const tier=kinds[n.kind].tier;
  const hp=tier==='boss'?Math.min(n.large?10000:16,n.hp):n.hp;
  const battle=report(m,targetOf(n,hp),at,random);m.reports.push(battle);
  const damage=hp-battle.enemy;n.hp-=damage;
  if(damage){
    const entry=n.contributions[m.who]||(n.contributions[m.who]={damage:0,team:m.team,town:m.town,initialCount:m.initialCount});
    entry.damage+=damage;
  }
  event(w,at,n,'第 '+m.no+' 路军击退 '+damage+' 人，守军剩余 '+n.hp);
  let reward=n.hp?compensation(m):{};
  if(!n.hp){
    if(tier==='boss')bossPayout(w,n,m.who,at);
    else if(tier==='common'){
      reward=victory(w,m,n,at,tier);
      if(n.paidDamage)for(const k of Object.keys(reward))reward[k]=Math.floor(reward[k]*(n.max-n.paidDamage)/n.max);
    }else elitePayout(w,n,at);
    retire(w,n,at);
  }
  battle.loot=Object.fromEntries(['food','wood','stone'].filter(k=>reward[k]).map(k=>[k,reward[k]]));
  retreat(w,m,at,kinds[n.kind].name+' · 击退 '+damage+' · '+(n.hp?'守军尚余 '+n.hp:'营地已清除'),reward);
}
function tickMarch(w,m,at,random){
  const n=byId(w,m.node);
  if(m.phase==='invite')return releaseInvitation(w,m,'约战到期，已退还预留行粮');
  if(m.leader&&m.phase!=='return'){
    if(m.phase==='march'){
      m.phase='rallyWait';m.due=Math.max(m.landing,w.marches[m.peer].landing)+4000;
      return;
    }
    return fightPair(w,n,m,at,random,report,retreat,targetOf);
  }
  if(m.phase==='return'){
    send(w,m.who,{done:m.id,text:m.text,reward:{...m.reward,xp:(m.reward?.xp||0)+m.reports.filter(r=>r.duel).length*12},team:m.team,losses:lost(m.initial,m.army),reports:m.reports});
    delete w.marches[m.id];return;
  }
  if(n.status==='cooldown'||n.generation!==m.generation)return retreat(w,m,at,'目标已清除，部队折返',compensation(m));
  if(m.phase==='march'){
    if(m.intent==='intercept'){
      const other=w.marches[m.opponent];
      if(!other||other.phase==='return'||distance(m.to,other.phase==='march'?position(other,at):other.to)>.12)return retreat(w,m,at,'未能追上对方，退还部分行粮',compensation(m));
      return duel(w,m,other,n,at,random);
    }
    return begin(w,m,n,at);
  }
  if(m.phase==='prepare'){m.phase='fight';m.due=at+5000;n.status='fight';return;}
  resolveWild(w,m,n,at,random);
}

// Process the earliest timestamp first, including when nobody has polled during a battle.
export function advance(w,now,random){
  let changed=false;
  for(;;){
    let next=null,at=Infinity;
    for(const n of w.nodes){
      const due=n.status==='cooldown'?n.due:n.deadline;
      if(due&&due<=now&&due<at){next=n;at=due;}
    }
    for(const m of Object.values(w.marches)){
      if(m.due<=now&&(m.due<at||(m.due===at&&next?.phase&&m.no<next.no))){next=m;at=m.due;}
    }
    if(!next)return changed;changed=true;
    if(next.phase)tickMarch(w,next,at,random);
    else if(next.status==='cooldown'){spawn(w,next,at,random);event(w,at,next,kinds[next.kind].name+'现身');}
    else{
      for(const [who,c] of Object.entries(next.contributions))send(w,who,{text:'首领撤离 · 参与补给',team:c.team,reward:{food:8,xp:5}});
      retire(w,next,at);event(w,at,next,'首领撤离');
    }
    // A reinforcing or boss party may still be fighting after the previous party leaves.
    for(const n of w.nodes){
      for(const m of Object.values(w.marches)){
        if(m.phase==='invite'&&m.node===n.id&&(n.generation!==m.generation||n.status==='cooldown'))releaseInvitation(w,m,'目标已清除，约战解散并退还行粮');
      }
      if(n.status==='cooldown'||n.rally)continue;
      const engaged=Object.values(w.marches).filter(m=>m.node===n.id&&['prepare','fight'].includes(m.phase));
      n.status=engaged.some(m=>m.phase==='fight')?'fight':engaged.length?'locked':'idle';
      if(kinds[n.kind].tier!=='boss'&&!n.owner&&engaged.length)n.owner=engaged[0].id;
    }
  }
}
function sight(h,n,now,w,who){const invite=w.marches[h?.invitation];return (invite?.phase==='invite'&&invite.node===n.id&&invite.generation===n.generation)||visible(h,n,now)||Object.values(w.marches).some(m=>m.who===who&&m.node===n.id);}
function nearby(a,b,p){
  const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
  return distance([a[0]+dx*t,a[1]+dy*t],p)<.65;
}
export function preview(w,h,who,n,army,now,opponent){
  const other=opponent&&w.marches[opponent];
  const r=plan(n,army,now,other?.node===n.id&&other.who!==who&&other.phase!=='return'?other:null);
  return {...r,risks:w.nodes.filter(v=>v!==n&&v.status!=='cooldown'&&kinds[v.kind].tier!=='common'&&sight(h,v,now,w,who)&&r.path.slice(1).some((p,i)=>nearby(r.path[i],p,v.geo))).map(v=>kinds[v.kind].name)};
}
export function worldCommand(w,who,game,op,args,now,random=Math.random){
  const s=game.state,h=huntState(s);
  if(op==='wildScout'){
    const zone=args[0];if(!['central','east'].includes(zone))return '该区已有视野';
    if(h.scouts[zone]?.until>now)return '斥候已在该区活动';
    h.scouts[zone]={ready:now+5000,until:now+15*minute};return '斥候已出发，5 秒后回报';
  }
  if(op==='wildTrade'){
    const iron=args[0]==='iron',key=iron?'iron':'tokens',amount=iron?4:3;
    if(h[key]<amount)return '材料不足';
    h[key]-=amount;if(iron)s.wallet.stone+=100;else s.wallet.elite+=1;
    return iron?'用 4 锻铁换得 100 石料':'用 3 首领信物换得 1 精英券';
  }
  if(op==='wildLocate'||op==='wildCancel'){
    const host=findInvitation(w,args[0]);if(!host)return '约战码已失效或已应约';
    if(op==='wildLocate'){
      if(s.armyVersion===2?Object.values(h.reservations||{}).some(p=>p.rally):h.active||s.mission)return '已有部队在外';
      h.invitation=host.id;return '已找到约战，可核对目标并编队';
    }
    if(host.who!==who)return '只能撤回自己的约战';
    releaseInvitation(w,host,'已撤回约战，退还行粮');deliver(w,who,game);return '已撤回约战';
  }
  const rally=op==='wildInvite'||op==='wildJoin';
  const [id,generation,army,form,ids]=args,n=byId(w,id);
  const intent=op==='wildInvite'?undefined:args[5],opponent=rally?undefined:args[6];
  if(s.armyVersion!==2||!Array.isArray(ids)||ids.length!==3||game.field.slotFor(ids)<0)return '九宫野战需要已保存的三人编队';
  const host=op==='wildJoin'&&findInvitation(w,intent);
  if(op==='wildJoin'&&(!host||host.id!==h.invitation||host.node!==id||host.generation!==generation||host.who===who))return '约战已变，请重新核对约战码';
  if(!n||n.generation!==generation||n.status==='cooldown'||!sight(h,n,now,w,who))return '军情已变，请重新侦察';
  {
    const reserved=Object.values(h.reservations||{});
    if(reserved.some(p=>p.node===id))return '已派队讨伐此营，请改选目标';
    if(rally&&reserved.some(p=>p.rally))return '已有约战，请先完成该约战';
    const reason=game.field.orderBlock(id,ids,army);
    if(reason)return reason;
  }
  if(!validParty(game,army,form,ids))return '请核对编队，至少需要 300 名士兵';
  if(count(army)>game.commandLimit(ids))return '超过统兵上限，'+game.commandText(ids);
  if(n.rally)return '该营已由双军接战';
  if(rally&&!canAssemble(w,n))return '该营已有来军或余敌不足两人，请另选目标';
  const tier=kinds[n.kind].tier,other=w.marches[opponent];
  if(intent==='intercept'&&(tier!=='elite'||!other||other.leader||other.phase==='invite'||other.who===who||other.node!==id||other.generation!==generation||other.phase==='return'))return '没有可截击的精锐争夺部队';
  if(intent==='assist'&&tier!=='elite')return '该目标无法协攻';
  if(intent==='attack'&&n.owner)return '目标已被锁定，可选择协攻或截击';
  const r=preview(w,h,who,n,army,now,intent==='intercept'?opponent:null);
  if(s.wallet.food<r.cost)return '行粮不足';
  if(host&&n.deadline&&n.deadline<=now+Math.max(r.travel,host.fullTravel)+4000)return '首领即将撤离，来不及合击';
  const no=++w.serial,key='m'+no,full=plan(n,army,now);
  w.marches[key]={id:key,no,who,grid:true,node:id,generation,phase:'march',intent,opponent,army:{...army},initial:{...army},initialCount:count(army),
    team:ids.map(game.commandProfile),town:s.levels.town,formation:form,bonus:Object.keys(s.campaign).length*.05,reports:[],
    ...r,start:now,arrive:now+r.travel,due:now+r.travel,fullTravel:full.travel,fullLength:lengthOf(full.path)};
  s.wallet.food-=r.cost;
  if(s.armyVersion===2){
    const slot=game.field.slotFor(ids);
    if(!h.reservations)h.reservations={};
    h.reservations[key]={slot,kind:'wild',node:id,name:kinds[n.kind].name,rally,army:{...army},count:count(army),team:ids.map(index=>({index})),formation:form};
    game.field.remember(slot,form,army);
    w.marches[key].slot=slot;
  }
  if(!h.active||rally)h.active=key;
  if(op==='wildInvite')return reserve(w,w.marches[key],now,random);
  if(host){launchPair(w,n,host,w.marches[key],now);delete h.invitation;return '双军已出发，先到的一队将等候友军';}
  return '第 '+no+' 路军出发，行粮 −'+r.cost;
}
export function worldView(w,who,game,now,army,opponent){
  const h=game.state.hunt,view=[];
  for(const n of w.nodes){
    if(!sight(h,n,now,w,who))continue;
    const k=kinds[n.kind],engaged=Object.values(w.marches).filter(m=>m.node===n.id&&['prepare','fight'].includes(m.phase));
    view.push({id:n.id,zone:n.zone,generation:n.generation,kind:n.kind,name:k.name,tier:k.tier,formation:k.formation,terrain:k.terrain,
      geo:n.geo,hp:n.hp,max:n.max,status:n.status,until:n.status==='cooldown'?n.due:engaged.length?Math.min(...engaged.map(m=>m.due)):0,
      owner:n.owner,canRally:canAssemble(w,n),defenders:combat().defendingArmy(targetOf(n,k.tier==='boss'?Math.min(n.large?10000:16,n.hp):n.hp)),preview:preview(w,h,who,n,army,now,opponent),
      reward:k.tier==='common'?commonReward(game.state.levels.town,count(army),n.large):null,
      contribution:n.contributions[who]?.damage||0,deadline:n.deadline});
  }
  const boss=w.nodes.find(n=>n.kind==='chief');
  const marches=Object.values(w.marches).filter(m=>m.phase!=='invite'&&view.some(n=>n.id===m.node)).map(m=>({id:m.id,node:m.node,mine:m.who===who,no:m.no,slot:m.who===who?m.slot:undefined,
    phase:m.phase,path:m.path,from:m.from,to:m.to,start:m.start,arrive:m.arrive,due:m.due,geo:m.phase==='march'||m.phase==='return'?position(m,now):m.to}));
  const news=boss.status!=='cooldown'?'黑山首领现身淮南':boss.due-now<=5*minute?'淮南异动 · 首领将于 '+Math.ceil((boss.due-now)/1000)+' 秒后现身':'';
  const day=Math.floor((now+480*minute)/(1440*minute)),daily=w.daily[who];
  return {now,news,rally:rallyView(w,who,h,now),fullRewards:Math.max(0,3-(daily?.day===day?daily.wins:0)),nodes:view,marches,scouts:h?.scouts||{},zones:Object.entries(zones).map(([id,z])=>({id,name:z.name,home:z.home,visible:id==='west'||visible(h,{zone:id},now)})),
    events:w.events.filter(e=>view.some(n=>n.id===e.node)).slice(-8).reverse()};
}

