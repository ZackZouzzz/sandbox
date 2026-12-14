import {layouts,muster,bonusText} from './grid-army'
export const gridVersion='grid-1'
export const Formation = (() => {
  // Index by depth * 3 + lane. Each side's front row faces the opponent.
  const depth=p=>Math.floor(p/3),lane=p=>p%3
  const army=(s,side)=>s.units.filter(u=>u.side===side&&u.hp>0)
  const at=(s,side,p)=>army(s,side).find(u=>u.slot===p)
  const total=(s,side)=>army(s,side).reduce((n,u)=>n+u.hp,0)
  const valid=slots=>Array.isArray(slots)&&slots.length===7&&new Set(slots).size===7&&slots.every(p=>Number.isInteger(p)&&p>=0&&p<9)
  function create(drafts,slots=drafts.map(d=>d.slots??layouts[d.layout].slots)){
    if(drafts.length!==2||slots.length!==2||!slots.every(valid))throw Error('阵位无效')
    const units=drafts.flatMap((d,side)=>muster(d).map((v,i)=>({
      ...v,side,id:side*7+i,i,hp:v.max,slot:slots[side][i],kills:0
    })))
    return {version:gridVersion,round:1,over:false,moved:false,rest:[null,null],units}
  }
  function move(s,from,to,side=0){
    const u=at(s,side,from)
    if(!u||s.over||from===to||!Number.isInteger(to)||to<0||to>8||s.round>1&&(side||s.moved))return false
    const v=s.units.find(t=>t.side===side&&t.slot===to)
    if(v)v.slot=from
    u.slot=to
    if(s.round>1)s.moved=true
    return true
  }
  function available(s,side){
    const live=army(s,side).filter(u=>u.i<3)
    const ready=live.filter(u=>u.i!==s.rest[side])
    return ready.length?ready:live
  }
  function range(s,u,aim){
    const group=army(s,1-u.side)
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
  const targets=(s,u,aim)=>range(s,u,aim).map(p=>at(s,1-u.side,p)).filter(Boolean)
  const bestAim=(s,u)=>[0,1,3,4].sort((a,b)=>targets(s,u,b).length-targets(s,u,a).length)[0]
  function order(s,side){
    const ready=available(s,side)
    const options=ready.map(u=>{
      const aim=u.shape===2?bestAim(s,u):0
      return {id:u.id,aim,count:targets(s,u,aim).length}
    }).filter(o=>o.count)
    const score=o=>{
      const u=s.units[o.id]
      return targets(s,u,o.aim).reduce((sum,t)=>sum+Math.min(t.hp,power(u)*bonus(u,t,o.count)),0)
    }
    return options.sort((a,b)=>score(b)-score(a))[0]||{id:null,aim:0}
  }
  function autoOrder(s,canMove){
    const plan=order(s,0)
    if(plan.id!==null||!canMove)return plan
    const v=available(s,0)[0]
    if(!v)return plan
    const count=k=>army(s,1).filter(t=>lane(t.slot)===k).length
    const best=[0,1,2].sort((a,b)=>count(b)-count(a))[0]
    move(s,v.slot,depth(v.slot)*3+best)
    return order(s,0)
  }
  function power(u){
    const rate=u.i<3?[.32,.28,.24][u.shape]:[.22,.32,.29,.20][u.i-3]
    return rate*(.4*u.max+.6*u.hp)*(u.affinity===u.type?1.15:1)
  }
  function bonus(u,t,size){
    if(u.i>=3)return 1
    const boosted={back:depth(t.slot)===2,full:t.hp===t.max,crowd:size>=3,leader:t.i<3,
      wall:['spear','engineer'].includes(t.type),horse:t.type==='horse',wounded:t.hp<t.max}
    return boosted[u.bonus]?1.25:1
  }
  function play(original,choice){
    const s=structuredClone(original)
    if(s.over||!choice||!(choice.id===null||Number.isInteger(choice.id)))return []
    const own=s.units[choice.id]
    if(choice.id===null?order(s,0).id!==null:!available(s,0).includes(own)||
      !Number.isInteger(choice.aim)||choice.aim<0||choice.aim>8||!targets(s,own,choice.aim).length)return []
    const opponent=order(s,1),orders=[choice,opponent]
    const events=[]
    function record(title,fx=[],casts=[]){
      events.push({title,round:s.round,fx,casts,snap:structuredClone(s)})
    }
    record('列阵')
    s.rest=orders.map(o=>s.units[o.id]?.i??null)
    // Both sides acquire targets before a wave lands. No retargeting of overkill.
    function wave(title,commands){
      const strikes=[],casts=[]
      for(const {id,aim} of commands){
        const u=s.units[id]
        if(!u?.hp)continue
        const other=1-u.side,zone=range(s,u,aim)
        const add=(a,t,n,reason,unmitigated=n)=>strikes.push({a:a.id,t:t.id,n,reason,unmitigated})
        const victims=targets(s,u,aim)
        if(!victims.length)continue
        casts.push({id,zone,name:skill(u)})
        for(let t of victims){
          const mult=bonus(u,t,victims.length)
          let n=power(u)*mult,note=''
          const mark=label=>{note+= (note?'·':'')+label}
          if(u.affinity===u.type)mark('适兵+15%')
          if(mult>1)mark(bonusText[u.bonus]+'+25%')
          let reduction=1
          if(u.i===4){
            const spear=army(s,other).find(v=>v.i===3&&lane(v.slot)===lane(t.slot)&&v.slot<=t.slot)
            if(spear){
              t=spear;reduction*=.48;mark('截骑')
              add(spear,u,power(spear)*.8,'架矛反击')
            }
          }
          const front=at(s,other,t.slot-3)
          if(u.i===6&&t.i===6){n*=1.65;mark('破垒')}
          if(u.shape===0&&depth(t.slot)>0&&at(s,other,lane(t.slot))?.i===3){reduction*=.5;mark('矛墙')}
          if(front?.i===6){reduction*=.55;mark('工兵掩护')}
          if(u.i===5&&t.hp<=t.max/2){n*=1.4;mark('追射')}
          add(u,t,n*reduction,note,n)
        }
      }
      const fx=strikes.map(({a,t,n,reason,unmitigated})=>{
        const v=s.units[t],loss=Math.min(v.hp,Math.max(1,Math.round(n)))
        const saved=Math.min(v.hp,Math.max(1,Math.round(unmitigated)))-loss
        v.hp-=loss;s.units[a].kills+=loss
        return {a,t,loss,reason,saved}
      }).filter(f=>f.loss)
      if(fx.length)record(title,fx,casts)
    }
    wave('战法',orders)
    for(const [title,ids] of [['弓骑突袭',[4,5]],['枪工推进',[3,6]]]){
      if(!total(s,0)||!total(s,1))break
      wave(title,ids.flatMap(i=>[{id:i},{id:i+7}]))
    }
    const a=total(s,0),b=total(s,1)
    if(!a||!b||s.round>=8){
      s.over=a===b?'平局':a>b?'胜利':'败北'
      record('战局已定 · '+s.over)
    }
    return events
  }
  function next(events){
    const s=structuredClone(events.at(-1).snap)
    if(!s.over){s.round++;s.moved=false}
    return s
  }
  return {layouts,create,move,army,at,total,available,depth,lane,range,skill,targets,bestAim,order,autoOrder,play,next}
})()
