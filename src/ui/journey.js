import {chapters,story,tower,seals,chapterById,cleared,unlocked,relicText,worn} from '../core/systems/journey-data'
import {journeyRoster,recommended,journeyLimit} from '../core/systems/journey'
import {terrainFor} from '../core/systems/battle-strategy'
import './journey.css'

const title=c=>c.floor?'第 '+c.floor+' 层 · '+c.name:'第'+['一','二','三'][story.indexOf(c)]+'回 · '+c.name
const nextStage=s=>chapterById(s.journey?.active?.targetId)||chapters.find(c=>!cleared(s,c.id))||chapters.at(-1)
export function journeyEntry(s){
  const c=nextStage(s)
  return `<button class="quest-link" data-journey-open><strong>单人征途</strong><span>${s.journey?.active?'继续 · ':cleared(s,c.id)?'全通 · ':c.floor?'试炼塔 · ':''}${title(c)}　›</span></button>`
}
const marks={
  guard:'M16 3L27 8V16Q26 24 16 29Q6 24 5 16V8Z M16 8V24M9 13H23',
  attack:'M5 8H27V23H5Z M10 8L13 3H19L22 8 M10 13H22M16 13V23 M11 18H21 M7 27H25',
  opening:'M12 6Q16 0 20 6 M7 22Q10 18 9 12Q16 1 23 12Q22 18 25 22Z M11 26H21M16 22V29 M10 16H22',
  finisher:'M16 3L28 16L16 29L4 16Z M16 10L22 16L16 22L10 16Z',
  rage:'M16 29C-4 18 19 9 14 3Q32 15 21 26 M16 28Q10 21 18 15Q23 23 16 28',
  ultimate:'M16 28L3 11Q16 -1 29 11Z M16 26V7 M16 26L9 8 M16 26L23 8'
}
const treasure=r=>`<span class="q-mark"><svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="${marks[r.stat]}"/></svg></span><span><b>${r.name}</b><small>${relicText(r)}</small></span>`
const btn=(op,text,value='',style='',disabled=false)=>`<button data-quest="${op}" value="${value}" class="${style}" ${disabled?'disabled':''}>${text}</button>`
const opt=(key,text,on)=>`<option value="${key}" ${on?'selected':''}>${text}</option>`

export function installJourney(g,b,transact,refresh,openGrid,recruit){
  const dialog=document.createElement('dialog'),s=g.state
  dialog.id='journey';dialog.setAttribute('aria-label','单人征途')
  document.body.append(dialog)
  let mode,c,team,army,formation,hero,report,busy=false,message='',focusItem
  const run=()=>s.journey||{}
  const pick=id=>s.owned.includes(id)?g.heroes[id].name+' '+g.heroRecord(id).level+'级':g.heroes[id].name+' · 援'
  const limit=()=>journeyLimit(g,c,team)
  const recommend=()=>{({army,formation}=recommended(g,b,c,team))}
  function stage(target,preferResult=false){
    c=target;mode=c.floor?'tower':'story';message=''
    const prior=run().reports?.[c.id]
    report=!!prior&&(preferResult||cleared(s,c.id))
    const ids=prior?.team.map(h=>h.index)
    if(ids?.every(i=>journeyRoster(g).includes(i))){
      team=ids
      if(b.total(prior.army)===limit()){army={...prior.army};formation=prior.formation;return}
    }
    recommend()
  }
  function gallery(){
    const list=chapters.filter(x=>cleared(s,x.id))
    if(!list.length)return '<p>完成主线第一回，找回粮车上的铜雀铃。</p>'+btn('stage','前往第一回',story[0].id,'primary')
    const selected=worn(s,hero)
    const choose=s.owned.length?`<div class="q-row"><select aria-label="佩戴武将" id="q-hero">${g.orderedOfficers().map(i=>opt(i,pick(i),i===hero)).join('')}</select>
      ${selected?btn('remove','卸下'+selected.name):'<b>未佩戴</b>'}</div>`:btn('recruit','招募武将后佩戴','','primary')
    return choose+`<p>每位自有武将可佩戴一件。换装从下一场九宫出征、周战役、野战或征途起生效。效果只作用于佩戴者和他的亲卫。</p>`+
      list.sort((a,b)=>Number(b.id===focusItem)-Number(a.id===focusItem)).map(x=>{
        const owner=s.owned.find(i=>run().wear?.[i]===x.id),mine=owner!==undefined&&owner===hero
        return `<div class="q-row q-loot ${x.id===focusItem?'featured':''}">${treasure(x.loot)}
          <div>${btn('wear',mine?'已佩戴':owner===undefined?'佩戴':'转给'+g.heroes[hero].name,x.id,'',mine||!s.owned.length)}
          ${owner!==undefined&&!mine?'<small>现属'+g.heroes[owner].name+'</small>':''}</div></div>`
      }).join('')+btn('stage','返回'+title(c),c.id,'q-wide')
  }
  function route(){
    const isTower=mode==='tower',list=isTower?tower:story
    return `<div class="q-path ${isTower?'levels':''}">${list.map(x=>btn('stage',(isTower?x.floor:x.name)+(cleared(s,x.id)?' ✓':''),x.id,x===c?'chosen':'')).join('')}</div>`
  }
  function debrief(last){
    const next=chapters[chapters.indexOf(c)+1],win=last.outcome==='win',open=cleared(s,c.id)
    return `<section class="q-verse"><b>${title(c)} · ${b.outcomes[last.outcome]}</b>
      <p>${win?c.ending:'余部已撤回，城中未扣兵。'+last.practice.scouting}</p>
      我损 ${last.count-last.player} 人 · 敌余 ${last.enemy} 人${open?' · 最佳战损 '+run().won[c.id]+' 人':''}</section>
      ${last.rounds.filter(r=>r.water?.tower).map(r=>`<p>${r.field} · ${r.water.crew}</p>`).join('')}
      ${open?`<div class="q-row q-loot">${treasure(c.loot)}${btn('item','查看装备',c.id)}</div>`:''}
      ${last.journey.first?`<p>首胜 · 精英券 +${last.loot.elite}　${last.awards.map(h=>h.name+' +'+h.xp+' 战功').join('　')}</p>`:''}
      ${team.filter(i=>s.owned.includes(i)&&g.officerGrowth(i).ready).map(i=>btn('promote',g.heroes[i].name+'晋级',i)).join('')}
      <div class="q-row">${btn('watch','战报回放')}${btn('again','调整再战')}</div>
      ${open&&next?btn('stage','继续 · '+title(next),next.id,'primary q-wide'):open?'<p>全塔通关。可重打任意一层，刷新最低战损。</p>':''}`
  }
  function prep(){
    const plan=seals[c.seal],cap=limit(),roster=journeyRoster(g)
    const squads=g.expeditionTeams()
    const enemy=c.foes?.map(a=>g.heroes.find(h=>h.asset===a).name).join('、')||c.enemy
    const portraits=c.foes?.map(a=>'<img alt="" src="./assets/heroes/'+a+'.jpg">').join('')||''
    const hint=plan?`${plan.name} · ${plan.goal}，否则第二轮敌军增伤 ${plan.percent}%。`:c.hint
    return `${c.intro?'<div class="q-verse">'+c.intro+'</div>':''}
      <div class="q-enemy"><span class="q-guards">${portraits}</span><b>${enemy} · ${b.formations[c.formation].name}</b>　${c.soldiers.reduce((a,b)=>a+b,0)} 人
      <small>${terrainFor(c).name} · ${terrainFor(c).note}${c.power?' · 守军增伤 '+c.power+'%':''}${c.level?' · 敌将 '+c.level+' 级':''}</small>${hint}</div>
      <div class="q-row"><b>出阵三将</b>${squads.some(Boolean)?`<select id="q-squad" aria-label="套用出征队伍"><option value="">套用出征队伍</option>${squads.map((ids,i)=>ids?opt(i,'队伍 '+(i+1)+' · '+ids.map(id=>g.heroes[id].name).join(' ')):'' ).join('')}</select>`:'<small>援将补位，不入名册、不领战功</small>'}</div>
      <div class="q-party">${team.map((id,i)=>`<label>
        <img alt="" src="./assets/heroes/${g.heroes[id].asset}.jpg"><small>${i?'副将':'主将'} · ${worn(s,id)?.name||(!s.owned.includes(id)?'援军':'无宝物')}</small>
        <select aria-label="第${i+1}位武将" data-q-seat="${i}">${roster.map(n=>opt(n,pick(n),n===id)).join('')}</select></label>`).join('')}</div>
      <div class="q-row"><select id="q-form" aria-label="阵型">${Object.entries(b.formations).map(([k,v])=>opt(k,v.name+(v.beats===c.formation?' · 克敌':b.formations[c.formation].beats===k?' · 受克':''),k===formation)).join('')}</select>
      ${btn('preset','推荐兵阵')}</div>
      <div class="q-army">${b.unitIds.map(k=>`<label>${b.unitTypes[k].name}<input type="number" min="0" max="${cap}" inputmode="numeric" data-q-unit="${k}" value="${army[k]}"></label>`).join('')}</div>
      <div class="q-row"><span id="q-limit">借兵 ${b.total(army)} / ${cap}</span><small>${cap<c.limit?'统兵上限 '+cap+' · 本层可借 '+c.limit:'不扣库存 · 每轮存档'}</small></div>
      ${!cleared(s,c.id)?`<div class="q-row q-loot">${treasure(c.loot)}<small>首胜 · 精英券 ×${c.floor&&c.floor%3===0?2:1}</small></div>`:''}
      <div class="q-row q-submit">${btn('start','九宫出战','','primary',b.total(army)!==cap)}${run().reports?.[c.id]?btn('result','战报'):''}</div>`
  }
  function render(reset=false){
    const active=run().active,last=run().reports?.[c.id],items=chapters.filter(x=>cleared(s,x.id)).length
    const volume=mode==='items'?null:mode==='tower'?tower:story
    let body
    if(hero!==undefined&&!s.owned.includes(hero))hero=s.owned[0]
    if(!volume)body=gallery()
    else if(active)body=`<div class="q-verse"><b>${title(chapterById(active.targetId))} · 第 ${active.rounds.length+1} 回合</b>
      <p>我军 ${active.player} 人 · 敌军 ${active.enemy} 人</p>进度已保存，结束此战后可挑战其他关卡。</div>
      <div class="q-row">${btn('resume','继续指挥','','primary')}${btn('finish','托管剩余回合')}</div>`
    else if(!unlocked(s,c)){
      const prior=chapters[chapters.indexOf(c)-1]
      body=route()+`<div class="q-verse">先通关「${title(prior)}」开启此处。</div><div class="q-row q-loot">${treasure(c.loot)}<small>首胜掉落</small></div>`+btn('stage','前往当前进度',nextStage(s).id,'primary q-wide')
    }else body=route()+(last&&report?debrief(last):prep())
    const head=volume?(mode==='tower'?'试炼塔':'青川烽火')+'　'+volume.filter(x=>cleared(s,x.id)).length+' / '+volume.length:'宝物藏阁　'+items+' / '+chapters.length
    dialog.innerHTML=`<header><div><small>${head}</small><h2>${volume?title(c):'武将装备'}</h2></div>${btn('close','关闭')}</header>
      <nav>${[['story','主线'],['tower','试炼塔'],['items','宝物 · '+items]].map(([key,name])=>btn('tab',name,key,key===mode?'chosen':'')).join('')}</nav>
      <div class="q-content">${body}</div><div role="status"></div>`
    dialog.querySelector('header').style.backgroundImage='linear-gradient(90deg,#122727 3%,#112822b5 51%,#20181024),url("./assets/effects/'+c.art+'.webp")'
    dialog.querySelector('[role=status]').textContent=message
    if(reset)dialog.scrollTop=0
  }
  function visit(m){
    const serial=m.journey.serial,id=m.targetId
    const current=()=>m.outcome?m:[run().active,run().reports?.[id]].find(r=>r?.journey.serial===serial)
    const send=cmd=>transact(async()=>{
      const live=current()
      if(live&&!live.outcome&&live.rounds.length+1===cmd.round)await g.journeyOrder(cmd)
      refresh()
      return current()
    })
    openGrid(m,send,current,()=>{stage(chapterById(id),true);render(true)})
  }
  dialog.oninput=e=>{
    const k=e.target.dataset.qUnit
    if(!k||busy)return
    army[k]=Math.min(limit(),Math.max(0,Math.trunc(Number(e.target.value)||0)))
    const total=b.total(army)
    dialog.querySelector('#q-limit').textContent='借兵 '+total+' / '+limit()
    dialog.querySelector('[data-quest=start]').disabled=total!==limit()
  }
  dialog.onchange=e=>{
    const el=e.target
    if(busy)return
    if(el.dataset.qUnit){el.value=army[el.dataset.qUnit];return}
    if(el.id==='q-hero'){hero=+el.value;message=''}
    if(el.id==='q-form')formation=el.value
    if(el.id==='q-squad'&&el.value!=='')team=g.expeditionTeams()[+el.value]
    if(el.dataset.qSeat!==undefined){
      const seat=+el.dataset.qSeat,other=team.indexOf(+el.value)
      if(other>=0)team[other]=team[seat]
      team[seat]=+el.value
    }
    if(b.total(army)!==limit()&&el.id!=='q-form')recommend()
    render()
  }
  dialog.onclick=async e=>{
    const button=e.target.closest('[data-quest]')
    if(!button||busy)return
    const op=button.dataset.quest,key=button.value
    const active=run().active
    message=''
    if(op==='close'){dialog.close();return}
    if(op==='recruit'){dialog.close();recruit();return}
    if(op==='resume'&&active)return visit(active)
    if(op==='watch'&&run().reports?.[c.id])return visit(run().reports[c.id])
    if(op==='tab'){
      if(key==='items'){mode=key;focusItem=null}
      else{
        const list=key==='tower'?tower:story
        stage(list.find(x=>!cleared(s,x.id))||list.at(-1))
      }
    }
    if(op==='item'){mode='items';focusItem=key;hero=team.find(i=>s.owned.includes(i))??s.owned[0]}
    if(op==='stage')stage(chapterById(key))
    if(op==='result')report=true
    if(op==='again')report=false
    if(op==='preset')recommend()
    if(['wear','remove','start','finish','promote'].includes(op)){
      busy=true;button.disabled=true
      try{
        message=await transact(()=>{
          if(op==='start')return g.startJourney(c.id,formation,army,team)
          if(op==='finish'&&active)return g.journeyOrder({start:active.start,serial:active.journey.serial,round:active.rounds.length+1,finish:true})
          if(op==='promote')return g.develop(+key,'level')
          if(op==='wear'||op==='remove')return g.wearRelic(hero,op==='remove'?null:key)
        })||'进度有变化，请核对编队。'
        refresh()
        if(op==='finish'&&active)stage(chapterById(active.targetId),true)
        if(op==='promote'&&limit()!==b.total(army))recommend()
      }catch{message='未确认结果，请重新打开征途核对。'}
      finally{busy=false}
      if(op==='start'&&run().active&&dialog.open){message='';render();visit(run().active);return}
    }
    render(!['preset','wear','remove','promote'].includes(op))
  }
  return index=>{
    team=g.expeditionTeams().find(Boolean)||journeyRoster(g).slice(0,3)
    hero=index??team.find(i=>s.owned.includes(i))??s.owned[0]
    focusItem=null
    stage(nextStage(s))
    if(index!==undefined)mode='items'
    render(true);dialog.showModal()
  }
}
