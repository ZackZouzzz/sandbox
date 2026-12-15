import {artInfo,teamBonds} from '../core/systems/grid-skills'
import {assignGuards,gridDraft,generals,shapes,bonusText,troops,count,remaining,issue,layouts,muster} from '../core/systems/grid-army'
import {practicePresets,positions} from '../core/systems/practice'
import {gridBoard} from './grid-board'
import css from './grid.css?raw'

const options=(list,key)=>list.map(([id,label])=>'<option value="'+id+'" '+(id===key?'selected':'')+'>'+label+'</option>').join('')
const action=(id,label,on=false)=>'<button data-action="'+id+'" aria-pressed="'+on+'">'+label+'</button>'
const sizes=n=>Array.from({length:n},(_,i)=>[5*i,5*i+' 人'])
const order=d=>d.slots??layouts[d.layout].slots

// The only input from the campaign is a copy of saved IDs and levels.
function editor(panel,teams,drafts,apply,inProgress){
  let side=0,chosen=null
  const working=structuredClone(drafts)
  const body=panel.querySelector('.editor-body')
  function render(){
    const d=working[side],left=remaining(d),total=count(d.army),slots=order(d)
    const problems=working.map(issue)
    const units=problems[side]?[]:muster(d)
    const imports=teams.map((team,i)=>team?[i,'第 '+(i+1)+' 队 · '+team.map(h=>generals[h.key].name).join(' ')]:null).filter(Boolean)
    const bonds=teamBonds(d)
    body.innerHTML='<div class="switch">'+working.map((v,i)=>action('side-'+i,(i?'敌军':'我军')+' · '+count(v.army)+'人'+(problems[i]?' !':''),side===i)).join('')+'</div>'+
      (imports.length?'<select id="import" aria-label="套用出征队">'+options([['','套用出征队与实际等级'],...imports],'')+'</select>':'')+
      '<p>双方各借 15 至 100 人，不消耗库存。换将或调总兵力会重分亲卫，余兵独立成队。</p>'+
      '<div class="quick">'+Object.entries(practicePresets).map(([k,v])=>action('army-'+k,v.name)).join('')+action('guards','分亲卫')+'</div>'+
      '<div class="army">'+Object.entries(troops).map(([k,name])=>'<label>'+name+'<select id="army-'+k+'">'+options(sizes(1+(100-total+d.army[k])/5),d.army[k])+'</select><small>独立 '+left[k]+'</small></label>').join('')+'</div>'+
      '<div class="bonds">'+(bonds.map(b=>b.name+' · '+b.text+(b.active?'':'（缺少对应兵种）')).join('　')||'主将与副将可激活羁绊 · 试试赵云与关羽')+'</div>'+
      '<p>演武等级决定技能解锁。适配亲卫 +15%，被动触发再 +25%。</p>'+
      d.team.map((key,i)=>{
        const v=generals[key],g=d.guards[i],art=artInfo(v),level=d.levels[i]
        return '<article><img alt="" src="./assets/heroes/'+key+'.jpg"><select aria-label="'+positions[i]+'" id="hero-'+i+'">'+options(Object.values(generals).map(h=>[h.key,h.faction+' · '+h.name]),key)+'</select>'+
          '<select aria-label="'+positions[i]+'亲卫" id="type-'+i+'">'+options(Object.entries(troops),g.type)+'</select>'+
          '<select aria-label="'+positions[i]+'亲卫数量" id="size-'+i+'">'+options(sizes(6).slice(g.size?1:0),g.size)+'</select>'+
          '<div class="skill-list"><select aria-label="'+positions[i]+'演武等级" id="level-'+i+'">'+options(Array.from({length:10},(_,n)=>[n+1,n+1+'级']),level)+'</select>'+
          '<small><b>'+v.skill+'</b> · '+shapes[v.shape]+' · <em class="'+(v.affinity===g.type?'fit':'')+'">宜'+troops[v.affinity]+'</em><br>'+
          '<span class="'+(level<3?'locked':'')+'">3级 '+v.passive+' · '+bonusText[v.bonus]+'</span></small></div>'+
          '<small class="'+(level<5?'locked':'')+'">5级 <b>'+v.ultimate+'</b> · '+art.power+' 伤害 · '+art.text+'</small></article>'
      }).join('')+
      '<div class="quick">'+layouts.map((l,i)=>action('layout-'+i,l.name,!d.slots&&d.layout===i)).join('')+'</div>'+
      (!units.length?'':'<p>上方为前排，点两格交换阵位</p><div class="mini">'+Array.from({length:9},(_,p)=>{
        const u=units[slots.indexOf(p)]
        return action('pos-'+p,u?.max?u.name+' '+u.max:'◇',chosen===p)
      }).join('')+'</div>')
    panel.querySelector('.warning').textContent=problems.map((v,i)=>v?(i?'敌军':'我军')+v:'').filter(Boolean).join('　')||(inProgress?'确认后将重新开局':'')
    panel.querySelector('[data-action=apply]').disabled=problems.some(Boolean)
  }
  panel.onchange=e=>{
    const el=e.target,[kind,k]=el.id.split('-'),d=working[side],value=el.value
    if(kind==='import'&&value!==''){
      d.team=teams[+value].map(h=>h.key)
      d.levels=teams[+value].map(h=>h.level)
    }
    if(kind==='level')d.levels[k]=+value
    if(kind==='hero'){
      const other=d.team.indexOf(value)
      if(other>=0){
        d.team[other]=d.team[k]
        const level=d.levels[k];d.levels[k]=d.levels[other];d.levels[other]=level
      }
      d.team[k]=value
    }
    if(kind==='army')d.army[k]=+value
    if(kind==='type')d.guards[k].type=value
    if(kind==='size')d.guards[k].size=+value
    if(['import','hero','army'].includes(kind))assignGuards(d)
    chosen=null;render()
    body.querySelector('#'+el.id)?.focus({preventScroll:true})
  }
  panel.onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn||btn.disabled)return
    const [kind,k]=btn.dataset.action.split('-'),d=working[side]
    if(kind==='back'||kind==='apply'){
      if(kind==='apply')apply(working)
      panel.close();return
    }
    if(kind==='side')side=+k
    if(kind==='army'){d.army={...practicePresets[k].army};assignGuards(d)}
    if(kind==='guards')assignGuards(d)
    if(kind==='layout'){d.layout=+k;delete d.slots}
    if(kind==='pos'){
      const p=+k
      if(chosen===null){chosen=p;render();return}
      if(p!==chosen)d.slots=order(d).map(v=>v===chosen?p:v===p?chosen:v)
    }
    chosen=null;render()
  }
  render();panel.showModal();panel.scrollTop=0
}

export function initGridPractice(campaign=false){
  const modal=document.createElement('dialog')
  modal.setAttribute('aria-label',campaign?'九宫出征':'九宫演武')
  modal.style.cssText='width:100vw;height:100dvh;max-width:none!important;max-height:none!important;inset:0;border-radius:0;border:none;padding:0;margin:0;background:#0a1917;color:#fff2cf;overscroll-behavior:contain'
  const shadow=document.createElement('div').attachShadow({mode:'open'})
  modal.append(shadow.host)
  shadow.innerHTML='<style>'+css+'</style><main class="grid-play"><header><button id="leave">‹ 返回</button><h2>九宫演武</h2><button id="edit">双方编队</button><button id="speed" aria-label="播放速度">1×</button><button id="help">玩法</button></header><section id="gridScene"></section></main>'+
    '<dialog id="editor"><div class="inside"><div class="dialoghead"><h2>演武 · 点将配兵</h2><button data-action="back">取消</button></div><div class="editor-body"></div></div><footer><span role="status" class="warning"></span><button class="primary" data-action="apply">确认布阵</button></footer></dialog>'
  const $=id=>shadow.getElementById(id)
  let drafts=[gridDraft(0),gridDraft(1)],board,previous,speed=1,raf,last
  function edit(){
    const teams=globalThis.Sanguo.expeditionTeams().map(ids=>ids?.map(id=>({key:globalThis.Sanguo.heroes[id].asset,level:globalThis.Sanguo.heroRecord(id).level})))
    editor($('editor'),teams,board.drafts(),reset,!board.initial())
  }
  function reset(next,session){
    drafts=next
    const root=document.createElement('section')
    root.id='gridScene'
    $('gridScene').replaceWith(root)
    board=gridBoard(root,drafts,previous,r=>{previous=r},edit,session)
    board.render()
  }
  const running=()=>modal.open&&!document.hidden&&!$('editor').open&&board.active()
  function resume(){
    if(raf!=null||!running())return
    last=performance.now()
    raf=requestAnimationFrame(tick)
  }
  function tick(now){
    raf=null
    if(!running())return
    board.tick(Math.max(0,Math.min(70,now-last))*speed)
    last=now
    if(running())raf=requestAnimationFrame(tick)
  }
  function open(sides){
    if(modal.open)return
    document.body.append(modal)
    if(sides)reset([gridDraft(0,sides.ally),gridDraft(1,sides.enemy)])
    else if(!board)reset(drafts)
    modal.showModal()
    resume()
  }
  $('leave').onclick=()=>modal.close()
  $('edit').onclick=edit
  $('help').onclick=()=>board.show('help')
  $('speed').onclick=()=>{speed=speed%3+1;$('speed').textContent=speed+'×'}
  let refresh,afterClose
  modal.onclose=()=>{
    if(modal.open)return
    cancelAnimationFrame(raf);clearInterval(refresh);raf=null
    modal.remove()
    afterClose?.();afterClose=null
  }
  shadow.addEventListener('click',resume)
  shadow.addEventListener('close',resume,true)
  document.addEventListener('visibilitychange',resume)
  if(campaign){
    $('edit').textContent='军情'
    $('edit').onclick=()=>board.show('intel')
    return (report,send,current,onExit,aid)=>{
      if(modal.open)return
      afterClose=onExit
      const session={report,send,current,close:()=>modal.close(),resume,alive:()=>modal.open&&board===instance}
      if(aid){
        session.canAid=aid.available
        session.reinforce=()=>{afterClose=aid.open;modal.close()}
      }
      shadow.querySelector('header h2').textContent=report.defense?(report.outcome?'守城战报':'九宫守城'):report.outcome?'九宫战报':(report.weekly||report.journey)?report.practice.name:'九宫出征'
      document.body.append(modal)
      reset(null,session)
      const instance=board
      modal.showModal()
      if(report.outcome)board.show('result')
      if(!report.outcome||!report.awards&&!report.weekly&&!report.wild)refresh=setInterval(()=>instance.syncResult(),800)
      resume()
    }
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-open-grid]'))open()})
  if(new URLSearchParams(location.search).get('practice')==='grid')queueMicrotask(()=>open())
  return open
}
