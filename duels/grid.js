// slot = depth * 3 + lane; depth zero always faces the opposing army.
const Formation = (() => {
  const layouts=[
    {name:'锋矢阵',slots:[3,1,7,0,2,8,4]},
    {name:'雁行阵',slots:[4,2,6,1,3,7,0]},
    {name:'方圆阵',slots:[5,3,8,1,0,6,4]}
  ]
  const enemy=[4,1,8,2,0,7,3]
  const names=['龙胆贯阵','青龙横扫','赤壁业火','突骑穿阵','横槊扫阵','火矢连营']
  const units=[['矛兵','spear',580],['骑兵','horse',450],['弓兵','bow',380],['工兵','engineer',390]]
  const depth=p=>Math.floor(p/3),lane=p=>p%3
  const army=(s,side)=>s.units.filter(u=>u.side===side&&u.hp>0)
  const at=(s,side,p)=>army(s,side).find(u=>u.slot===p)
  const total=(s,side)=>army(s,side).reduce((n,u)=>n+u.hp,0)
  const valid=slots=>Array.isArray(slots)&&slots.length===7&&new Set(slots).size===7&&slots.every(p=>Number.isInteger(p)&&p>=0&&p<9)
  function create(slots=layouts[0].slots){
    if(!valid(slots))throw Error('阵位无效')
    return {round:1,over:false,rest:[null,null],units:[slots,enemy].flatMap((arr,side)=>arr.map((slot,i)=>{
      const [name,key,max]=i<3?[...War.roster[side*3+i].slice(0,2),[570,660,470][i]]:units[i-3]
      return {side,id:side*7+i,i,name,key,max,hp:max,slot,kills:0}
    }))}
  }
  function move(s,from,to){
    const u=at(s,0,from),v=at(s,0,to)
    if(!u||s.over||from===to||!Number.isInteger(to)||to<0||to>8)return false
    if(v)v.slot=from
    u.slot=to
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
    if(u.i===0)return [0,3,6].map(p=>p+lane(u.slot))
    if(u.i===1){
      const row=Math.min(...group.map(t=>depth(t.slot)))
      return [0,1,2].map(k=>3*row+k)
    }
    if(u.i===2){
      const corner=Math.min(1,depth(aim))*3+Math.min(1,lane(aim))
      return [corner,corner+1,corner+3,corner+4]
    }
    const weight=t=>u.i===5?t.hp:Math.abs(lane(t.slot)-lane(u.slot))*5+(u.i===4?-1:1)*depth(t.slot)
    return [group.sort((a,b)=>weight(a)-weight(b))[0].slot]
  }
  const skill=u=>u.i<3?names[u.i+3*u.side]:['架矛突刺','轻骑绕后','瞄准残兵','破垒'][u.i-3]
  const targets=(s,u,aim)=>range(s,u,aim).map(p=>at(s,1-u.side,p)).filter(Boolean)
  const bestAim=(s,u)=>[0,1,3,4].sort((a,b)=>targets(s,u,b).length-targets(s,u,a).length)[0]
  function order(s,side){
    const ready=available(s,side)
    const options=ready.map(u=>{
      const aim=u.i===2?bestAim(s,u):0
      return {id:u.id,aim,count:targets(s,u,aim).length}
    }).filter(o=>o.count)
    const wanted=side?[0,2,1][(s.round-1)%3]:1
    return options.find(o=>s.units[o.id].i===wanted)||options.sort((a,b)=>b.count-a.count)[0]||{id:null,aim:0}
  }
  function autoOrder(s,canMove){
    const plan=order(s,0),zhao=s.units[0]
    if(plan.id!==null||!canMove||!available(s,0).includes(zhao))return plan
    const count=k=>army(s,1).filter(t=>lane(t.slot)===k).length
    const best=[0,1,2].sort((a,b)=>count(b)-count(a))[0]
    move(s,zhao.slot,depth(zhao.slot)*3+best)
    return order(s,0)
  }
  function play(original,choice){
    const s=War.copy(original)
    if(s.over)return []
    const own=s.units[choice.id]
    if(choice.id===null?order(s,0).id!==null:!available(s,0).includes(own)||
      !Number.isInteger(choice.aim)||choice.aim<0||choice.aim>8||!targets(s,own,choice.aim).length)return []
    const opponent=order(s,1),orders=[choice,opponent]
    const events=[]
    function record(title,fx=[],casts=[]){
      events.push({title,round:s.round,fx,casts,snap:War.copy(s)})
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
        const power=[178,158,135,123,158,135,92][u.i]*(.65+.35*u.hp/u.max)
        const add=(a,t,n,reason)=>strikes.push({a:a.id,t:t.id,n,reason})
        const victims=targets(s,u,aim)
        if(!victims.length)continue
        casts.push({id,zone,name:skill(u)})
        for(let t of victims){
          let n=power,note=''
          const front=at(s,other,t.slot-3)
          if(u.i===4){
            const spear=army(s,other).find(v=>v.i===3&&lane(v.slot)===lane(t.slot)&&v.slot<=t.slot)
            if(spear){
              t=spear;n*=.48;note='截骑'
              add(spear,u,94,'架矛反击')
            }
          }
          if(u.i===6&&t.i===6){n*=1.65;note='破垒'}
          if(u.i===0&&depth(t.slot)>0&&at(s,other,lane(t.slot))?.i===3){n*=.5;note='矛墙'}
          if(front?.i===6&&front.slot===t.slot-3){n*=.55;note=note?note+'·掩护':'工兵掩护'}
          if(u.i===5&&t.hp<=t.max/2){n*=1.4;note=note?note+'·追射':'追射'}
          add(u,t,n,note)
        }
      }
      const fx=strikes.map(({a,t,n,reason})=>{
        const v=s.units[t],loss=Math.min(v.hp,Math.round(n))
        v.hp-=loss;s.units[a].kills+=loss
        return {a,t,loss,reason}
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
    const s=War.copy(events.at(-1).snap)
    if(!s.over)s.round++
    return s
  }
  return {layouts,create,move,army,at,total,available,depth,lane,range,skill,targets,bestAim,order,autoOrder,play,next}
})()
