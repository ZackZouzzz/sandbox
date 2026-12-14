const TrialUI=(()=>{
  const $=id=>document.getElementById(id)
  const paths={
    grid:'M3 3H21V21H3ZM9 3V21M15 3V21M3 9H21M3 15H21',
    flag:'M5 22V3M5 4Q10 1 14 4T22 4V15Q17 17 13 14T5 15M2 22H8',
    clock:'M12 2A10 10 0 1 0 22 12A10 10 0 0 0 12 2M12 6V12L17 15M9 2H15',
    reset:'M4 11A8.5 8.5 0 1 1 6 18M4 4V11H11',
    help:'M12 2A10 10 0 1 0 22 12A10 10 0 0 0 12 2M9 9A3 3 0 1 1 13 11.8Q12 12 12 14M12 17V17.3',
    sound:'M2 9H6L12 4V20L6 15H2ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
    mute:'M2 9H6L12 4V20L6 15H2ZM16 9L22 15M16 15L22 9',
    log:'M4 3H18Q20 3 20 6V18Q20 21 17 21H5Q2 21 2 18V16H15V18Q15 21 18 21M5 16V3M8 7H16M8 11H14',
    auto:'M5 5A10 10 0 0 1 21 12L23 9M19 19A10 10 0 0 1 3 12L1 15M10 8L16 12L10 16Z',
    bow:'M3 4Q15 1 21 20L3 4M3 4L4 20L21 20M3 21L20 4M15 4H20V9',
    horse:'M4 21Q4 16 10 13L6 14L2 11L8 5L9 2L12 5Q22 5 21 21ZM7 9H8M13 8Q18 11 17 16',
    spear:'M4 4L18 18M4 4L9 5L16 12M20 4L15 5L6 14M20 4L6 18M3 12L11 20M13 20L21 12M7 17L3 21M17 17L21 21',
    morale:'M12 2Q13 7 17 10L19 7Q24 16 15 21Q18 17 12 12Q8 16 10 21Q1 18 5 9L7 12Q11 10 12 2Z',
    hit:'M4 20L9 15M5 12L12 19M9 13L16 4L21 3L20 8L11 16M3 21L6 21',
    skill:'M3 12L12 2L21 12L12 22ZM12 7L16 12L12 17L8 12ZM1 7L4 4M20 20L23 17',
    ult:'M12 2L15 8L22 9L17 14L18 21L12 18L6 21L7 14L2 9L9 8ZM10 12L12 10L14 12L12 14Z',
    pause:'M8 5V19M16 5V19',play:'M6 4L19 12L6 20Z'
  }
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
  document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
  const img=u=>'../assets/heroes/'+u.key+'.jpg'
  const portrait=u=>'<img class="portrait '+(u.side?'enemy':'')+'" src="'+img(u)+'" alt="'+u.name+'">'
  const fmt=n=>n.toLocaleString('en-US')
  const fresh=m=>{
    const state=War.create(m)
    return {state,view:War.copy(state),history:[],pending:[],auto:false,paused:false,frame:null,
      selected:1,target:3,insert:null,elapsed:0,replay:false,soundHit:false}
  }
  const sessions={3:fresh(3),4:fresh(4)}
  const readMode=()=>location.hash==='#grid'?2:location.hash==='#tempo'?4:3
  const grid=GridUI($('gridScene'),icon,img)
  let mode=readMode(),game=sessions[3],speed=1,sound=true,last=0,paint=0
  const legion=()=>mode===3
  const busy=()=>!!game.frame
  const nextActor=()=>War.queue(game.state,1)[0]
  const active=()=>game.insert??nextActor()
  function ready(){
    const s=game.state
    if(s.over)return
    game.insert=null
    if(legion()){if(!s.units[game.selected].hp)game.selected=War.ai(s).choice}
    else{
      if(!s.units[game.target]?.hp)game.target=War.ai(s).target
      game.selected=War.ai(s).choice
    }
  }
  function banner(side,s){
    const n=War.total(s,side),count=War.army(s,side).length
    return '<strong>'+(side?'魏':'盟')+'</strong><div class="stats"><div class="team"><b>'+(side?'魏武军':'孙刘军')+'</b><em>'+fmt(n)+'<small> / 3,500</small></em></div>'+
      '<div class="bar"><i style="width:'+n/35+'%"></i></div><small>'+(legion()?'士气 '+s.spirit[side]+'　':'')+'在阵 '+count+' / 3</small></div>'
  }
  function mark(u){
    const waiting=!busy()&&!game.state.over&&!legion()&&!game.auto,turn=waiting&&u.id===active()
    const aim=waiting&&u.id===game.target,charged=!u.side&&u.rage===100
    const hint=legion()?'':u.side?u.armor?'破甲 ×'+u.armor:'怒 '+u.rage:charged?(turn?'大招就绪':'点此插招'):'怒 '+u.rage
    const can=waiting&&(u.side||charged||u.id===nextActor())
    return '<button class="unit '+(u.side?'r ':'')+(turn?'turn ':'')+(aim?'aim ':'')+(charged&&!legion()?'ready':'')+'" data-unit="'+u.id+'" style="'+Theatre.tag(u.id)+'" '+(can?'':'disabled')+
      ' aria-label="'+u.name+u.kind+' '+u.hp+'人 '+hint+'">'+(hint?'<small>'+hint+'</small>':'')+
      '<span class="name">'+u.name+'<em>'+u.hp+'</em><span class="life"><i style="width:'+100*u.hp/u.max+'%"></i></span></span></button>'
  }
  function hud(){
    if(mode===2)return
    const s=game.view
    $('own').innerHTML=banner(0,s);$('foe').innerHTML=banner(1,s)
    $('round').innerHTML='第<b>'+s.step+'</b>'+(legion()?'回合':'手')
    $('marks').innerHTML=game.frame?.duel?'':s.units.filter(u=>u.hp).map(mark).join('')
    const phase=game.frame?.snap.phase??s.phase
    if(legion())$('order').innerHTML=War.phases.map((v,i)=>'<span class="phase '+(phase===i?'active':i<phase?'done':'')+'">'+icon(['flag','bow','horse','spear','morale'][i])+v+'</span>').join('<i class="split"></i>')
    else{
      const q=War.queue(s)
      $('order').innerHTML=q.map((id,i)=>'<span class="queue" title="'+s.units[id].name+' · 速度 '+s.units[id].speed+'">'+portrait(s.units[id])+(i?'':'<b>'+s.units[id].name+'</b>')+'</span>').join('')
    }
  }
  function buttons(){
    const g=game,s=g.view,f=g.frame,waiting=!f&&!s.over,leg=legion(),units=s.units
    $('auto').setAttribute('aria-pressed',g.auto)
    $('auto').innerHTML=icon(g.auto?'pause':'auto')+'<span>'+(g.auto?'手动':'自动')+'</span>'
    $('auto').disabled=g.replay||!!(s.over&&!f)
    const a=f?units[f.focus??0]:units[active()??0]
    if(f){
      $('prompt').innerHTML='<b>'+(g.replay?'战报回看':g.paused?'已暂停':'交战中')+'</b><span>'+f.title+'</span>'
      $('announce').innerHTML='<b>'+f.title+'</b>'+f.detail
    }else if(s.over){
      $('prompt').innerHTML='<b>战局已定 · '+s.over+'</b><span>共 '+s.step+(leg?' 回合':' 手')+'</span>'
      $('announce').innerHTML='<b>战局已定 · '+s.over+'</b>我军损兵 '+(3500-War.total(s,0))+' · 敌军损兵 '+(3500-War.total(s,1))
    }else if(leg){
      const enemy=War.intent(s),best=War.counter[enemy],me=units[g.selected],foe=units[enemy+3]
      $('prompt').innerHTML='<b>敌令 · <em>'+War.orders[enemy][0]+'</em></b><span>'+foe.name+'率'+foe.kind+'出击，'+(units[best].hp?'宜用'+War.orders[best][0]:'克制部队已溃败')+'</span>'
      $('announce').innerHTML='<b>'+me.name+' · '+me.kind+'</b>'+(g.selected===best?'克制敌令，发动「'+War.legionSkills[me.id]+'」':g.selected===enemy?'双方同令，正面交锋':'敌军占优，小心「'+War.legionSkills[foe.id]+'」')
    }else{
      const t=units[g.target]
      $('prompt').innerHTML='<b>'+a.name+' · '+a.kind+' <em>怒 '+a.rage+'</em></b><span>'+(g.insert!==null?'插招后仍由'+units[nextActor()].name+'行动':'点敌将选目标 · 点满怒友将插招')+'</span>'
      const tips=[
        ['突刺目标，积攒怒气','目标接下来两次受击增伤 40%','突袭后追击兵力最少的敌军'],
        ['重斩目标，积攒怒气','打乱敌军次序，推迟目标行动','目标'+(t.hp<=t.max/2?'已低于半血，本击翻倍':'高于半血，暂未触发斩杀')],
        ['弓兵齐射，积攒怒气','命中后我军全体行动提前','火攻全军，选中目标额外受伤']
      ]
      $('announce').innerHTML='<b>目标 · '+t.name+'</b>'+tips[a.id][g.selected]
    }
    const choices=leg?War.orders:War.kits[a.id]
    $('choices').innerHTML=choices.map(([title,info],i)=>{
      const u=units[i],picked=waiting&&i===g.selected
      const disabled=!waiting||(leg?!u.hp:(i===1&&a.cd)||(i===2&&a.rage<100)||(g.insert!==null&&i!==2))
      const desc=leg?(!u.hp?'已溃败':info):!waiting?['普攻','战法','大招'][i]:
        i===1&&a.cd?'冷却 '+a.cd+' 次行动':i===2&&a.rage<100?'怒气 '+a.rage+' / 100':info
      return '<button class="choice '+(!leg&&i===2?'ultimate ':'')+(picked?'chosen':'')+'" data-choice="'+i+'" aria-pressed="'+picked+'" '+(disabled?'disabled':'')+'>'+
        (leg?'<img src="'+img(u)+'" alt="'+u.name+'">':icon(['hit','skill','ult'][i]))+'<b>'+title+'</b><small>'+desc+'</small></button>'
    }).join('')
    $('confirm').innerHTML=f?icon(g.paused?'play':'pause')+(g.paused?'继续':'暂停'):s.over?'查看战报':leg?'下达军令':g.insert!==null?'插入大招':'出招'
  }
  function render(){
    for(const el of document.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',+el.dataset.mode===mode)
    hud();buttons()
  }
  function cut(){
    const el=$('cut'),f=game.frame
    el.classList.remove('show')
    if(!f?.ult||game.elapsed>700)return
    const u=f.snap.units[f.focus]
    el.querySelector('b').textContent=f.title.split(' · ').at(-1)
    el.querySelector('span').textContent=u.name+' · '+u.kind
    el.style.setProperty('--portrait','url("'+img(u)+'")')
    void el.offsetWidth
    el.classList.add('show')
    for(const ani of el.getAnimations({subtree:true})){
      ani.playbackRate=speed;ani.currentTime=game.elapsed
      if(game.paused||$('panel').open)ani.pause()
    }
  }
  function advance(){
    const g=game
    g.frame=g.pending.shift()||null;g.elapsed=0;g.soundHit=false
    if(g.frame){
      const f=g.frame
      g.before=g.view
      const u=f.snap.units[f.focus]
      g.length=f.duel?2100:f.ult?1840:f.fx.length?1160:f.snap.over?820:870
      if(f.ult)Theatre.cue(u.type==='bow'?'cast-fire':u.type==='horse'?'cast-charge':'cast-blade')
      cut();render()
    }else{
      $('cut').classList.remove('show')
      g.replay=false
      if(g.state.over){
        g.auto=false
        if(g.state.over==='胜利')Theatre.cue('victory')
        render();show('result')
      }else{
        ready()
        g.state.phase=0;g.view=War.copy(g.state)
        if(g.auto||(!legion()&&g.state.units[nextActor()].side))perform(War.ai(g.state))
        else render()
      }
    }
  }
  function perform(input){
    const events=War.play(game.state,input)
    if(!events.length)return
    game.pending=events;game.history.push(...events);advance()
  }
  function confirm(){
    if(busy()){game.paused=!game.paused;buttons();cut();return}
    if(game.state.over){show('result');return}
    Theatre.cue('skill-unit')
    perform({choice:game.selected,actor:active(),target:game.target})
  }
  function loop(ms){
    const g=game,f=g.frame
    const dt=Math.min(75,ms-last);last=ms
    if(mode===2){
      if(!document.hidden)grid.tick(dt*speed)
      requestAnimationFrame(loop)
      return
    }
    if(!document.hidden&&!$('panel').open&&!g.paused){
      if(f){
        g.elapsed+=dt*speed
        if(f.ult&&g.elapsed>=840)$('cut').classList.remove('show')
        if(!g.soundHit&&g.elapsed>=g.length*.54){
          g.soundHit=true;g.view=f.snap;hud()
          if(f.fx.length||f.duel)Theatre.cue(f.ult||f.duel?'critical':'strike')
        }
        if(g.elapsed>=g.length)advance()
      }
    }
    if(!document.hidden&&(!paint||(!g.paused&&!$('panel').open&&ms-paint>=(g.frame?14:Theatre.reduced.matches?150:40)))){
        const frame=g.frame
        Theatre.draw({before:frame?g.before:g.view,after:frame?frame.snap:g.view,event:frame,
          progress:frame?g.elapsed/g.length:0,time:ms/1000,
          actor:!frame&&!g.state.over?(legion()?g.selected:active()):null,
          target:!frame&&!g.state.over?(legion()?War.intent(g.state)+3:g.target):null})
        paint=ms
    }
    requestAnimationFrame(loop)
  }

  const action=(key,label,prime=false)=>'<button data-act="'+key+'" class="'+(prime?'primary':'')+'">'+label+'</button>'
  function show(which){
    const g=game,leg=legion(),s=g.view
    $('panel').querySelector('h2').textContent=({help:leg?'军团会战 · 玩法':'行动条对决 · 玩法',log:'战况记录',reset:'重新演武',result:'演武 · '+s.over})[which]
    let html=''
    if(which==='help'){
      html='<p>赵云领骑、关羽领矛、周瑜领弓，对阵张辽、曹操、徐晃。双方各 3,500 人。三种演武可随时切换，各自保留本页进度。</p>'
      html+=leg?
        '<p><b>看敌令，三选一，再下达军令。</b>每回合全军按齐射、冲锋、近战顺序作战。同一阶段双方同时出手，溃败部队无法参加下一阶段。</p>'+
        '<p><b>赵云 · 白马穿阵</b>　绕后攻击后军，压制敌方齐射并阻止点火。</p>'+
        '<p><b>关羽 · 青龙拒马</b>　长矛兵拦截骑兵冲锋，并立即反击。</p>'+
        '<p><b>周瑜 · 赤壁业火</b>　齐射灼烧敌方全军，对枪兵伤害更高，军心阶段再结算余火。</p>'+
        '<p>克制成功，全军本轮威力额外提升 13%。第二回合双方领令武将单挑，比较剩余兵力比例、士气与军令克制，胜方士气 +15，上限 100。</p>'+
        '<p>战损差与军令胜负共同影响士气，士气越高伤害越高。8 回合后比较余兵。</p>':
        '<p><b>点敌将名牌选目标，选技能，再点出招。</b>头像从左到右预告接下来 8 手。速度越高，行动越频繁。</p>'+
        '<p><b>普攻</b> 加 35 怒，<b>战法</b> 加 20 怒，随后冷却两次本人行动。存活者受击加 12 怒。满 100 怒可放大招。</p>'+
        '<p><b>连携</b>　先让赵云破甲，之后两击增伤 40%。周瑜借东风提前我军行动，关羽震慑推迟敌将行动。头像顺序会即时调整。</p>'+
        '<p><b>插招</b>　轮到己方时点满怒友将名牌，选好敌人再确认。插招不占当前行动，点原武将取消选择。60 手后比较余兵。</p>'
      html+='<p>与正式存档独立，刷新重开。自动模式可随时切回手动，当前动作结束后生效。</p><div class="actions">'+action('back','继续演武',true)+'</div>'
    }
    if(which==='reset')html='<p>仅重置当前演武，另一种模式的对局会保留。</p><div class="actions">'+action('back','返回')+action('restart','重新开始',true)+'</div>'
    if(which==='log'){
      const played=g.history.length-g.pending.length-(g.frame&&!g.soundHit?1:0)
      const rows=g.history.slice(0,Math.max(0,played)).reverse()
      html='<p>我军损兵 '+(3500-War.total(s,0))+' · 敌军损兵 '+(3500-War.total(s,1))+'</p>'
      if(!rows.length)html+='<p>交战后可在这里查看每次出手与伤亡。</p>'
      html+=rows.map(f=>'<div class="entry"><b>第 '+f.step+(leg?' 回合':' 手')+' · '+f.title+'</b><small>'+f.detail+'</small>'+
        (f.fx.length?'<small>'+f.fx.map(x=>s.units[x.a].name+' → '+s.units[x.t].name+' −'+x.loss+(x.special?' '+x.special:'')).join('　')+'</small>':'')+'</div>').join('')
      if(s.over)html+='<div class="actions">'+action('result','返回战报')+'</div>'
    }
    if(which==='result'){
      html='<p>'+ (leg?'军团会战':'行动条对决')+'　共 '+s.step+(leg?' 回合':' 手')+'<br>我军损兵 <b>'+(3500-War.total(s,0))+'</b>　敌军损兵 <b>'+(3500-War.total(s,1))+'</b></p>'
      html+=s.units.map(u=>'<div class="result">'+portrait(u)+'<span>'+u.name+' · '+u.kind+'</span><em>击退 '+u.kills+'</em><small>余 '+u.hp+'</small></div>').join('')
      html+='<div class="actions">'+action('log','逐步战况')+action('replay','整场回看')+action('restart','再战',true)+'</div><div class="actions">'+action('swap',leg?'试试行动条对决':'试试军团会战')+'</div>'
    }
    $('body').innerHTML=html
    if(!$('panel').open)$('panel').showModal()
    $('panel').scrollTop=0;cut()
  }
  function swap(m){
    mode=m
    history.replaceState(null,'',m===2?'#grid':m===3?'#legion':'#tempo')
    document.querySelector('main').classList.toggle('grid-play',m===2)
    if(mode===2){
      document.title='九宫布阵 ｜ 三国 · 起势'
      for(const el of document.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',+el.dataset.mode===2)
      grid.render()
      return
    }
    game=sessions[m]
    document.title=(m===3?'军团会战':'行动条对决')+' ｜ 三国 · 起势'
    paint=0;cut();render()
  }
  $('body').onclick=e=>{
    const key=e.target.closest('[data-act]')?.dataset.act
    if(!key)return
    if(key==='log'||key==='result'){show(key);return}
    $('panel').close()
    if(key==='restart'){game=sessions[mode]=fresh(mode);ready();render()}
    if(key==='swap')swap(mode===3?4:3)
    if(key==='replay'){
      game.view=War.create(mode);game.pending=game.history.slice();game.replay=true;game.paused=false;advance()
    }
  }
  $('close').onclick=()=>$('panel').close()
  $('panel').onclose=cut
  $('panel').onclick=e=>{if(e.target===$('panel'))$('panel').close()}
  $('help').onclick=()=>mode===2?grid.show('help'):show('help')
  $('log').onclick=()=>show('log')
  $('reset').onclick=()=>mode===2?grid.show('reset'):show('reset')
  $('confirm').onclick=confirm
  $('choices').onclick=e=>{
    const btn=e.target.closest('[data-choice]')
    if(!btn||btn.disabled)return
    game.selected=+btn.dataset.choice;buttons()
  }
  $('marks').onclick=e=>{
    const btn=e.target.closest('[data-unit]')
    if(!btn||btn.disabled||busy())return
    const id=+btn.dataset.unit
    if(id>=3)game.target=id
    else if(id===nextActor()){game.insert=null;game.selected=War.ai(game.state).choice}
    else{game.insert=id;game.selected=2}
    render()
  }
  $('auto').onclick=()=>{
    game.auto=!game.auto
    if(game.auto&&!busy()&&!game.state.over)perform(War.ai(game.state))
    else{if(game.auto)game.paused=false;cut();render()}
  }
  $('speed').onclick=()=>{speed=speed%3+1;$('speed').textContent=speed+'×';cut()}
  function setSound(){
    $('sound').innerHTML=icon(sound?'sound':'mute');$('sound').setAttribute('aria-pressed',sound);Theatre.setSound(sound)
  }
  $('sound').onclick=()=>{sound=!sound;setSound();if(sound)Theatre.cue('skill-unit')}
  document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>swap(+el.dataset.mode))
  window.addEventListener('hashchange',()=>swap(readMode()))
  new ResizeObserver(()=>{Theatre.resize();paint=0;hud()}).observe($('field'))
  setSound();swap(mode);requestAnimationFrame(loop)
})()
