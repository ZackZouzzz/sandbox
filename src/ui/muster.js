export function lossNote(r){
  const c=r.casualties
  if(!c)return ''
  return `<p class="hint">轻伤 ${c.light}（60 秒归队） · 重伤 ${c.heavy}（军营医馆） · 阵亡 ${c.dead}（需补征）${r.ration?' · 行粮 −'+r.ration:''}</p>`
}
export function mobilizationPanel(g,b,media,pane){
  const s=g.state,name=k=>b.unitTypes[k].name
  let amount=null,source=''
  const btn=(op,label,disabled=false,alt=true)=>`<button class="btn ${alt?'secondary':''}" data-muster="${op}" ${disabled?'disabled':''}>${label}</button>`
  function notice(){
    if(!b.large)return `<section class="section"><h2 class="section-title">新军制 · 三将统兵</h2><p>每将可领 1,000 至 5,000 人。旧兵与在训人数 ×100，库存粮木石 ×10。保留武将、领地和战报。切换后使用新版多人战场，无法撤回。</p>${btn('mobilize',s.mission||s.hunt?.active?'归营后可切换':'启用万人军制',!!(s.mission||s.hunt?.active))}</section>`
    const wounded=b.total(s.ward.heavy)+s.ward.light.reduce((n,j)=>n+b.total(j.army),0)
    return btn('camp','军营 · 征兵与医馆　'+s.wallet.troops+' / '+g.troopCap()+(wounded?'　伤兵 '+wounded:''))
  }
  function quote(k){
    const spec=g.quote(k,amount??undefined),n=spec.amount
    const reason=!Number.isSafeInteger(n)||n<1?'请填写正整数':n>spec.limit?'单批最多 '+spec.limit:
      n>g.freeBeds()?'驻军空位不足':s.jobs.camp&&1+s.reserves.length>=spec.slots?'队列已满':!g.canAfford(spec.cost)?'资源不足':''
    return `<p class="hint">${Object.entries(spec.cost).map(([key,v])=>g.resources[key][0]+' '+v).join(' · ')}　需 ${spec.seconds} 秒${spec.accelerated?' · 新兵速训':''}</p>`+
      btn('train',reason||'征募'+name(k)+' × '+n,!!reason,false)
  }
  function render(k){
    const spec=g.quote(k),max=Math.min(spec.limit,g.freeBeds()),now=g.clockNow()
    const jobs=[s.jobs.camp,...s.reserves].filter(Boolean)
    const plan=g.restorePlan(),heavy=b.total(s.ward.heavy),cost=g.healCost()
    const seconds=j=>Math.max(0,Math.ceil((j.end-now)/1000))
    const text=army=>b.unitIds.filter(u=>army[u]).map(u=>name(u)+' '+army[u]).join(' · ')
    const others=b.unitIds.filter(x=>x!==k&&s.units[x])
    if(!others.includes(source))source=others[0]
    return `<section class="section" id="levy"><h2 class="section-title">征募 · 可用空位 ${g.freeBeds()}</h2>
    <div class="training-options">${b.unitIds.map(x=>`<button class="battle-choice" data-training="${x}" id="train-${x}" aria-pressed="${k===x}">${media.image(media.units[x],b.unitTypes[x].short,'unit-art')}<strong>${name(x)}</strong><small>在册 ${s.units[x]}</small></button>`).join('')}</div>
    <p class="hint">每批上限 ${spec.limit} · 长矛兵基准 ${spec.speed} 人/分</p>
    <div class="levy-row"><input id="levy-size" aria-label="征兵人数" type="number" min="1" max="${max}" inputmode="numeric" value="${amount??spec.amount}">${[100,500,1000].map(n=>btn(String(n),n,n>max)).join('')}${btn('max','最大',!max)}</div>
    <div class="levy-adjust">${btn('less','−100')}${btn('more','+100')}</div>
    <div id="levy-price">${quote(k)}</div>
    <h2 class="section-title">训练队列　${jobs.length} / ${spec.slots}</h2>
    ${jobs.map((j,i)=>`<p>${i+1} · ${name(j.unit||'spear')} × ${j.amount}　${seconds(j)?seconds(j)+' 秒后完成':'可入伍'}</p>`).join('')||'<p class="hint">按顺序训练，离线继续。伤兵和在训士兵预留空位。</p>'}
    ${jobs.length?btn('collect','点兵入伍',!!seconds(jobs[0]),false):''}
    ${plan.length?'<p class="hint">'+(s.preparation?'备战草案':'上次出征')+'缺口 · '+plan.map(j=>name(j.unit)+' '+j.amount).join('、')+'</p>'+btn('refill','一键补兵 · 按可用队列征募',jobs.length>=spec.slots||!max):''}
    <h2 class="section-title">随军医馆 · 重伤 ${heavy}</h2>
    ${s.ward.light.map(j=>`<p class="hint">轻伤 · ${text(j.army)}　${seconds(j)} 秒后自动归队</p>`).join('')}
    ${heavy?'<p>'+text(s.ward.heavy)+'</p>'+btn('heal','救治全部 · 粮 '+cost.food+' 木 '+cost.wood,!g.canAfford(cost)):'<p class="hint">无重伤将士</p>'}
    ${others.length?`<h2 class="section-title">兵种改编</h2><p class="hint">沿用上方人数与资源价格，立即转入目标兵种，在途不可改编。</p>
    <select id="levy-source" aria-label="原兵种">${others.map(x=>`<option value="${x}" ${source===x?'selected':''}>${name(x)} · ${s.units[x]}</option>`).join('')}</select>${btn('retrain','改编为'+name(k),!!(s.mission||s.hunt?.active))}`:''}
    </section>`
  }
  function input(el,k){
    if(el.id==='levy-source')source=el.value
    if(el.id==='levy-size'){
      amount=Number.isSafeInteger(el.valueAsNumber)?Math.max(0,Math.min(100000,el.valueAsNumber)):0
      pane.querySelector('#levy-price').innerHTML=quote(k)
    }
  }
  async function act(op,k){
    if(op==='mobilize'){
      if(!confirm('确认永久切换新军制？旧版客户端无法使用新军制，请在新版网页游玩。'))return ''
      const message=await g.mobilize()
      if(g.state.armyVersion===2)location.reload()
      return message
    }
    if(op==='heal')return g.heal()
    if(op==='refill')return g.refill()
    if(op==='collect')return s.jobs.camp&&g.clockNow()>=s.jobs.camp.end?g.work('camp',g.clockNow(),s.jobs.camp.unit||'spear'):''
    if(op==='train'||op==='retrain'){
      const n=amount??g.quote(k).amount
      return op==='train'?g.enqueue(k,n):g.retrain(source,k,n)
    }
    const limit=Math.min(g.freeBeds(),g.quote(k).limit)
    if(op==='less'||op==='more')amount=Math.max(1,Math.min(limit,(amount??g.quote(k).amount)+(op==='less'?-100:100)))
    else amount=op==='max'?limit:Number(op)
    return null
  }
  return {render,notice,input,act}
}
