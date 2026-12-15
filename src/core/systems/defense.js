import {attachRelief,campaignGrid} from './grid-campaign'
import {assigned} from './mobilization'

const warning=60000,interval=15*60000
const raids={
  food:{enemy:'劫粮轻骑',formation:'wedge',weights:[2,5,2,1],hint:'前排布矛，拦截绕后轻骑'},
  wood:{enemy:'穿林弩营',formation:'crane',weights:[2,1,2,5],hint:'骑兵绕后，压制弩手'},
  stone:{enemy:'破垒重营',formation:'square',weights:[3,1,4,2],hint:'弓兵克工兵，优先保住城墙'}
}
export function cityDefense(g,battle,attacks,stationed,guardRate,complete){
  const s=g.state
  function threat(id){
    const b=battle(),site=b.targets[id],raid=raids[site.land]||raids.food
    const troops=site.troops+700
    const weights=Object.fromEntries(b.unitIds.map((k,i)=>[k,raid.weights[i]]))
    return {...site,enemy:raid.enemy,formation:raid.formation,hint:raid.hint,troops,
      defenders:b.apportion(weights,troops),loot:{[site.land]:Math.round(site.yield*3)}}
  }
  const occupied=id=>attacks().some(m=>m.targetId===id)
  const first=id=>stationed(id).sort((a,b)=>a.arrive-b.arrive||a.serial-b.serial)[0]
  const readyAt=id=>s.watchUntil?.[id]||0
  function schedule(p,now){
    const lead=first(p.targetId)
    p.raidAt=lead?.raidAt||Math.max(p.arrive,now,readyAt(p.targetId))+warning
  }
  function canMeet(p,now){
    return !p.recall&&p.arrive<=now&&readyAt(p.targetId)<=now&&!occupied(p.targetId)&&first(p.targetId)===p
  }
  function pending(now){
    return s.posts.some(p=>!p.recall&&(!p.raidAt||p.raidAt<=now&&canMeet(p,now)))
  }
  function open(p,when){
    const id=p.targetId,b=battle(),raid=threat(id)
    // Do not replace an unrelated field order or reuse a command's identity.
    const keys=new Set([...attacks(),...s.reports].map(m=>m.start))
    let start=when
    while(keys.has(start))start--
    const m=campaignGrid(b,id,{...raid,march:0},p.formation,p.army,p.team,when,0,null)
    m.start=start
    m.slot=p.slot;m.postSerial=p.serial;m.strength=assigned(p.team,p.count)
    m.grid.opening.field.wall=true
    m.defense={hint:raid.hint,contact:when}
    m.supportPlan={}
    const second=stationed(id).find(v=>v!==p)
    if(second){
      m.aid={...second,kind:'aid',postSerial:second.serial}
      delete m.aid.percent;delete m.aid.raidAt;delete m.aid.ration
      attachRelief(m.grid,m.aid)
    }
    s.posts=s.posts.filter(v=>v!==p&&v!==second)
    if(s.mission)s.wings.push(m)
    else s.mission=m
    s.log=raid.enemy+'来袭 · '+raid.name+'守城战已开启'
  }
  function defendPost(serial,now=g.clockNow()){
    const p=s.posts.find(p=>p.serial===serial)
    if(!p||!canMeet(p,now))return ''
    open(p,Math.floor(Math.min(now,p.raidAt||now)))
    return complete(s.log)
  }
  function advance(now){
    let changed=false
    for(const p of s.posts){
      if(p.recall)continue
      // Existing posts get a fresh warning instead of retroactive losses.
      if(!p.raidAt){schedule(p,now);changed=true}
      if(p.raidAt>now||!canMeet(p,now))continue
      open(p,Math.max(p.arrive,p.raidAt))
      changed=true
    }
    return changed
  }
  function restore(m,now){
    const id=m.targetId
    // Never process a chain of unattended raids on the same settlement.
    if(!s.watchUntil)s.watchUntil={}
    s.watchUntil[id]=Math.max(now,m.end)+interval
    const won=m.outcome==='win'
    for(const r of [m,m.aid]){
      if(!r?.postSerial)continue
      const count=r.player??r.count
      r.held=won&&count>=battle().MIN_TROOPS
      if(!r.held)continue
      const team=r.team.map(h=>g.commandProfile(h.index))
      const post={kind:'post',slot:r.slot,targetId:id,serial:++s.fieldSerial,team,formation:r.formation,
        count,army:{...(r.playerUnits||r.army)},percent:guardRate(count),start:m.end-1,arrive:m.end}
      schedule(post,now)
      s.posts.push(post)
    }
    m.conquest=won?(m.held||m.aid?.held?'守城告捷 · 余部留守':'守城告捷 · 驻军回城整补'):'守军撤退 · 保留领地'
    return m.conquest
  }
  return {threat,canMeet,readyAt,schedule,pending,defendPost,advance,restore}
}
