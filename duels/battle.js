// Standalone, deterministic trials. A decision yields an ordered set of snapshots.
// Playback never runs combat or applies damage a second time.
const War = (() => {
  const roster=[
    ['赵云','zhao-yun','骑兵','horse',1100,118],
    ['关羽','guan-yu','长矛兵','spear',1400,91],
    ['周瑜','zhou-yu','弓兵','bow',1000,102],
    ['张辽','zhang-liao','骑兵','horse',1100,111],
    ['曹操','cao-cao','长矛兵','spear',1400,94],
    ['徐晃','xu-huang','弓兵','bow',1000,99]
  ]
  const orders=[
    ['轻骑绕后','突袭后军，压制齐射','horse'],
    ['列矛拒骑','拦截冲锋，反伤骑兵','spear'],
    ['火矢连营','箭雨灼烧，克制枪阵','bow']
  ]
  const kits=[
    [['突刺','单体 · 怒 +35'],['龙胆破甲','破甲两击 · 怒 +20'],['七进七出','重创目标，追击残兵']],
    [['斩击','单体 · 怒 +35'],['偃月震慑','推迟行动 · 怒 +20'],['白马斩将','半血以下威力翻倍']],
    [['齐射','单体 · 怒 +35'],['借东风','全军提速 · 怒 +20'],['赤壁业火','全体伤害，破甲增伤']],
    [['突刺'],['奔袭'],['八百破晓']],
    [['挥剑'],['魏武军令'],['挟令诸军']],
    [['齐射'],['长驱'],['破阵强袭']]
  ]
  const phases=['军令','齐射','冲锋','近战','军心']
  const legionSkills=['白马穿阵','青龙拒马','赤壁业火','逍遥突袭','横槊拒敌','长驱火阵']
  const plan=[0,2,1,0,1,2]
  const counter=[1,2,0]
  const copy=s=>JSON.parse(JSON.stringify(s))
  const army=(s,side)=>s.units.filter(u=>u.side===side&&u.hp>0)
  const total=(s,side)=>army(s,side).reduce((a,b)=>a+b.hp,0)
  const weak=group=>[...group].sort((a,b)=>a.hp-b.hp||a.id-b.id)[0]
  function create(mode){
    return {mode,step:1,phase:0,spirit:[80,80],over:false,units:roster.map(([name,key,kind,type,max,speed],id)=>({
      name,key,kind,type,max,hp:max,speed,id,side:+(id>2),lane:id%3,rage:[65,60,80,45,40,55][id],
      next:10000/speed,cd:0,armor:0,burn:0,kills:0
    }))}
  }
  function queue(s,len=8){
    const pool=s.units.filter(u=>u.hp).map(u=>({...u})),out=[]
    while(pool.length&&out.length<len){
      pool.sort((a,b)=>a.next-b.next||a.id-b.id)
      out.push(pool[0].id)
      pool[0].next+=10000/pool[0].speed
    }
    return out
  }
  function intent(s){
    const want=plan[(s.step-1)%plan.length]
    return s.units[3+want].hp?want:army(s,1)[0]?.lane
  }
  function ai(s){
    if(s.mode===3){
      const best=counter[intent(s)]
      return {choice:s.units[best]?.hp?best:army(s,0)[0]?.id}
    }
    const actor=s.units[queue(s,1)[0]],targets=army(s,1-actor.side)
    const victim=actor.side?(targets.find(u=>u.lane===actor.lane)||weak(targets)):
      (targets.find(u=>u.armor)||weak(targets))
    return {actor:actor.id,target:victim.id,choice:actor.rage>=100?2:actor.cd?0:1}
  }
  function play(s,input){
    if(s.over)return []
    const events=[]
    const emit=(title,detail,fx=[],focus=null,ult=false)=>events.push({
      title,detail,fx,focus,ult,snap:copy(s),step:s.step
    })
    function hit(a,t,power,special='',style=a.type){
      const loss=Math.min(t.hp,Math.max(0,Math.round(power)))
      t.hp-=loss;a.kills+=loss
      return {a:a.id,t:t.id,loss,special,style}
    }
    function finish(){
      const l=total(s,0),r=total(s,1),limit=s.mode===3?8:60
      if(!l||!r||s.step>=limit){
        s.over=l===r?'平局':l>r?'胜利':'败北'
        emit('战局已定 · '+s.over,'我军余兵 '+l+'　敌军余兵 '+r)
      }else s.step++
    }
    if(s.mode===3){
      const ours=input.choice,theirs=intent(s)
      if(!s.units[ours]?.hp||ours>2)return []
      const choices=[ours,theirs],sides=[0,1],start=sides.map(i=>total(s,i))
      const by=(side,lane)=>s.units[side*3+lane]
      const better=counter[theirs]===ours?0:counter[ours]===theirs?1:-1
      s.phase=0
      emit(orders[ours][0]+'  对  '+orders[theirs][0],
        better<0?'双方同令，各凭军力':(better?'敌军':'我军')+'占优 · 本轮威力 +13%',[],ours)
      if(s.step===2){
        const pair=[ours,theirs+3].map(id=>s.units[id])
        const score=pair.map((u,i)=>Math.round(60*u.hp/u.max+s.spirit[i]/2+(better===i?20:0)))
        const winner=score[0]===score[1]?-1:+(score[1]>score[0])
        if(winner>=0)s.spirit[winner]=Math.min(100,s.spirit[winner]+15)
        emit('斗将 · '+pair.map(u=>u.name).join(' 对 '),score.join(' 对 ')+' · '+
          (winner<0?'平分秋色':pair[winner].name+'胜，士气升至 '+s.spirit[winner]))
        events.at(-1).duel=pair.map(u=>u.id)
      }
      // Within a phase both armies launch before losses are applied.
      for(const [phase,lane] of [[1,2],[2,0],[3,1]]){
        if(!total(s,0)||!total(s,1))break
        s.phase=phase
        const actions=[],notes=[]
        for(const i of sides){
          const opp=1-i,a=by(i,lane),order=choices[i],other=choices[opp]
          if(!a.hp)continue
          const enemies=army(s,opp),pick=idx=>by(opp,idx).hp?by(opp,idx):weak(enemies)
          const power=(.48+.52*a.hp/a.max)*(.62+s.spirit[i]*.00475)*(better===i?1.13:1)
          const strike=(t,n,msg='',style=a.type)=>actions.push([a,t,n*power,msg,style])
          if(lane===2){
            const muted=other===0
            const fire=order===2
            const amount=(fire?152:86)*(muted?.5:1)
            for(const t of enemies)strike(t,amount*(fire&&t.lane===1?1.35:1),muted?'压制':fire?'灼烧':'',fire?'fire':'bow')
            if(fire&&!muted)for(const t of enemies)t.burn=1
            notes.push(a.name+(muted?'受压制，齐射减半':fire?'点燃敌阵':'齐射'))
          }else if(lane===0){
            if(other===1&&by(opp,1).hp){
              const guard=by(opp,1)
              strike(guard,94,'截停')
              actions.push([guard,a,202*(.55+.45*guard.hp/guard.max),'反击','spear'])
              notes.push(guard.name+'截停'+a.name+'并反击')
            }else{
              const t=pick(order===0?2:1)
              strike(t,order===0?425:274,order===0?'绕后':'冲锋')
              notes.push(a.name+(order===0?'绕后突袭':'冲击')+t.name)
            }
          }else{
            const t=pick(1)
            strike(t,order===1?294:244,order===1?'架矛':'')
            notes.push(a.name+'突刺'+t.name)
          }
        }
        if(!actions.length)continue
        const fx=actions.map(args=>hit(...args)).filter(f=>f.loss)
        const casting=choices.findIndex((order,i)=>better===i&&
          ((order===1?phase===2:order===lane)&&actions.some(([a])=>a.id===i*3+order)))
        const focus=casting<0?actions[0][0]:by(casting,choices[casting])
        emit(casting<0?['','两军齐射','铁骑交锋','短兵相接'][phase]:focus.name+' · '+legionSkills[focus.id],
          notes.join(' · '),fx,focus.id,casting>=0)
      }
      s.phase=4
      const fx=[]
      for(const u of s.units)if(u.burn){
        if(u.hp)fx.push(hit(by(1-u.side,2),u,46,'余火','burn'))
        u.burn=0
      }
      const losses=sides.map(i=>start[i]-total(s,i))
      for(const i of sides)s.spirit[i]=Math.max(20,Math.min(100,s.spirit[i]+(better===i?12:better<0?0:-10)+Math.round((losses[1-i]-losses[i])/60)))
      emit('军心 · '+s.spirit[0]+' 对 '+s.spirit[1],'本回合我军损兵 '+losses[0]+' · 敌军损兵 '+losses[1],fx)
      finish()
    }else{
      const {actor,target,choice}=input,u=s.units[actor],t=s.units[target],current=queue(s,1)[0]
      const interrupt=actor!==current
      if(!u?.hp||!t?.hp||u.side===t.side||![0,1,2].includes(choice)||
        (interrupt&&(u.side||s.units[current].side||choice!==2))||(choice===2&&u.rage<100)||(choice===1&&u.cd))return []
      const group=army(s,1-u.side),fx=[],notes=[],ult=choice===2
      const now=s.units[current].next
      if(!interrupt){
        u.next+=10000/u.speed
        u.cd=Math.max(0,u.cd-1)
      }
      u.rage=ult?0:Math.min(100,u.rage+(choice===1?20:35))
      if(choice===1)u.cd=2
      const strike=(v,n,msg='',style=u.type)=>{
        const broken=v.armor>0,bonus=broken?1.4:1
        const f=hit(u,v,n*bonus*(.82+.18*u.hp/u.max),broken?'破甲':msg,style)
        if(broken){v.armor--;notes.push(v.name+'破甲增伤')}
        if(v.hp)v.rage=Math.min(100,v.rage+12)
        fx.push(f)
      }
      if(!choice)strike(t,205)
      if(choice===1)switch(actor){
        case 0:strike(t,205);t.armor=2;notes.push('后两击增伤 40%');break
        case 1:strike(t,225);t.next+=76;notes.push(t.name+'行动推迟');break
        case 2:
          strike(t,165)
          for(const a of army(s,0))a.next=Math.max(now+1,a.next-32)
          notes.push('我军行动提前');break
        case 3:strike(t,260);break
        case 4:
          strike(t,145)
          for(const a of army(s,1))a.rage=Math.min(100,a.rage+14)
          notes.push('魏军怒气 +14');break
        case 5:strike(t,218);t.next+=35;notes.push(t.name+'行动推迟');break
      }
      if(ult)switch(actor){
        case 0:{
          strike(t,416,'突袭')
          const v=weak(army(s,1))
          if(v){strike(v,189,'追击');notes.push('追击'+v.name)}
          break
        }
        case 1:{
          const execute=t.hp<=t.max/2
          strike(t,execute?840:420,execute?'斩杀':'重斩')
          if(execute)notes.push('半血斩杀 ×2')
          break
        }
        case 2:for(const v of group)strike(v,v===t?370:247,'火攻','fire');break
        case 3:strike(t,469,'破晓');break
        case 4:for(const v of group)strike(v,176,'号令');break
        case 5:strike(t,375);t.next+=60;notes.push('行动推迟');break
      }
      const name=kits[actor][choice][0]
      emit((interrupt?'插招 · ':'')+u.name+' · '+name,
        (fx.length>1?'合计':t.name)+' 损兵 '+fx.reduce((n,f)=>n+f.loss,0)+(notes.length?' · '+[...new Set(notes)].join('，'):''),
        fx,actor,ult)
      finish()
    }
    return events
  }
  return {create,play,army,total,ai,queue,orders,kits,intent,phases,counter,copy,roster,legionSkills}
})()
