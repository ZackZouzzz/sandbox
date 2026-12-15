import './field-desk.css'
const title=m=>m.slot>=0?'队伍 '+(m.slot+1):'先遣队'
const palette=['#ffd68a','#86e0cf','#eca7a1','#a6c7ff','#d7aff7']
const ink=m=>palette[m.slot]||palette[0]
const phaseName={defend:'守城',alert:'烽火',settling:'整军',march:'行军',fight:'交战',return:'回营',done:'归营',post:'驻防',aid:'增援',wait:'待命',meet:'会师'}
export function fieldNote(r){
  const parts=[]
  if(r.guards)parts.push('同区驻防 · '+r.guards.slots.map(i=>i+1).join('、')+' 队支援 +'+r.guards.percent+'%')
  if(r.defense){
    parts.push('守城 · '+r.opponent.name+' '+r.opponent.troops+' 人 · '+r.defense.hint)
    for(const a of [r.aid,r.flank].filter(Boolean)){
      parts.push(title(a)+' · '+(a.postSerial?'副守':'援军')+' '+a.team[0].name+' '+a.count+' 人'+(a.joinedRound?' · 第 '+a.joinedRound+' 回合参战':r.outcome?' · 未赶上交战，无战功':' · 到场后独立指挥'))
    }
  }else if(r.grid?.relief){
    const a=r.aid
    parts.push(title(a)+' · '+a.team[0].name+'率 '+a.count+' 人'+(a.joinedRound?' · 第 '+a.joinedRound+' 回合会师':
      r.outcome?' · 战斗结束前未赶到，原队归营，无战功':'增援 · 抵达后分队下令，合击出战'))
  }else if(r.aid)parts.push(title(r.aid)+' · '+r.aid.team[0].name+'率 '+r.aid.count+' 人增援 +'+r.aid.percent+'%（行粮 −'+r.aid.ration+'）')
  return parts.length?'<p class="field-note">'+parts.join('<br>')+'</p>':''
}
export function fieldDesk(g,b,map,project,theatreBounds){
  const s=g.state,f=g.field,layers=[map]
  function rows(now){
    const result=[]
    for(const m of f.attacks()){
      const p=b.progress(m,now)
      const phase=m.defense&&!m.outcome?'defend':m.frontArrival<=now&&now<m.arrive?'meet':m.grid&&!m.outcome&&!m.rounds.length&&p.phase==='fight'?'wait':p.phase
      if(m.frontArrival&&now<m.arrive)p.fraction=Math.min(1,(now-m.start)/(m.frontArrival-m.start))
      result.push({m,...p,phase,until:phase==='march'||phase==='meet'?m.arrive:phase==='return'?m.end:m.battleEnd})
      if(m.defense&&phase==='return'){result[result.length-1].fraction=1;result[result.length-1].phase='settling'}
      for(const a of [m.aid,m.flank].filter(Boolean)){
        const move=(!m.grid||!m.outcome)&&now<a.arrive
        result.push({m:a,owner:m.start,phase:move?'aid':a.postSerial&&phase==='return'?'settling':phase==='march'?'meet':phase,until:move?a.arrive:phase==='march'?m.arrive:phase==='return'?m.end:m.battleEnd,
          fraction:move?Math.max(0,(now-a.start)/(a.arrive-a.start)):phase==='return'&&!a.postSerial?p.fraction:1})
      }
    }
    for(const m of s.posts){
      const alert=f.defense.canMeet(m,now)
      result.push({m,phase:m.recall?'return':now<m.arrive?'march':alert?'alert':'post',until:m.recall?m.end:now<m.arrive?m.arrive:alert?m.raidAt:0,
        fraction:m.recall?Math.max(0,m.fraction*(m.end-now)/(m.end-m.recall)):Math.max(0,Math.min(1,(now-m.start)/(m.arrive-m.start)))})
    }
    return result.sort((a,b)=>a.m.slot-b.m.slot)
  }
  const tag=m=>m.kind==='post'?'p'+m.serial:m.kind==='aid'?'a'+m.serial:'m'+m.start
  const status=(row,now)=>phaseName[row.phase]+(row.until?' '+Math.max(0,Math.ceil((row.until-now)/1000))+'秒':'')
  function beacon(row,now){
    const m=row.m
    if(row.phase==='alert'){
      const raid=f.defense.threat(m.targetId)
      return '<div class="fort-alert"><div><b>'+raid.enemy+'来袭 · '+raid.troops+' 人</b><small>'+b.formations[raid.formation].name+' · '+raid.hint+'</small></div><button data-field-meet="'+m.serial+'">立即迎敌</button></div>'
    }
    if(m.defense&&!m.outcome)return '<div class="fort-alert"><div><b>'+m.opponent.name+' · 余 '+m.enemy+' 人</b><small>第 '+(m.rounds.length+1)+' 回合 · '+m.defense.hint+'</small></div><button data-field-fort="'+m.start+'">进入守城战</button></div>'
    if(row.phase==='post'&&m.raidAt&&f.defense.readyAt(m.targetId)>now)return '<small class="watch-delay">整防中 · '+new Date(m.raidAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})+' 再遇袭</small>'
    return ''
  }
  function desk(){
    if(!b.large)return ''
    const now=g.clockNow(),lines=rows(now),hunts=Object.values(s.hunt?.reservations||{})
    if(!lines.length&&!hunts.length)return ''
    return `<section class="field-desk"><header><strong>诸军调度　${lines.length+hunts.length} / 5</strong><span>城内可用 ${b.total(f.available())} 人</span></header>
    ${lines.map(row=>{
      const {m,owner}=row,post=m.kind==='post'
      const link=post?'data-field-post="'+m.serial+'"':'data-field-view="'+(owner??m.start)+'"'
      const extra=row.phase==='alert'?'驻防 · ':m.postSerial||post?'守 · ':m.kind==='aid'?'援 · ':''
      return `<div class="field-row" style="--flag:${ink(m)}">
      <button ${link}><b>${title(m)} · ${extra}${b.targets[m.targetId].name}</b><small>${m.team?.[0]?.name||'城防军'} · ${b.formations[m.formation].name} · ${m.grid||m.kind==='aid'?m.player??m.count:m.count} 人${m.percent?' · +'+m.percent+'%':''}</small></button>
      <span data-clock="${tag(m)}">${status(row,now)}</span>
      ${post&&!m.recall?`<button data-field-recall="${m.serial}">撤防</button>`:!m.kind&&f.freeSlot()>=0&&f.canAid(m,now)?`<button data-field-aid="${m.start}">增援</button>`:''}</div>${beacon(row,now)}`
    }).join('')}
    ${hunts.map(m=>`<button class="btn secondary" data-wild-open>${title(m)} · ${m.name} · ${m.count} 人　查看讨寇</button>`).join('')}
    ${lines.length+hunts.length>=5?'<p class="hint">五队均已调动，可撤防或等待归营。</p>':f.freeSlot()<0?'<button class="btn secondary" data-expedition="open">配置空闲三将 · 管理队伍</button>':'<button class="btn secondary" data-field-next>另派一队 · 选地布阵</button>'}</section>`
  }
  function paint(now,world,region){
    const visible=[],list=rows(now)
    const notice=document.getElementById('fort-news')
    if(notice){
      const current=list.find(r=>r.m.defense&&r.phase==='defend')||list.find(r=>r.phase==='alert')
      notice.hidden=!current
      if(current){
        const {m,until}=current
        const secs=Math.max(0,Math.ceil((until-now)/1000))
        const text=b.targets[m.targetId].name+' · '+(m.defense?'守城中　进入第 '+(m.rounds.length+1)+' 回合 ›':f.defense.threat(m.targetId).enemy+' '+secs+' 秒后到达　迎敌 ›')
        if(notice.textContent!==text)notice.textContent=text
        notice.dataset.watch=m.defense?'fort':'meet'
        notice.dataset.reference=String(m.defense?m.start:m.serial)
      }
    }
    for(const row of list){
      const t=b.targets[row.m.targetId],area=b.regions[t.region]
      const timer=document.querySelector('[data-clock="'+tag(row.m)+'"]')
      if(timer)timer.textContent=status(row,now)
      if(t.archived||(world?!area||region&&t.region!==region:area))continue
      const bounds=region?area?.bounds:theatreBounds
      const start=area?project(t.newsOrigin||area.origin,bounds):g.buildings.town.pos
      const end=area?project(t.geo,bounds):t.pos
      visible.push({...row,start,end})
    }
    const root=map.parentElement,rect=root.getBoundingClientRect(),w=rect.width||360,h=rect.height||320
    const occupied=visible.length?Array.from(root.querySelectorAll('.marker,.building-site,#world-origin,.map-title,.map-modes,.military-bubble'))
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
      .map(r=>[r.left-rect.left,r.top-rect.top,r.right-rect.left,r.bottom-rect.top]):[]
    for(let i=0;i<visible.length;i++){
      if(!layers[i]){
        const el=map.cloneNode(true);el.removeAttribute('id');map.after(el);layers.push(el)
      }
      const el=layers[i],{m,phase,fraction,start:[a,c],end:[x,y]}=visible[i]
      el.hidden=false;el.dataset.phase=phase;el.dataset.column=m.slot
      el.style.setProperty('--flag',ink(m))
      for(const line of el.querySelectorAll('line')){
        for(const [k,v] of Object.entries({x1:a,y1:c,x2:x,y2:y}))line.setAttribute(k,v)
      }
      const pin=el.querySelector('.army-pin')
      const px=(a+(x-a)*fraction)*w/100,py=(c+(y-c)*fraction)*h/100
      let score=Infinity,left=0,top=0
      // Keep the true position on the road. Move only its label around town names.
      for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){
        const l=Math.min(w-29,Math.max(29,px+dx*24)),t=Math.min(h-16,Math.max(16,py+dy*16-21))
        const cost=Math.hypot(l-px,t-py+14)+occupied.reduce((n,[x0,y0,x1,y1])=>
          n+Math.max(0,Math.min(l+28,x1)-Math.max(l-28,x0))*Math.max(0,Math.min(t+15,y1)-Math.max(t-15,y0)),0)
        if(cost<score){score=cost;left=l;top=t}
      }
      occupied.push([left-26,top-12,left+26,top+12])
      let stem=el.querySelector('.field-stem')
      if(!stem){stem=document.createElement('i');stem.className='field-stem';el.append(stem)}
      stem.style.cssText='left:'+px+'px;top:'+py+'px;width:'+Math.hypot(left-px,top-py)+'px;transform:rotate('+Math.atan2(top-py,left-px)+'rad)'
      pin.style.left=left+'px';pin.style.top=top+'px'
      pin.textContent=(m.slot>=0?m.slot+1:'先')+'·'+phaseName[phase]
    }
    for(let i=visible.length;i<layers.length;i++)layers[i].hidden=true
  }
  return {desk,paint,stamp:now=>rows(now).map(r=>tag(r.m)+r.phase+f.canAid(r.m,now)).join('/')}
}
