import {attachRelief,campaignGrid} from './grid-campaign'
import {acceptsGrid} from './grid-field'
import {cityDefense} from './defense'
import {marchFood} from './mobilization'

// All soldiers remain on the city ledger until losses are booked on return.
// A field order is an immutable copy of a squad, never a live reference to a preset.
export function fieldCommand(g,battle,complete){
  const s=g.state
  const attacks=()=>[s.mission,...s.wings].filter(Boolean)
  const posts=()=>s.posts
  const unitsOut=()=>[...attacks().flatMap(m=>[m,m.aid,m.flank].filter(Boolean)),...posts(),
    ...Object.values(s.hunt?.reservations||{})]
  function available(){
    const stock={...s.units}
    if(s.armyVersion===2)for(const m of unitsOut()){
      for(const k of battle().unitIds)stock[k]-=(m.army?.[k]??(k==='spear'?m.count:0))
    }
    return stock
  }
  function busy(ids){
    if(s.armyVersion!==2)return ''
    if(s.hunt?.active&&!s.hunt.reservations?.[s.hunt.active])return '请等待旧版讨寇部队归营'
    const used=unitsOut().flatMap(m=>(m.team||[m.commander]).filter(Boolean).map(h=>h.index))
    const overlap=ids.filter(id=>used.includes(id))
    return overlap.length?overlap.map(id=>g.heroes[id].name).join('、')+' 已在外领兵':''
  }
  const slotFor=ids=>g.expeditionTeams().findIndex(t=>t&&t.every((id,i)=>ids[i]===id))
  const freeSlot=()=>g.expeditionTeams().findIndex(t=>t&&!busy(t))
  function remember(slot,formation,army){
    if(slot>=0&&s.armyVersion===2)s.loadouts[slot]={formation,army:{...army}}
  }
  function check(ids,army,formation){
    const b=battle()
    if(!Array.isArray(ids)||ids.length!==3||slotFor(ids)<0)return '请保存三人出征队'
    if(!Object.hasOwn(b.formations,formation)||!army||Object.keys(army).length!==4||
       b.unitIds.some(k=>!Number.isSafeInteger(army[k])||army[k]<0))return '请检查编制'
    if(unitsOut().length>=5)return '最多同时调动五队'
    const reason=busy(ids)
    if(reason)return reason
    const stock=available(),count=b.total(army)
    if(count<b.MIN_TROOPS||count>g.commandLimit(ids))return '请检查最低兵数和统兵上限'
    if(b.unitIds.some(k=>army[k]>stock[k]))return '城内可调动兵力不足'
    return ''
  }
  function saveLoadout(slot,formation,army){
    if(s.armyVersion!==2||!Number.isInteger(slot))return ''
    const reason=check(g.expeditionTeams()[slot],army,formation)
    if(reason)return reason
    remember(slot,formation,army)
    return complete('队伍 '+(slot+1)+' 的阵型和兵数已保存')
  }
  const localPosts=(id,now)=>posts().filter(p=>!p.recall&&p.arrive<=now&&
    battle().targets[p.targetId].region===battle().targets[id]?.region)
  const guardRate=n=>Math.min(10,4+Math.floor(n/500))
  function coverage(id,now=g.clockNow()){
    const guards=localPosts(id,now)
    return {percent:Math.min(20,guards.reduce((n,p)=>n+guardRate(p.count),0)),slots:guards.map(p=>p.slot)}
  }
  const ground=id=>Object.hasOwn(s.territory,id)&&!!battle().targets[id]?.yield&&!battle().targets[id].archived
  const stationed=id=>posts().filter(p=>p.targetId===id&&!p.recall)
  const defense=cityDefense(g,battle,attacks,stationed,guardRate,complete)
  const canAid=(m,now)=>!!(m&&m.supportPlan&&(!m.aid||m.defense&&!m.flank&&now>=m.aid.arrive)&&
    (m.grid?!m.outcome&&now+Math.ceil(battle().targets[m.targetId].march*.65)<m.battleEnd:now<m.arrive))
  function issueField(kind,id,slot,formation,army,reference,now=g.clockNow()){
    const b=battle(),target=b.targets[id]
    if(!b.large||!Object.hasOwn(b.targets,id)||!Number.isInteger(slot)||!['post','aid'].includes(kind))return ''
    const ids=g.expeditionTeams()[slot],reason=check(ids,army,formation)
    if(reason)return reason
    now=Math.floor(now)
    const parent=attacks().find(m=>m.targetId===id&&m.start===reference)
    if(kind==='post'){
      if(!ground(id))return '只能驻防已占领的资源地'
      if(attacks().some(m=>m.defense&&m.targetId===id))return '守城交战中，请改派增援'
      if(stationed(id).length>=2)return '该地已有两支守备队'
    }else if(!canAid(parent,now))return '会师窗口已关闭，请查看战况'
    const count=b.total(army),ration=marchFood(count,target)
    if(s.wallet.food<ration)return '增调行粮不足'
    const travel=Math.ceil(target.march*(kind==='aid'?.65:1))
    const p={kind,slot,targetId:id,team:ids.map(g.commandProfile),formation,army:{...army},count,ration,
      start:now,arrive:now+travel,serial:++s.fieldSerial}
    if(kind==='post'){
      p.percent=guardRate(count);defense.schedule(p,now);s.posts.push(p)
    }else{
      const m=parent,plan=m.supportPlan
      if(!m.grid){
        // Only an unengaged automatic march may be redirected into a joint grid.
        const next=campaignGrid(b,id,plan.target,m.formation,m.army,m.team,m.start,plan.bonus,m.pact)
        for(const k of Object.keys(m))if(!['slot','guards','ration','strength','crossing','order'].includes(k))delete m[k]
        Object.assign(m,next)
      }
      attachRelief(m.grid,p)
      if(m.aid)m.flank=p
      else m.aid=p
      if(!m.defense||m.flank)delete m.supportPlan
    }
    s.wallet.food-=ration;remember(slot,formation,army)
    return complete('队伍 '+(slot+1)+(kind==='post'?' 驻防':' 增援')+target.name+' · 行粮 −'+ration)
  }
  function recallPost(serial,now=g.clockNow()){
    const p=posts().find(p=>p.serial===serial)
    if(!p||p.recall)return ''
    p.recall=Math.floor(now)
    p.fraction=Math.max(0,Math.min(1,(p.recall-p.start)/(p.arrive-p.start)))
    p.end=p.recall+Math.max(1000,Math.round(3500*p.fraction))
    return complete('队伍 '+(p.slot+1)+' 已撤防，正在归营')
  }
  function releasePosts(now){
    const before=s.posts.length
    s.posts=s.posts.filter(p=>!p.end||p.end>now)
    return before-s.posts.length
  }
  function orderBlock(id,ids,army){
    if(s.armyVersion!==2)return s.mission||s.hunt?.active?'已有部队在外':''
    if(attacks().some(m=>m.targetId===id))return '已有部队进攻该目标，可选择增援'
    if(unitsOut().length&&(slotFor(ids)<0||unitsOut().length>=5))return '同时出征请选用空闲的三人编队'
    const stock=available()
    return busy(ids)||(battle().unitIds.some(k=>army[k]>stock[k])?'兵力已被其他队伍占用':'')
  }
  function register(m,ids,target,bonus,guards,convoy){
    if(s.armyVersion!==2)return
    m.slot=slotFor(ids);remember(m.slot,m.formation,m.army)
    if(guards.percent)m.guards=guards
    if(m.slot>=0&&!convoy&&acceptsGrid(target)){
      m.supportPlan=m.grid?{}:{bonus,target:{...target}}
    }
  }
  return {defense,defendPost:defense.defendPost,attacks,unitsOut,available,busy,slotFor,freeSlot,remember,check,saveLoadout,coverage,ground,stationed,
    canAid,issueField,recallPost,releasePosts,orderBlock,register}
}
