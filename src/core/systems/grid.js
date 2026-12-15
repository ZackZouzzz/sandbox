import {riverOrder,riverPlans} from './weekly-orders'
import {fieldRound,fieldHit} from './grid-field'
import {layouts,muster,bonusText} from './grid-army'
import {charged,artInfo,teamBonds,bondAt,changeRage,nextTurn,afterArts} from './grid-skills'
export const gridVersion='grid-2'
export const Formation = (() => {
  // Index by depth * 3 + lane. Each side's front row faces the opponent.
  const depth=p=>Math.floor(p/3),lane=p=>p%3
  // Stable seats: main 0..6, enemy 7..13, relief 14..20, extra defenders 21..27. Each has its own board.
  const army=(s,side,force)=>s.units.filter(u=>u.side===side&&u.hp>0&&(force==null||(u.force||0)===force))
  const at=(s,side,p,force=0)=>army(s,side,force).find(u=>u.slot===p)
  const strength=(s,force)=>army(s,0,force).reduce((n,u)=>n+u.hp,0)
  function front(s){
    if(s.flankRound){
      const live=[3,0,2].filter(i=>strength(s,i))
      return live[(s.round-s.flankRound)%live.length]??0
    }
    if(!s.joinedRound||!strength(s,2))return 0
    return !strength(s,0)||(s.round-s.joinedRound)%2===0?2:0
  }
  const forces=s=>s.flankRound?[0,2,3]:s.joinedRound?[0,2]:[0]
  const moveFlag=force=>force===3?'flankMoved':force?'aidMoved':'moved'
  const freeMove=(s,force)=>s.round===(force===3?s.flankRound:force?s.joinedRound:1)
  const total=(s,side)=>army(s,side).reduce((n,u)=>n+u.hp,0)
  const valid=slots=>Array.isArray(slots)&&slots.length===7&&new Set(slots).size===7&&slots.every(p=>Number.isInteger(p)&&p>=0&&p<9)
  function create(drafts,slots=drafts.map(d=>d.slots??layouts[d.layout].slots)){
    if(drafts.length!==2||slots.length!==2||!slots.every(valid))throw Error('阵位无效')
    return assemble(drafts.map(muster),drafts.map(teamBonds),slots)
  }
  function assemble(sides,bonds,slots){
    const units=sides.flatMap((d,side)=>d.map((v,i)=>({
      ...v,side,id:side*7+i,i,hp:v.max,slot:slots[side][i],kills:0,status:{},rage:v.level>=5?40+(v.relic?.stat==='rage'?v.relic.value:0):0,hitThisTurn:false
    })))
    return {version:gridVersion,round:1,over:false,moved:false,rest:[null,null],bonds,units}
  }
  function move(s,from,to,side=0,force=0){
    const u=at(s,side,from,force),flag=moveFlag(force)
    if(!u||s.over||from===to||!Number.isInteger(to)||to<0||to>8||!freeMove(s,force)&&(side||s[flag]))return false
    const v=s.units.find(t=>t.side===side&&(t.force||0)===force&&t.slot===to)
    if(v)v.slot=from
    u.slot=to
    if(!freeMove(s,force))s[flag]=true
    return true
  }
  function available(s,side,force=0){
    const live=army(s,side,force).filter(u=>u.i<3)
    const ready=live.filter(u=>u.i!==s.rest[force||side])
    return ready.length?ready:live
  }
  function range(s,u,aim){
    const group=army(s,1-u.side,u.side?front(s):0)
    if(!group.length)return []
    if(u.shape===0)return [0,3,6].map(p=>p+lane(u.slot))
    if(u.shape===1){
      const row=Math.min(...group.map(t=>depth(t.slot)))
      return [0,1,2].map(k=>3*row+k)
    }
    if(u.shape===2){
      const corner=Math.min(1,depth(aim))*3+Math.min(1,lane(aim))
      return [corner,corner+1,corner+3,corner+4]
    }
    const weight=t=>u.i===5?t.hp:Math.abs(lane(t.slot)-lane(u.slot))*5+(u.i===4?-1:1)*depth(t.slot)
    return [group.sort((a,b)=>weight(a)-weight(b))[0].slot]
  }
  const skill=u=>u.i<3?u.skill:['架矛突刺','轻骑绕后','瞄准残兵','破垒'][u.i-3]
  const targets=(s,u,aim)=>range(s,u,aim).map(p=>at(s,1-u.side,p,u.side?front(s):0)).filter(Boolean)
  const bestAim=(s,u)=>[0,1,3,4].sort((a,b)=>targets(s,u,b).length-targets(s,u,a).length)[0]
  function order(s,side,force=0){
    const ready=available(s,side,force)
    const plan=side&&riverPlans[s.field?.site.weekly]
    if(plan)return riverOrder(plan,ready,(u,aim)=>targets(s,u,aim))
    const options=ready.map(u=>{
      const aim=u.shape===2?bestAim(s,u):0
      return {id:u.id,aim,ultimate:charged(u),count:targets(s,u,aim).length}
    }).filter(o=>o.count)
    const score=o=>{
      const u=s.units[o.id]
      const scale=o.ultimate?artInfo(u).ratio:1
      return targets(s,u,o.aim).reduce((sum,t)=>sum+Math.min(t.hp,power(u)*scale*bonus(u,t,o.count)),o.ultimate?3:0)
    }
    return options.sort((a,b)=>score(b)-score(a))[0]||{id:null,aim:0}
  }
  function autoOrder(s,canMove,force=0){
    const plan=order(s,0,force)
    if(plan.id!==null||!canMove)return plan
    const v=available(s,0,force)[0]
    if(!v)return plan
    const count=k=>army(s,1).filter(t=>lane(t.slot)===k).length
    const best=[0,1,2].sort((a,b)=>count(b)-count(a))[0]
    move(s,v.slot,depth(v.slot)*3+best,0,force)
    return order(s,0,force)
  }
  function power(u){
    const rate=u.i<3?[.32,.28,.24][u.shape]:[.22,.32,.29,.20][u.i-3]
    return rate*(.4*u.max+.6*u.hp)*(u.affinity===u.type?1.15:1)
  }
  function bonus(u,t,size){
    if(u.i>=3||u.level<3)return 1
    const boosted={back:depth(t.slot)===2,full:t.hp===t.max,crowd:size>=3,leader:t.i<3,
      wall:['spear','engineer'].includes(t.type),horse:t.type==='horse',wounded:t.hp<t.max}
    return boosted[u.bonus]?1.25:1
  }
  function play(original,choice){
    const s=structuredClone(original)
    if(s.over||!choice||!(choice.id===null||Number.isInteger(choice.id)))return []
    function legal(o,force){
      if(!o||o.ultimate!==undefined&&typeof o.ultimate!=='boolean')return false
      if(o.id===null)return !o.ultimate&&order(s,0,force).id===null
      const u=s.units[o.id]
      return Number.isInteger(o.id)&&available(s,0,force).includes(u)&&(!o.ultimate||charged(u))&&
        Number.isInteger(o.aim)&&o.aim>=0&&o.aim<=8&&targets(s,u,o.aim).length>0
    }
    if(!legal(choice,0)||(s.joinedRound?!legal(choice.aid,2):choice.aid!==undefined))return []
    if(s.flankRound?!legal(choice.flank,3):choice.flank!==undefined)return []
    const orders=[choice,order(s,1)]
    if(s.joinedRound)orders.push(choice.aid)
    if(s.flankRound)orders.push(choice.flank)
    const events=[]
    const mods=s.field?fieldRound(s):null
    const relief=s.joinedRound?fieldRound(s,2):null
    const flank=s.flankRound?fieldRound(s,3):null
    function record(title,fx=[],casts=[]){
      events.push({title,round:s.round,fx,casts,snap:structuredClone(s),...(mods&&title==='列阵'?{field:mods.label,...(flank?{flankField:flank.label,flankEvent:flank.event}:{}),...(relief?{aidField:relief.label,aidEvent:relief.event}:{}),event:mods.event,enemyFormation:mods.enemyFormation}:{})})
    }
    record('列阵')
    s.rest=orders.map(o=>s.units[o.id]?.i??null)
    function damage(strikes){
      return strikes.map(({a,t,n,reason,unmitigated})=>{
        const v=s.units[t],carry=v.fraction||0
        const rounded=x=>Math.min(v.hp,Math.max(mods?0:1,Math.round(x+carry)))
        const loss=rounded(n),saved=rounded(unmitigated)-loss
        if(mods)v.fraction=carry+n-loss
        v.hp-=loss;s.units[a].kills+=loss
        if(loss&&!v.hitThisTurn){
          changeRage(v,10)
          v.hitThisTurn=true
        }
        if(!v.hp){v.status={};v.rage=0}
        return {a,t,loss,reason,saved}
      }).filter(f=>f.loss)
    }
    // Both sides acquire targets before a wave lands. No retargeting of overkill.
    function wave(title,commands){
      const strikes=[],casts=[]
      for(const {id,aim,ultimate=false} of commands){
        const u=s.units[id]
        if(!u?.hp)continue
        const other=1-u.side,zone=range(s,u,aim)
        const add=(a,t,n,note,reduction=1)=>{
          const tags=note?[note]:[]
          if(mods){
            const force=a.force||t.force
            const factors=force===3?flank:force?relief:mods
            n*=fieldHit(s,factors,a,t,tags)
            if(a.side){
              reduction*=1-factors.guard
              if(factors.wall){reduction*=.8;tags.push('城墙减伤20%')}
            }
          }
          const relic=a.relic,armor=t.relic
          if(relic&&(relic.stat==='attack'||relic.stat==='opening'&&s.round===1||
            relic.stat==='finisher'&&t.hp*2<=t.max||relic.stat==='ultimate'&&ultimate&&a.id===id)){
            n*=1+relic.value/100;tags.push(relic.name+'+'+relic.value+'%')
          }
          if(armor?.stat==='guard'){reduction*=1-armor.value/100;tags.push(armor.name+'−'+armor.value+'%')}
          const attack=bondAt(s,a),defense=bondAt(s,t)
          if(attack&&attack.stat!=='guard'){n*=1+attack.percent/100;tags.push(attack.name)}
          if(defense?.stat==='guard'){reduction*=1-defense.percent/100;tags.push(defense.name)}
          if(a.status.rally){n*=1.25;tags.push('奋战')}
          if(a.status.weak){n*=.7;tags.push('疲弱')}
          if(t.status.break){n*=1.3;tags.push('破防')}
          if(t.status.guard){reduction*=.65;tags.push('护阵')}
          strikes.push({a:a.id,t:t.id,n:n*reduction,reason:tags.join('·'),unmitigated:n})
        }
        const victims=targets(s,u,aim)
        if(!victims.length)continue
        const art=ultimate?artInfo(u):null
        const rageChange=changeRage(u,ultimate?-100:20)
        casts.push({id,zone,...(s.joinedRound&&u.side?{targetForce:front(s)}:{}),ultimate,name:ultimate?u.ultimate:skill(u),kind:art?.kind,rageChange,effects:[]})
        for(let t of victims){
          const mult=bonus(u,t,victims.length)
          let n=power(u)*mult,note=''
          const mark=label=>{note+= (note?'·':'')+label}
          if(u.affinity===u.type)mark('适兵+15%')
          if(mult>1)mark(u.passive+'·'+bonusText[u.bonus]+'+25%')
          if(art){
            n*=art.ratio
            if(art.kind==='execute'&&t.hp*2<=t.max){n*=1.5;mark('斩杀')}
          }
          let reduction=1
          if(u.i===4){
            const spear=army(s,other,t.force||0).find(v=>v.i===3&&lane(v.slot)===lane(t.slot)&&v.slot<=t.slot)
            if(spear){
              t=spear;reduction*=.48;mark('截骑')
              add(spear,u,power(spear)*.8,'架矛反击')
            }
          }
          const front=at(s,other,t.slot-3,t.force)
          if(u.i===6&&t.i===6){n*=1.65;mark('破垒')}
          if(u.shape===0&&depth(t.slot)>0&&at(s,other,lane(t.slot),t.force)?.i===3){reduction*=.5;mark('矛墙')}
          if(front?.i===6){reduction*=.55;mark('工兵掩护')}
          if(u.i===5&&t.hp<=t.max/2){n*=1.4;mark('追射')}
          add(u,t,n,note,reduction)
        }
      }
      const fx=damage(strikes)
      afterArts(s,casts)
      if(fx.length||mods&&casts.length)record(title,fx,casts)
    }
    wave('战法',orders)
    for(const [title,ids] of [['弓骑突袭',[4,5]],['枪工推进',[3,6]]]){
      if(!total(s,0)||!total(s,1))break
      wave(title,ids.flatMap(i=>orders.map((_,side)=>({id:i+side*7}))))
    }
    const fires=s.units.filter(t=>t.hp&&t.status.burn).map(t=>{
      const a=t.status.burn.source
      delete t.status.burn
      const n=s.field&&s.units.some(u=>u.command)?Math.max(2,Math.round(t.max*.15)):2
      return {a,t:t.id,n,unmitigated:n,reason:'灼烧'}
    })
    if(fires.length&&total(s,0)&&total(s,1))record('灼烧',damage(fires))
    const a=total(s,0),b=total(s,1)
    if(!a||!b||s.round>=8){
      s.over=a===b?'平局':a>b?'胜利':'败北'
      record('战局已定 · '+s.over)
    }
    return events
  }
  function next(events){
    const s=structuredClone(events.at(-1).snap)
    if(!s.over){s.round++;s.moved=false;if(s.joinedRound)s.aidMoved=false;if(s.flankRound)s.flankMoved=false;nextTurn(s)}
    return s
  }
  return {front,strength,forces,moveFlag,freeMove,layouts,create,assemble,move,army,at,total,available,depth,lane,range,skill,targets,bestAim,order,autoOrder,play,next}
})()
