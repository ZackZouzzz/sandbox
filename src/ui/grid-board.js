import {roadResult} from '../core/systems/grain-road'
import {fieldNote} from './field-desk'
import {lossNote} from './muster'
import {relicText,seals} from '../core/systems/journey-data'
import {jointLines} from '../core/systems/joint-report'
import {frontField} from '../render/campaign-art'
import {campaignState,campaignTrace,reinforceState} from '../core/systems/grid-campaign'
import {fieldRound,gridFormations} from '../core/systems/grid-field'
import {effects,charged,artInfo} from '../core/systems/grid-skills'
import {Formation as G} from '../core/systems/grid'
import {troops,shapes,count,bonusText} from '../core/systems/grid-army'

export function gridBoard(root,drafts,previous,onResult,edit,session){
  let mission=session?.report,pending=false,error=''
  const target=mission?globalThis.SanguoBattle.reportTarget(mission):null
  const back=mission?.journey?'返回征途':mission?.weekly?'返回周战报':'返回沙盘'
  const $=id=>root.getRootNode().getElementById(id)
  const Theatre={reduced:matchMedia('(prefers-reduced-motion:reduce)'),cue:key=>globalThis.SanguoAudio?.effect(key)}
  const totals=mission?[mission.count,mission.opponent.troops]:drafts.map(d=>count(d.army))
  const portrait=u=>'./assets/heroes/'+u.key+'.jpg'
  root.innerHTML=`
    <div class="g-field">
      <div class="sky"><div id="g-own" class="force"></div><div id="g-round" class="round"></div><div id="g-foe" class="force foe"></div></div>
      <div id="g-siege" hidden></div>
      <div id="g-forces" hidden aria-label="切换指挥队伍"></div>
      <div class="g-theatre">
        <div class="g-half friendly"><div class="g-rows"></div><div class="g-board" id="g-a"></div></div>
        <div id="g-vs">陣</div>
        <div class="g-half hostile"><div class="g-rows"></div><div class="g-board" id="g-b"></div></div>
        <canvas id="g-fx"></canvas><div id="g-arts" hidden></div>
      </div>
      <div id="g-tip" aria-live="polite"></div>
    </div>
    <div class="bottom g-bottom">
      <div id="g-line"><button class="small" data-do="log">战况</button><div id="g-options"></div><button class="small" id="g-auto" data-do="auto"></button></div>
      <div id="g-control"><div id="g-text"></div><div id="g-cards"></div><button id="g-go" class="primary" data-do="go"></button></div>
    </div>
    <dialog id="g-panel"><div class="inside"><div class="dialoghead"><h2></h2><button data-do="close" aria-label="关闭">×</button></div><div id="g-body"></div></div></dialog>`
  if(target){
    const scene=mission.journey?mission.journey.art+'.webp':frontField(target)||({food:'chengdu-field.webp',stone:'quarry-field.webp'}[target.land]||'forest-field.webp')
    root.querySelector('.g-field').style.setProperty('--grid-scene','url("./assets/effects/'+scene+'")')
  }
  for(const r of root.querySelectorAll('.g-rows'))r.innerHTML='<span>前</span><span>中</span><span>后</span>'
  const panel=$('g-panel'),canvas=$('g-fx'),ctx=canvas.getContext('2d')
  let special,state,pick,aim,selected,undo,layout,start,trace,compare,frame,elapsed,landed,auto,paused,replay,index,view
  const sprites={},spells={}
  const clock=()=>globalThis.Sanguo?.clockNow?.()??Date.now()
  const groupName=id=>id>=21?(mission.aid.postSerial?'援军':'援二'):id>=14?(mission.aid?.postSerial?'副守':'援军'):id>=7?'敌军':mission?.defense?'驻军':'主力'
  const contingent=i=>i===3?mission.flank:i===2?mission.aid:mission
  const capacity=s=>totals[0]+(s.joinedRound?mission.aid.count:0)+(s.flankRound?mission.flank.count:0)
  const nextOrder=()=>G.forces(state).find(i=>i!==force&&G.strength(state,i)&&!draftsByForce[i]?.confirmed)
  let force=0,draftsByForce={}
  const visible=u=>u.side||(u.force||0)===force
  function loadSprite(u){
    if(sprites[u.id])return
    const path=u.i<3&&!u.npc?'figure-'+u.key:(u.side?'enemy':'ally')+'-'+u.key+'-poses'
    sprites[u.id]='./assets/effects/'+path+'.webp'
    if(u.spell){
      const sheet=new Image(),src='./assets/effects/spell-'+u.key+'.webp'
      sheet.onload=()=>{spells[u.id]=sheet}
      sheet.src=src
    }
  }
  ;(mission?.grid.opening||G.create(drafts)).units.forEach(loadSprite)
  mission?.grid.relief?.units.forEach(loadSprite)
  mission?.grid.flank?.units.forEach(loadSprite)
  function resetOrders(){
    force=G.forces(state).find(i=>G.strength(state,i))??0
    draftsByForce={}
    undo=null
    choose(G.order(state,0,force).id)
  }
  function switchForce(next,confirmed=false){
    draftsByForce[force]={pick,aim,special,undo,confirmed}
    force=next;selected=null
    const saved=draftsByForce[next]
    if(saved)({pick,aim,special,undo}=saved)
    else{undo=null;choose(G.order(state,0,force).id)}
    render()
  }
  function init(slots,which=drafts[0].layout){
    layout=slots?which:drafts[0].slots?-1:which;state=G.create(drafts,slots);pick=G.targets(state,state.units[0],G.bestAim(state,state.units[0])).length?0:G.order(state,0).id;aim=pick===null?0:G.bestAim(state,state.units[pick]);selected=null;undo=null;trace=[];index=0
    start=null;view=state;frame=null;paused=auto=replay=false;compare=null;special=false
  }
  function restoreCampaign(){
    trace=campaignTrace(mission.grid)
    index=trace.length
    layout=gridFormations.indexOf(mission.formation)
    state=campaignState(mission.grid,clock());view=state
    start={layout};compare=undo=selected=frame=null
    auto=replay=paused=false
    resetOrders()
  }
  if(mission)restoreCampaign()
  else init()
  const cell=(side,p)=>$('gc-'+side+'-'+p)
  const pos=p=>['前','中','后'][G.depth(p)]+['左','中','右'][G.lane(p)]
  const button=(k,t,prime=false)=>'<button data-do="'+k+'" class="'+(prime?'primary':'')+'">'+t+'</button>'
  const slots=()=>state.bonds.map((_,i)=>state.units.slice(i*7,i*7+7).map(u=>u.slot))
  const victimCount=(u,a)=>u?G.targets(state,u,a).length:0
  const active=()=>!pending&&!frame&&!state.over
  const moveable=()=>active()&&!auto&&(!undo||G.freeMove(state,force))
  const getEnemy=()=>G.order(state,1)
  function team(i){
    const n=G.total(view,i),max=i?totals[1]:capacity(view)
    return '<strong>'+(i?'敌':'我')+'</strong><div class="stats"><div class="team"><b>'+(mission&&i?mission.opponent.name:view.joinedRound?'联军':view.units[i*7].name+'军')+'</b><em>'+n.toLocaleString('en-US')+'<small> / '+max+'</small></em></div>'+bondLabel(i)+'<div class="bar"><i style="width:'+100*n/max+'%"></i></div></div>'
  }
  function bondLabel(side){
    const bond=view.bonds[side||force].find(b=>b.active&&(!b.turns||view.round<=b.turns))
    return bond?'<small class="team-bond">'+bond.name+' · '+(bond.stat==='guard'?'减伤':bond.stat==='attack'?'攻击':troops[bond.stat])+'+'+bond.percent+'%</small>':''
  }
  function badges(u){
    return Object.keys(u.status).map(k=>'<i class="state-'+k+'">'+effects[k][0]+'</i>').join('')
  }
  function siegeBar(){
    if(!mission?.defense)return
    const el=$('g-siege'),engineers=view.units[13].hp
    const opening=frame?trace.find(f=>f.round===view.round)?.snap:view
    const wall=fieldRound(opening||view).wall
    const help=active()&&session.canAid?.()
    const waiting=mission.flank&&!view.flankRound&&!frame&&!state.over
    const line='<span><b>'+(wall?'城墙减伤 20%':'城墙被破')+'</b> · 敌工兵队 '+engineers+'</span>'+
      (waiting?'<span>驰援 '+Math.max(0,Math.ceil((mission.flank.arrive-clock())/1000))+' 秒</span>':
        help?'<button data-do="reinforce">调援</button>':'<span>'+(view.round===1?'优先破工兵':engineers?'击溃工兵可修复':'工兵已溃')+'</span>')
    el.hidden=false
    if(el.innerHTML!==line)el.innerHTML=line
  }
  function forceBar(){
    siegeBar()
    const bar=$('g-forces')
    bar.hidden=!mission?.grid.relief||!view.joinedRound&&(!!frame||!!state.over)
    if(bar.hidden)return
    if(!view.joinedRound){
      bar.textContent='援军还有 '+Math.max(0,Math.ceil((mission.aid.arrive-clock())/1000))+' 秒抵达 · 可等待或先出击'
      return
    }
    const target=G.front(view)
    bar.classList.toggle('trio',!!view.flankRound)
    const buttons=G.forces(view).map(i=>{
      const n=G.strength(view,i),side=groupName(i*7)
      const mark=!n?'溃败':active()&&force!==i&&draftsByForce[i]?.confirmed?'已定令':view.units[i*7].name
      return '<button data-force="'+i+'" aria-pressed="'+(i===force)+'" '+(pending?'disabled':'')+'>'+
        '<b>'+side+' '+n+'</b> <span>'+mark+'</span>'+(!view.over&&target===i?'<em>受攻</em>':'')+'</button>'
    }).join('')
    if(bar.innerHTML!==buttons)bar.innerHTML=buttons
  }
  function drawBoard(){
    forceBar()
    $('g-own').innerHTML=team(0);$('g-foe').innerHTML=team(1)
    $('g-round').innerHTML='第<b>'+view.round+'</b>回合'
    const rival=getEnemy(),mine=state.units[pick],enemy=state.units[rival.id]
    for(const side of [0,1]){
      const caster=side?mine:enemy
      const area=frame?frame.casts.filter(c=>view.units[c.id].side!==side&&(side||(c.targetForce||0)===force)).flatMap(c=>c.zone):
        active()&&caster&&(side||force===G.front(state))?G.range(state,caster,side?aim:rival.aim):[]
      const enabled=side?active()&&mine?.shape===2:moveable()
      $(side?'g-b':'g-a').innerHTML=Array.from({length:9},(_,p)=>{
        const u=G.at(view,side,p,side?0:force),acting=frame?frame.casts.some(c=>c.id===u?.id):active()&&u?.id===(side?rival.id:pick)
        const classes=['g-cell',area.includes(p)?'zone':'',u?'':'open',!side&&p===selected?'selected':'',acting&&u?'acting':'',
          frame&&landed&&frame.fx.some(f=>visible(view.units[f.t])&&view.units[f.t].side===side&&view.units[f.t].slot===p)?'hurt':'']
        const label=(side?'敌军':'我军')+pos(p)+(u?u.name+(u.i<3?troops[u.type]:'')+u.hp+'人':'空位')+(area.includes(p)?side?'命中区':'危险区':'')
        const art=u?u.i<3&&!u.npc?'<img class="g-figure" src="'+sprites[u.id]+'" alt="">':
          '<div class="g-rank '+u.key+'">'+[0,1,2].map(i=>'<i style="background-image:url('+sprites[u.id]+');'+(i*3>=Math.ceil(9*u.hp/u.max)?'visibility:hidden':'')+'"></i>').join('')+'</div>':''
        return '<button class="'+classes.join(' ')+'" aria-label="'+label+'" style="--d:'+G.depth(p)+';--l:'+G.lane(p)+'" '+
          'id="gc-'+side+'-'+p+'" data-place="'+p+'" data-side="'+side+'" '+(enabled?'':'disabled')+'>'+
          (u?'<div class="g-art">'+art+'</div><span class="states">'+badges(u)+'</span><div class="g-name"><b>'+u.name+'</b><span>'+(u.i<3?troops[u.type][0]+' ':'')+u.hp+'</span><i><em style="width:'+100*u.hp/u.max+'%"></em></i></div>':
            '<span class="vacant">'+(!side&&selected!==null?'＋':'◇')+'</span>')+
          (area.includes(p)?'<span class="corner">'+(side?'✦':'!')+'</span>':'')+'</button>'
      }).join('')
    }
  }
  const tips=u=>u.i<3?shapes[u.shape]:[null,null,null,'置于前排可挡贯穿与骑兵','优先绕后突袭同路后军','追射残兵，半血以下增伤','保护正后方一格，减伤 45%'][u.i]
  function controls(){
    if(active()&&(pick===null||(!victimCount(state.units[pick],aim)&&G.order(state,0,force).id===null)))choose(G.order(state,0,force).id)
    const wait=active(),u=state.units[pick],foe=getEnemy(),en=state.units[foe.id],count=victimCount(u,aim)
    const ready=G.available(state,0,force)
    $('g-auto').innerHTML=(auto?'手动':'自动')
    $('g-auto').disabled=pending||replay||!!state.over
    $('g-auto').setAttribute('aria-pressed',auto)
    $('g-go').disabled=pending||wait&&pick!==null&&!count
    $('g-go').textContent=frame?(paused?'继续':'暂停'):state.over?'查看战报':state.round===1?'开战':'出击'
    let tip='',title='',note='',opts=''
    if(pending){
      title='军令传递中';note=target.name;tip='正在核对本轮战况';$('g-go').textContent='请稍候'
    }else if(frame){
      title=(replay?'回看 · ':'')+(paused?'已暂停':frame.title)
      note='第 '+frame.round+' 回合'
      tip=frame.casts.map(c=>(view.joinedRound?groupName(c.id)+'·':'')+view.units[c.id].name+' · '+c.name).join('　')||frame.field||frame.title
      opts=replay?button('endReplay','返回战报'):frame.fx.length?(landed?'我军损兵 '+damage(frame,0)+'　·　敌军损兵 '+damage(frame,1):'两军交锋'):'九宫布阵'
    }else if(state.over){
      title='战局已定 · '+state.over;note='第 '+state.round+' 回合'
      tip='我军损兵 '+combinedLoss()+'　敌军损兵 '+(totals[1]-G.total(state,1))
      opts=(mission?button('leave',back):button('redo','换阵再战'))+button('replay','回看')
    }else{
      const moving=G.at(state,0,selected,force)
      title=moving?'换位 · '+moving.name:en?(foe.ultimate?'敌绝技 · ':'敌策 · ')+en.name+' '+(foe.ultimate?en.ultimate:G.skill(en)):'敌将暂未出招'
      note=moving?tips(moving):(u?u.name+' · '+tips(u)+'，命中 '+count+' 队':'本轮由兵团自动出击')
      tip=moving?'再点一个我方格子移动或交换，点原位取消':!count&&u?'未命中，换位或改选目标':
        (!u&&ready.length&&!undo?'移武将至有敌军的一路':undo&&!G.freeMove(state,force)?'本轮已换位':u?.shape===2?'点敌格选目标':state.round===1?'点我军两格换位':'本轮可换位一次')+'　<span>红框避险</span> · <b>金框命中</b>'
      opts=state.round===1?G.layouts.map((o,i)=>'<button data-layout="'+i+'" aria-pressed="'+(i===layout)+'">'+o.name+'</button>').join(''):
        '<span>第 '+state.round+' / 8 回合</span>'
      if(mission){
        const brief=fieldRound(state,force)
        opts='<span class="field-info">'+(mission.defense?brief.label.split(' · ').slice(1).join(' · '):brief.label)+'</span>'
        if(state.round===1)$('g-go').textContent='出击'
        if(mission.journey&&target.seal&&state.round===1&&!moving){
          const rule=seals[target.seal]
          tip='<b>'+rule.name+'</b> · '+rule.goal
        }
        if((mission.weekly||mission.journey)&&!moving&&brief.event){
          tip=brief.event.crew+' · <b>'+(brief.event.met?'已反制':'敌军增伤 '+brief.event.percent+'%')+'</b>'
        }
      }
      if(charged(u)&&!moving){
        const art=artInfo(u)
        opts='<button data-do="art" aria-pressed="'+special+'">'+(special?'绝技已选 · 留怒':'启用绝技')+'</button>'
        tip=special?'<b>'+u.ultimate+' '+art.power+'</b> · '+art.text:'本轮使用常规战法，保留怒气'
        if(special)$('g-go').textContent='放绝技'
      }
      if(view.joinedRound){
        const other=nextOrder(),joint=other===undefined
        const alive=G.forces(state).filter(i=>G.strength(state,i)).length
        $('g-go').textContent=alive===1?'出击':joint?'合击出战':groupName(force*7)+'下令'
        if(!moving&&!charged(u)&&(!u||count))tip='敌攻<b>'+groupName(G.front(state)*7)+'</b> · '+(alive===1?'友军已溃，独立迎战':joint?'确认后联军同时出击':'下令后切换至'+groupName(other*7))+(u?.shape===2?' · 点敌格瞄准':'')
      }
      if(undo)opts+=button('undo','撤销')
    }
    $('g-tip').innerHTML=error||tip
    $('g-text').innerHTML='<b>'+title+'</b><span>'+note+'</span>'
    // Keep the replay exit mounted while frames update under a touch.
    if(!replay||!$('g-options').querySelector('[data-do="endReplay"]'))$('g-options').innerHTML=opts
    $('g-cards').innerHTML=view.units.slice(force*7,force*7+3).map(v=>{
      const available=ready.some(h=>h.id===v.id)
      const current=frame?frame.casts.some(c=>v.id===c.id):wait&&v.id===pick
      const label=!v.hp?'溃败':!wait?v.name:!available?'休整一轮':v.name+' · '+['一路','一排','四格'][v.shape]
      const showArt=frame?frame.casts.some(c=>c.id===v.id&&c.ultimate):wait&&charged(v)&&available&&(!current||special)
      const rage=v.level>=5&&v.hp?'<span class="anger" style="--rage:'+v.rage+'%">'+(charged(v)?'满怒':'怒 '+v.rage)+'</span>':''
      return '<button class="choice '+(showArt?'art-ready ':'')+(current?'chosen':'')+'" data-pick="'+v.id+'" aria-pressed="'+current+'" '+(wait&&available?'':'disabled')+'><img src="'+portrait(v)+'" alt="">'+rage+'<b>'+(showArt?v.ultimate:G.skill(v))+'</b><small>'+label+'</small></button>'
    }).join('')
  }
  const combinedLoss=()=>capacity(state)-G.total(state,0)
  const damage=(f,side)=>f.fx.reduce((n,v)=>n+(f.snap.units[v.t].side===side?v.loss:0),0)
  function render(){controls();drawBoard()}
  function exchange(from,to){
    const before=slots(),old=layout
    if(moveable()&&G.move(state,from,to,0,force)){
      undo={before,old};layout=-1;Theatre.cue('unit')
    }
    selected=null;render()
  }
  function choose(id){
    pick=id;selected=null;special=charged(state.units[id])
    aim=state.units[id]?.shape===2?G.bestAim(state,state.units[id]):0
  }
  async function issue(command){
    pending=true;error='';render()
    try{
      const next=await session.send({start:mission.start,serial:mission.journey?.serial,round:state.round,...command})
      if(!session.alive())return
      pending=false
      if(!next||next.rounds.length<state.round)throw Error()
      mission=next
      trace=campaignTrace(next.grid)
      selected=null;advance()
      session.resume()
    }catch{
      if(!session.alive())return
      pending=false;auto=false;error='军令未确认，请'+back+'核对进度';render()
    }
  }
  function execute(){
    if(!active())return
    if(mission){
      if(mission.grid.relief)syncResult()
      if(!active())return
      const other=nextOrder()
      if(!auto&&other!==undefined){
        switchForce(other,true);return
      }
      const orderFor=i=>{
        const d=i===force?{pick,aim,special,undo}:draftsByForce[i]
        const cmd=auto||!d?G.autoOrder(state,G.freeMove(state,i)||!d?.undo,i):{id:d.pick,aim:d.aim,ultimate:d.special}
        return {slots:slots()[i],id:cmd.id,aim:cmd.aim,ultimate:!!cmd.ultimate}
      }
      const command=orderFor(0)
      if(state.joinedRound)command.aid=orderFor(2)
      if(state.flankRound)command.flank=orderFor(3)
      void issue(command);return
    }
    const o=auto?G.autoOrder(state,state.round===1||!undo):{id:pick,aim,ultimate:special}
    const frames=G.play(state,o)
    if(!frames.length)return
    if(!start){
      start={slots:slots(),layout}
      start.enemy=JSON.stringify([drafts[1],start.slots[1]])
      compare=previous?.enemy===start.enemy?previous:null
    }
    selected=null;trace.push(...frames);advance()
  }
  function advance(){
    $('g-arts').hidden=true
    frame=trace[index++];elapsed=0;landed=false
    if(frame){
      force=frame.snap.joinedRound?(frame.casts.find(c=>c.targetForce!==undefined)?.targetForce??G.front(frame.snap)):0
      const specials=frame.casts.filter(c=>c.ultimate)
      if(specials.length){
        const box=$('g-arts')
        box.innerHTML=specials.map(c=>{
          const u=frame.snap.units[c.id],art=artInfo(u)
          const src=u.spell?'./assets/ultimates/'+u.key+'.webp':portrait(u)
          return '<div class="burst side-'+u.side+'"><img class="'+(u.spell?'panorama':'')+'" alt="" src="'+src+'"><div><small>'+groupName(u.id)+' · '+u.name+'　怒 −100</small><strong>'+c.name+'</strong><span>'+art.text+'</span></div></div>'
        }).join('')
        box.hidden=false
        Theatre.cue('cast-'+artInfo(frame.snap.units[specials[0].id]).sound)
      }else if(frame.casts.length)Theatre.cue(frame.title==='战法'?(frame.casts.some(c=>view.units[c.id].shape===2)?'cast-fire':'cast-charge'):'unit')
      view=index>1?trace[index-2].snap:frame.snap
      if(!frame.casts.length&&!frame.fx.length)view=frame.snap
      render();return
    }
    index=trace.length
    state=G.next(trace);view=state;undo=null
    if(state.over){
      if(!mission&&!replay){
        previous={loss:totals[0]-G.total(state,0),outcome:state.over,layout:start.layout,enemy:start.enemy,total:totals[0]}
        onResult(previous)
      }
      auto=false;replay=false
      if(state.over==='胜利')Theatre.cue('victory')
      render();show('result')
    }else{
      resetOrders()
      if(auto)execute()
      else render()
    }
  }
  function runReplay(){index=0;paused=false;replay=true;advance()}
  function tick(dt){
    if(!frame||paused||panel.open)return
    elapsed+=dt
    const intro=frame.casts.some(c=>c.ultimate)?1000:0
    if(elapsed<intro)return
    $('g-arts').hidden=true
    const p=Math.min(1,(elapsed-intro)/(frame.fx.length?(frame.title==='战法'?1550:1280):570))
    if(!landed&&p>=.54){
      landed=true;view=frame.snap;render()
      if(frame.fx.length)Theatre.cue(frame.title==='战法'?'critical':'strike')
    }
    if(!Theatre.reduced.matches)for(const cast of frame.casts){
      const v=view.units[cast.id]
      if(!visible(v))continue
      const el=cell(v.side,v.slot)
      const art=el.querySelector('.g-art')
      if(!art)continue
      const horizontal=el.closest('.g-half').offsetWidth<root.offsetWidth*.6
      const d=Math.sin(Math.PI*p)*(v.side?-1:1)
      art.style.translate=horizontal?d*10+'px 0':'0 '+(-d*8)+'px'
      for(const sprite of art.querySelectorAll('.g-rank i'))sprite.style.backgroundPositionX=(p<.18?0:p<.4?1:p<.66?2:3)*100/3+'%'
    }
    drawFX(p)
    if(p>=1)advance()
  }
  function drawFX(p){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,d=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    }
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
    if(!frame||p>=1)return
    const posOf=id=>{
      const v=frame.snap.units[id]
      if(!visible(v))return [v.force?w*.94:w*.06,h*.78]
      const r=cell(v.side,v.slot).getBoundingClientRect()
      return [r.left-rect.left+r.width*.5,r.top-rect.top+r.height*.44]
    }
    const motion=!Theatre.reduced.matches
    if(p<.54&&motion&&frame.title!=='灼烧'){
      const t=Math.min(1,p/.54)
      for(const f of frame.fx){
        const [x,y]=posOf(f.a),[tx,ty]=posOf(f.t),u=frame.snap.units[f.a]
        const color=u.side?'#ff864b':'#73ffde'
        ctx.beginPath()
        for(let j=0;j<=12;j++){
          const k=t*(.5+j/24)
          ctx.lineTo(x+(tx-x)*k,y+(ty-y)*k-Math.sin(k*Math.PI)*(u.i===5||u.shape===2?58:9))
        }
        ctx.shadowColor=color;ctx.shadowBlur=8
        ctx.strokeStyle=color;ctx.lineWidth=5;ctx.stroke()
        ctx.strokeStyle='#fff7c8';ctx.lineWidth=1.7;ctx.stroke();ctx.shadowBlur=0
      }
    }
    if(motion&&p>.13&&p<.92&&frame.title==='战法'){
      for(const cast of frame.casts){
        const sheet=spells[cast.id]
        if(!sheet)continue
        const from=view.units[cast.id],k=Math.min(7,Math.floor((p-.13)*10))
        for(const f of frame.fx.filter(f=>f.a===cast.id&&visible(frame.snap.units[f.t]))){
          const [x,y]=posOf(f.t),cellW=sheet.width/4,cellH=sheet.height/2
          const size=Math.min(w*.37,h*.38,194),height=size*cellH/cellW
          ctx.save();ctx.translate(x,y);ctx.scale(from.side?-1:1,1)
          ctx.drawImage(sheet,k%4*cellW,Math.floor(k/4)*cellH,cellW,cellH,-size/2,-height/2,size,height)
          ctx.restore()
        }
      }
    }
    if(p>=.54){
      const t=(p-.54)/.46
      for(const id of new Set(frame.fx.map(f=>f.t))){
        if(!visible(frame.snap.units[id]))continue
        const [x,y]=posOf(id),hits=frame.fx.filter(f=>f.t===id)
        const reason=hits.find(f=>f.reason)?.reason||''
        const label=frame.snap.units[id].hp?reason.split('·').reverse().find(t=>t&&!t.includes('%')):'溃败'
        const loss=hits.reduce((a,b)=>a+b.loss,0)
        ctx.save();ctx.translate(x,y-(motion?t*12:0))
        if(motion)for(let j=0;j<14;j++){
          ctx.fillStyle=j%2?'#ffcb5a':'#fff1ba';ctx.fillRect(Math.cos(j*7)*t*46,Math.sin(j*7)*t*34,4,3)
        }
        ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#42190a';ctx.fillStyle='#ffe38c';ctx.textAlign='center'
        ctx.font='bold '+(w<680?22:30)+'px Georgia'
        ctx.strokeText('−'+loss,0,0);ctx.fillText('−'+loss,0,0)
        if(label){ctx.font='bold 14px KaiTi,serif';ctx.strokeText(label,0,17);ctx.fillText(label,0,17)}
        ctx.restore()
      }
    }
  }

  function show(which){
    const receipt=mission&&(session.current()||mission)
    panel.dataset.view=which
    panel.querySelector('h2').textContent=({intel:'沙盘军情',help:'九宫布阵 · 玩法',result:(mission?target.name+(mission.defense?'守城 · ':' · '):'演武 · ')+state.over,log:'战况记录'})[which]
    let html=''
    const opening=view.bonds.flatMap((list,i)=>list.filter(b=>b.active).map(b=>groupName(i*7)+' · '+b.name+' '+b.text)).join('<br>')
    const roster=view.units.filter(v=>v.i<3).map(v=>{
      const status=Object.entries(v.status).map(([key,o])=>effects[key][0]+'至第'+o.until+'轮').join(' ')
      return '<div class="entry"><b>'+groupName(v.id)+' · '+v.name+'</b>　'+v.level+'级　'+(v.hp?v.hp+'兵 '+(v.level>=5?'怒 '+v.rage:''):'溃败')+' '+status+
        (v.relic?'<small>宝物 · '+v.relic.name+' · '+relicText(v.relic)+'</small>':'')+
        '<small>'+v.skill+' · '+tips(v)+(v.level>=3?'　'+v.passive+' · '+bonusText[v.bonus]+'+25%':'')+'</small>'+
        (v.level>=5?'<small>'+v.ultimate+' · '+artInfo(v).power+' · '+artInfo(v).text+'</small>':'')+'</div>'
    }).join('')
    if(which==='intel'){
      const context=trace.find(x=>x.round===view.round&&x.field)?.snap||view
      const f=context.field,mods=fieldRound(context,force),event=mods.event
      html='<p><b>'+target.name+' · '+mission.opponent.name+'</b><br>'+mods.label+' · '+f.terrain.note+'</p>'+
        (mission.defense?'<p>守城 · '+mission.defense.hint+'。首轮城墙减伤 20%，之后每轮开始若敌方工兵队仍在，城墙失效。击溃后下轮恢复。援军到场后切换各队下令。</p>':'')+
        (target.scouting?'<p>'+target.scouting+'</p>':'')+(event?'<p>'+event.crew+' · '+(event.met?'已反制':'守军军令')+'</p>':'')+
        '<p>'+groupName(force*7)+G.layouts[force?gridFormations.indexOf(contingent(force).formation):start.layout].name+' · 编队伤害修正</p>'+
        Object.entries(mods.multipliers[0]).filter(([k])=>contingent(force).army[k]).map(([k,v])=>'<div class="entry">'+troops[k]+' · '+(v.tags.join('、')||'无额外修正')+'</div>').join('')+
        '<p>对克制兵种增伤 20%。成长加成按武将单独计算。</p>'+roster
    }
    if(which==='help')html=`
      <p><b>1 级战法 · 3 级被动 · 5 级绝技</b><br>每将初始怒气 40，每轮开始（首轮除外）+30，使用普通战法 +20，每轮首次受损 +10。满 100 时选中武将默认放绝技，可点「留怒」保留。</p>
      <p>${opening||'主副将可激活历史羁绊。'}</p>
      <details><summary>查看双方武将 · 怒气与状态</summary>${roster}</details>
      <p>${Object.values(effects).map(([tag,text])=>'<b>'+tag+'</b> '+text).join('<br>')}</p>
      <p>双方战法同时命中，随后施加状态，净化最后生效。护、奋、疲、破持续到下一轮结束，同类刷新时长。灼烧在轮末结算，不受减伤影响。</p>
      <p>援军到场后，各队分别布阵、各选一将出招。点队名可切换。会师首轮敌军主攻新到的队伍，随后逐轮轮换。若一队溃败，其他队继续作战。每支队伍初次入场均可自由布阵。</p>
      <p><b>先看红框，再摆阵。</b>红框是敌方下一招的范围，金框是你的战法。两边最靠近战场中央的一排是前排。</p>
      <p>先点我军一格，再点空格移动或点另一队交换。开战前不限次数，之后每轮可换一次。也可拖动布阵。</p>
      <p><b>每轮选一将出招</b>，下轮该将休整。仅剩一将时可连续施法。赵云沿自身所在一路贯穿，关羽横扫最近一排，周瑜点选敌格火攻相邻四格。</p>
      <p><b>兵团自动协战</b>。前排矛兵使本路后方受到的贯穿伤害减半，同路矛兵还可截骑反击。骑兵绕后，弓兵追射残兵。工兵使正后方一格减伤 45%，对敌方工兵额外造成 65% 伤害。</p>
      <p>同阶段双方同时出手。击溃全军或第八轮后余兵多者获胜。${mission?.journey?'单人征途借兵，不扣库存。每轮自动保存，首胜奖励仅发放一次。':mission?.weekly?'周战役借兵，不扣库存。每轮自动保存，周一零点轮换。':mission?.comparison?'托管推演不扣兵粮、不发奖励。':mission?.wild?'野战由双方编队在服务器自动交锋。':mission?'正式出征按实扣兵，军令提交后自动保存。抵达五分钟后未完成的回合将托管。':'演武借兵，不扣库存、不发奖励。刷新后重开。'}</p><p>亲卫也计入总兵力。适配兵种使战法伤害提高 15%，满足武将特长再提高 25%。详见上方武将信息。</p>`

    if(which==='result'){
      const ownLoss=combinedLoss(),delta=compare?compare.loss-ownLoss:0
      html='<p>'+(G.layouts[start.layout]?.name||'自定阵')+' · '+state.round+' 回合<br>我军损兵 <b>'+ownLoss+'</b>　敌军损兵 <b>'+(totals[1]-G.total(state,1))+'</b></p>'
      if(receipt?.journey){
        const treasure=receipt.journey.loot
        html+=treasure?'<p><b>首胜 · '+treasure.name+'</b>　'+relicText(treasure)+'<br>精英券 +'+receipt.loot.elite+
          (receipt.awards.length?' · 参战自有武将各得战功 +'+receipt.awards[0].xp:'')+'</p>':'<p>借兵不扣库存 · 本场无新增首胜奖励</p>'
        html+='<div class="actions">'+button('leave',treasure?'查看掉落与后续':'返回征途',true)+'</div>'
      }else if(receipt?.comparison){
        html+='<p>方案 '+receipt.comparison+' · 九宫托管推演，不消耗兵粮，不发放奖励。</p>'
      }else if(receipt?.weekly){
        const earned=Object.entries(receipt.weeklyReward||{}).map(([k,v])=>globalThis.Sanguo.resources[k][0]+' +'+v)
        html+='<p><b>江东周战役</b> · 借兵不扣库存<br>'+(earned.length?'本周首胜 · '+earned.join('　'):'本场无新增首胜奖励')+'</p>'
      }else if(receipt){
        if(receipt.joint)html+='<section aria-label="双军合报"><b>双军合报</b>'+jointLines(receipt.joint).map(line=>'<p>'+line+'</p>').join('')+'</section>'
        const awards=receipt.awards?.map(h=>h.name+' +'+h.xp).join('　')
        const reward=Object.entries(receipt.loot).map(([k,v])=>globalThis.Sanguo.resources[k][0]+' +'+v).join('　')
        html+='<p id="grid-receipt"><b>'+(awards||receipt.wild?receipt.defense?'已结算':'已归营':receipt.defense?'整军结算中':'归营后结算')+'</b> · '+(receipt.wild?.name||receipt.conquest||'九宫出征')+(receipt.grid.timeout?' · 超时托管':'')+
          (reward?'<br>'+reward:'')+(awards&&!receipt.defense&&!receipt.aid?.joinedRound?'<br>战功　'+awards:'')+'</p>'+fieldNote(receipt)
        if(receipt.road)html+='<p>'+roadResult(receipt)+'</p>'
        if(receipt.convoy&&awards)html+='<p>护运返粮 '+receipt.convoy.refund+' / '+receipt.convoy.deposit+'，已计入物资</p>'
        if(receipt.defense||receipt.aid?.joinedRound){
          const forces=[receipt,...[receipt.aid,receipt.flank].filter(r=>r?.joinedRound)]
          html+='<section class="joint-ledger" aria-label="各队战功与伤亡">'+forces.map((r,i)=>
            '<div><b>'+groupName(i?(i+1)*7:0)+' · 队伍 '+(r.slot+1)+' · '+G.layouts[gridFormations.indexOf(r.formation)].name+
            (receipt.defense&&r.awards?(r.held?' · 留守':r.player?' · 归营':' · 溃败'):'')+'</b>'+
            '<p>击退 '+r.kills+'　损兵 '+(r.count-r.player)+'　余 '+r.player+'</p>'+
            (r.awards?'<p>战功　'+r.awards.map(h=>h.name+' +'+h.xp).join('　')+'</p>':'<p>战功待结算</p>')+lossNote(r)+'</div>').join('')+'</section>'+
            [...new Set(forces.slice(1).map(r=>r.joinedRound))].map(turn=>'<button data-watch="'+trace.findIndex(f=>f.round===turn)+'">回看会师 · 第 '+turn+' 回合</button>').join('')
        }else html+=lossNote(receipt)
      }
      const worn=state.units.filter(u=>!u.side&&u.i<3&&u.relic)
      if(worn.length)html+='<p>随身宝物 · '+worn.map(u=>u.name+'「'+u.relic.name+'」').join('、')+'</p>'
      if(receipt)html+=receipt.rounds.map((r,i)=>r.aid||receipt.defense?
        '<div class="entry">第 '+(i+1)+' 回合 · '+(r.aid?'合击':'守城')+
        '<small>'+groupName(0)+'　击退 '+(r.enemiesLost-(r.aid?.enemiesLost||0)-(r.flank?.enemiesLost||0))+' · 损兵 '+r.playersLost+'<br>'+r.field+'</small>'+
        [r.aid,r.flank].map((a,j)=>a?'<small>'+groupName(14+j*7)+'　击退 '+a.enemiesLost+' · 损兵 '+a.playersLost+'<br>'+a.field+'</small>':'').join('')+'</div>':r.water?'<div class="entry">第 '+(i+1)+' 回合 · '+r.field+'<small>'+r.water.crew+' · 我损 '+r.playersLost+' / 敌损 '+r.enemiesLost+'</small>'+((r.water.weekly||r.water.tower)?'<button data-watch="'+trace.findIndex(f=>f.field&&f.round===i+1)+'">回看'+r.water.label+'</button>':'')+'</div>':'').join('')
      if(compare)html+='<p>同一敌阵 · 上场'+compare.outcome+'，损兵 '+compare.loss+' / '+compare.total+'。本场<b>'+(delta===0?'战损相同':(delta>0?'少损 ':'多损 ')+Math.abs(delta)+' 人')+'</b></p>'
      for(const side of [...G.forces(state),1]){
        html+='<details '+(!side?'open':'')+'><summary>'+groupName(side*7)+' · 兵力明细</summary>'
        for(const u of state.units.filter(v=>(v.force||v.side)===side&&v.max))html+='<div class="result"><span>'+u.name+(u.i<3?' · '+troops[u.type][0]:'')+'</span><em>击退 '+u.kills+'</em><small>损 '+(u.max-u.hp)+'　余 '+u.hp+'</small></div>'
        html+='</details>'
      }
      const saves=trace.flatMap(f=>f.fx).filter(f=>(f.t<7||f.t>=14)&&f.saved)
      const highlights=trace.flatMap(f=>f.casts.filter(c=>c.ultimate).map(c=>'<button data-watch="'+trace.indexOf(f)+'">第'+f.round+'轮 · '+groupName(c.id)+f.snap.units[c.id].name+' · '+c.name+'　回看</button>'))
      if(highlights.length)html+='<details><summary>绝技回看 · '+highlights.length+' 次</summary><div class="highlights">'+highlights.join('')+'</div></details>'
      const most=state.units.slice(7,14).sort((a,b)=>b.kills-a.kills)[0]
      const advice=most.shape===0?'试把矛兵放在这一路前排。':most.shape===1?'试着把前排武将换到工兵身后。':most.shape===2?'分散站位，减少四格战法命中。':most.i===4?'用同路矛兵截骑。':most.i===5?'让工兵掩护残兵。':'用骑兵切入后排，弓兵追击残兵。'
      html+='<p>'+(saves.length?'防护共挡下 '+saves.reduce((n,v)=>n+v.saved,0)+' 点伤害。':'我军未触发有效防护。')+(most.kills?'敌军<b>'+most.name+'</b>击退 '+most.kills+' 人。'+advice:'')+'</p>'
      html+='<div class="actions">'+button('log','逐步战况')+button('replay','整场回看')+(mission?.journey?'':mission?button('leave',back,true):button('edit','换将配兵')+button('redo','换阵再战',true))+'</div>'
    }
    if(which==='log'){
      const log=trace.slice(0,index-(frame&&!landed?1:0)).filter(f=>f.fx.length).reverse()
      html=(opening?'<p>'+opening+'</p>':'')+(log.map(f=>'<div class="entry"><b>第 '+f.round+' 回合 · '+f.title+'</b><small>'+f.casts.map(c=>groupName(c.id)+f.snap.units[c.id].name+' · '+c.name+(c.rageChange?' 怒'+(c.rageChange>0?'+':'')+c.rageChange:'')+(c.effects.length?' → '+c.effects.join('、'):'')).join('<br>')+'</small>'+
        f.fx.map(x=>{const a=f.snap.units[x.a],t=f.snap.units[x.t];return '<small>'+groupName(a.id)+a.name+' → '+groupName(t.id)+t.name+'（'+pos(t.slot)+'） −'+x.loss+' '+x.reason+(x.saved?' · 挡下 '+x.saved:'')+'</small>'}).join('')+'</div>').join('')||'<p>开战后可查阅实际命中、截击与减伤。</p>')
      if(mission)html=trace.slice(0,index).filter(f=>f.field).map(f=>'<div class="entry">第 '+f.round+' 轮 · '+f.field+(f.event?' · '+f.event.crew:'')+'</div>').join('')+html
      if(!frame&&state.over)html+='<div class="actions">'+button('result','返回战报')+'</div>'
    }
    $('g-body').innerHTML=html
    if(!panel.open)panel.showModal()
    panel.scrollTop=0
  }
  function interact(e){
    const btn=e.target.closest('button')
    if(!btn||btn.disabled)return
    const d=btn.dataset,op=d.do
    if(['result','log'].includes(op)){show(op);return}
    if(panel.open)panel.close()
    if(op==='close')return
    if(op==='reinforce'&&active()&&session.canAid?.()){session.reinforce();return}
    if(op==='leave'&&session){session.close();return}
    if(pending||session&&(op==='redo'||op==='edit'||d.layout!==undefined))return
    if(d.force!==undefined){
      const next=+d.force
      if(next===force)return
      if(active())switchForce(next)
      else{force=next;render()}
      return
    }
    if(op==='endReplay'&&replay){
      index=trace.length;replay=false;paused=false;frame=null;view=state;force=0
      $('g-arts').hidden=true
      ctx.clearRect(0,0,canvas.width,canvas.height)
      render();show('result');return
    }
    if(op==='edit'){edit();return}
    if(op==='go'){
      if(frame)paused=!paused
      else if(state.over){show('result');return}
      else{Theatre.cue('unit');execute();return}
    }
    if(op==='art')special=!special
    if(op==='auto'){
      auto=!auto;paused=false
      if(!frame&&auto){execute();return}
    }
    if(op==='redo')init(start.slots,start.layout)
    if(d.watch!==undefined){index=+d.watch;paused=false;replay=true;advance();return}
    if(op==='replay'){runReplay();return}
    if(op==='undo'&&undo){
      undo.before[force].forEach((p,i)=>state.units[force*7+i].slot=p);state[G.moveFlag(force)]=false
      layout=undo.old;undo=null;selected=null
    }
    if(d.layout!==undefined){
      layout=+d.layout;state=G.create(drafts,[G.layouts[layout].slots,slots()[1]]);view=state;undo=null;selected=null
    }
    if(d.pick!==undefined)choose(+d.pick)
    if(d.place!==undefined){
      const p=+d.place
      if(+d.side){aim=p;selected=null}
      else if(selected!==null){exchange(selected,p);return}
      else if(G.at(state,0,p,force))selected=p
    }
    render()
  }
  let drag=null,suppress=0
  root.addEventListener('pointerdown',e=>{
    const btn=e.target.closest('[data-side="0"]')
    if(moveable()&&btn&&G.at(state,0,+btn.dataset.place,force)){
      drag={from:+btn.dataset.place,x:e.clientX,y:e.clientY,id:e.pointerId}
      btn.setPointerCapture(e.pointerId)
    }
  })
  root.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return
    const el=cell(0,drag.from)
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7){
      drag.moved=true
      el.style.zIndex=6;el.style.transform='translate('+(e.clientX-drag.x)+'px,'+(e.clientY-drag.y)+'px)'
      el.style.pointerEvents='none'
    }
  })
  root.addEventListener('pointercancel',()=>{if(drag){drag=null;render()}})
  root.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(drag.moved){
      const dest=root.getRootNode().elementFromPoint(e.clientX,e.clientY)?.closest('[data-side="0"]')
      suppress=performance.now()+120
      if(dest)exchange(drag.from,+dest.dataset.place)
      else render()
    }
    drag=null
  })
  root.onclick=e=>{
    if(e.target===panel)panel.close()
    else if(!e.target.closest('[data-place]')||performance.now()>suppress)interact(e)
  }
  function draftsAtStart(){
    const arr=start?.slots??slots(),preset=start?.layout??layout
    const copy=structuredClone(drafts)
    if(preset<0)copy[0].slots=arr[0]
    else{copy[0].layout=preset;delete copy[0].slots}
    return copy
  }
  function syncResult(){
    if(!session||pending||frame)return
    const latest=session.current()
    if(!latest)return
    if(!state.over&&(!state.joinedRound&&latest.grid.relief||!state.flankRound&&latest.grid.flank)){
      mission=latest
      if(reinforceState(state,latest.grid,clock())){
        latest.grid.relief.units.forEach(loadSprite)
        latest.grid.flank?.units.forEach(loadSprite)
        view=state;error='';render()
      }else forceBar()
    }
    if(!state.over&&latest.defense)siegeBar()
    if(!state.over&&latest.rounds.length>=state.round){
      mission=latest;restoreCampaign();render()
      if(state.over)show('result')
    }
    if(state.over&&panel.open&&panel.dataset.view==='result'&&latest.awards&&$('grid-receipt')?.textContent.includes(mission.defense?'整军结算中':'归营后结算')){
      const scroll=panel.scrollTop,expanded=[...panel.querySelectorAll('details')].map(d=>d.open)
      show('result')
      panel.querySelectorAll('details').forEach((d,i)=>d.open=expanded[i])
      panel.scrollTop=scroll
    }
  }
  return {syncResult,drafts:draftsAtStart,render,tick,show,active:()=>!!frame&&!paused&&!panel.open,initial:()=>!start}
}
