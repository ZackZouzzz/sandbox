function GridUI(root,icon,portrait){
  const G=Formation,$=id=>document.getElementById(id)
  root.innerHTML=`
    <div class="g-field">
      <div class="sky"><div id="g-own" class="force"></div><div id="g-round" class="round"></div><div id="g-foe" class="force foe"></div></div>
      <div class="g-theatre">
        <div class="g-half friendly"><div class="g-rows"></div><div class="g-board" id="g-a"></div></div>
        <div id="g-vs">陣</div>
        <div class="g-half hostile"><div class="g-rows"></div><div class="g-board" id="g-b"></div></div>
        <canvas id="g-fx"></canvas>
      </div>
      <div id="g-tip" aria-live="polite"></div>
    </div>
    <div class="bottom g-bottom">
      <div id="g-line"><button class="small" data-do="log">${icon('log')}战况</button><div id="g-options"></div><button class="small" id="g-auto" data-do="auto"></button></div>
      <div id="g-control"><div id="g-text"></div><div id="g-cards"></div><button id="g-go" class="primary" data-do="go"></button></div>
    </div>
    <dialog id="g-panel"><div class="inside"><div class="dialoghead"><h2></h2><button data-do="close" aria-label="关闭">×</button></div><div id="g-body"></div></div></dialog>`
  for(const r of root.querySelectorAll('.g-rows'))r.innerHTML='<span>前</span><span>中</span><span>后</span>'
  const panel=$('g-panel'),canvas=$('g-fx'),ctx=canvas.getContext('2d')
  let state,pick,aim,selected,undo,layout,start,trace,compare,previous,frame,elapsed,landed,auto,paused,replay,index,view
  const sprites={},spells={}
  for(const u of G.create().units){
    const path=u.i<3?'figure-'+u.key:(u.side?'enemy':'ally')+'-'+u.key+'-poses'
    sprites[u.id]='../assets/effects/'+path+'.webp'
    if(u.i<3){
      const sheet=new Image(),src='../assets/effects/spell-'+u.key+'.webp'
      sheet.onload=()=>{spells[u.id]=sheet}
      sheet.src=typeof offline==='undefined'?src:offline[src]
    }
  }
  function init(slots,which=0){
    layout=which;state=G.create(slots);pick=0;aim=0;selected=null;undo=null;trace=[];index=0
    start=null;view=state;frame=null;paused=auto=replay=false;compare=previous
  }
  init()
  const cell=(side,p)=>$('gc-'+side+'-'+p)
  const pos=p=>['前','中','后'][G.depth(p)]+['左','中','右'][G.lane(p)]
  const button=(k,t,prime=false)=>'<button data-do="'+k+'" class="'+(prime?'primary':'')+'">'+t+'</button>'
  const slots=()=>state.units.slice(0,7).map(u=>u.slot)
  const victimCount=(u,a)=>u?G.targets(state,u,a).length:0
  const active=()=>!frame&&!state.over
  const moveable=()=>active()&&!auto&&(!undo||state.round===1)
  const getEnemy=()=>G.order(state,1)
  function team(i){
    const n=G.total(view,i)
    return '<strong>'+(i?'魏':'盟')+'</strong><div class="stats"><div class="team"><b>'+(i?'魏武军':'孙刘军')+'</b><em>'+n.toLocaleString('en-US')+'<small> / 3,500</small></em></div><div class="bar"><i style="width:'+n/35+'%"></i></div></div>'
  }
  function drawBoard(){
    $('g-own').innerHTML=team(0);$('g-foe').innerHTML=team(1)
    $('g-round').innerHTML='第<b>'+view.round+'</b>回合'
    const rival=getEnemy(),mine=state.units[pick],enemy=state.units[rival.id]
    for(const side of [0,1]){
      const caster=side?mine:enemy
      const area=frame?frame.casts.filter(c=>view.units[c.id].side!==side).flatMap(c=>c.zone):
        active()&&caster?G.range(state,caster,side?aim:rival.aim):[]
      const enabled=side?active()&&pick===2:moveable()
      $(side?'g-b':'g-a').innerHTML=Array.from({length:9},(_,p)=>{
        const u=G.at(view,side,p),acting=frame?frame.casts.some(c=>c.id===u?.id):active()&&u?.id===(side?rival.id:pick)
        const classes=['g-cell',area.includes(p)?'zone':'',u?'':'open',!side&&p===selected?'selected':'',acting&&u?'acting':'',
          frame&&landed&&frame.fx.some(f=>view.units[f.t].side===side&&view.units[f.t].slot===p)?'hurt':'']
        const label=(side?'敌军':'我军')+pos(p)+(u?u.name+u.hp+'人':'空位')+(area.includes(p)?side?'命中区':'危险区':'')
        const art=u?u.i<3?'<img class="g-figure" src="'+sprites[u.id]+'" alt="">':
          '<div class="g-rank '+u.key+'">'+[0,1,2].map(i=>'<i style="background-image:url('+sprites[u.id]+');'+(i*3>=Math.ceil(9*u.hp/u.max)?'visibility:hidden':'')+'"></i>').join('')+'</div>':''
        return '<button class="'+classes.join(' ')+'" aria-label="'+label+'" style="--d:'+G.depth(p)+';--l:'+G.lane(p)+'" '+
          'id="gc-'+side+'-'+p+'" data-place="'+p+'" data-side="'+side+'" '+(enabled?'':'disabled')+'>'+
          (u?'<div class="g-art">'+art+'</div><div class="g-name"><b>'+u.name+'</b><span>'+u.hp+'</span><i><em style="width:'+100*u.hp/u.max+'%"></em></i></div>':
            '<span class="vacant">'+(!side&&selected!==null?'＋':'◇')+'</span>')+
          (area.includes(p)?'<span class="corner">'+(side?'✦':'!')+'</span>':'')+'</button>'
      }).join('')
    }
  }
  const soldierTips=['同路贯穿三格','横扫最近一排','点敌格选两行两列','置于前排可挡贯穿与骑兵','优先绕后突袭同路后军','追射残兵，半血以下增伤','保护正后方一格，减伤 45%']
  function controls(){
    if(active()&&pick===null)pick=G.order(state,0).id
    const wait=active(),u=state.units[pick],foe=getEnemy(),en=state.units[foe.id],count=victimCount(u,aim)
    const ready=G.available(state,0)
    $('g-auto').innerHTML=icon(auto?'pause':'auto')+(auto?'手动':'自动')
    $('g-auto').disabled=replay||!!state.over
    $('g-auto').setAttribute('aria-pressed',auto)
    $('g-go').disabled=wait&&pick!==null&&!count
    $('g-go').textContent=frame?(paused?'继续':'暂停'):state.over?'查看战报':state.round===1?'开战':'出击'
    let tip='',title='',note='',opts=''
    if(frame){
      title=(replay?'回看 · ':'')+(paused?'已暂停':frame.title)
      note='第 '+frame.round+' 回合'
      tip=frame.casts.map(c=>view.units[c.id].name+' · '+c.name).join('　')||frame.title
      opts=frame.fx.length?'我军损兵 '+damage(frame,0)+'　·　敌军损兵 '+damage(frame,1):'九宫布阵'
    }else if(state.over){
      title='战局已定 · '+state.over;note='第 '+state.round+' 回合'
      tip='我军损兵 '+(3500-G.total(state,0))+'　敌军损兵 '+(3500-G.total(state,1))
      opts=button('redo','换阵再战')+button('replay','回看')
    }else{
      const moving=G.at(state,0,selected)
      title=moving?'换位 · '+moving.name:en?'敌策 · '+G.skill(en):'敌将暂未出招'
      note=moving?soldierTips[moving.i]:(u?u.name+' · '+soldierTips[u.i]+'，命中 '+count+' 队':'本轮由兵团自动出击')
      tip=moving?'再点一个我方格子移动或交换，点原位取消':!count&&u?'此路无敌军，移动赵云或改选战法':
        (!u&&ready.length&&!undo?'移赵云至有敌军的一路':undo&&state.round!==1?'本轮已换位':state.round===1?'点我军两格换位':'本轮可换位一次')+'　<span>红框避险</span> · <b>金框命中</b>'
      opts=state.round===1?G.layouts.map((o,i)=>'<button data-layout="'+i+'" aria-pressed="'+(i===layout)+'">'+o.name+'</button>').join(''):
        '<span>第 '+state.round+' / 8 回合</span>'
      if(undo)opts+=button('undo','撤销')
    }
    $('g-tip').innerHTML=tip
    $('g-text').innerHTML='<b>'+title+'</b><span>'+note+'</span>'
    $('g-options').innerHTML=opts
    $('g-cards').innerHTML=view.units.slice(0,3).map(v=>{
      const available=ready.some(h=>h.id===v.id)
      const current=frame?frame.casts.some(c=>v.id===c.id):wait&&v.id===pick
      const label=!v.hp?'溃败':!wait?v.name:!available?'休整一轮':v.name+' · '+['一路','一排','四格'][v.id]
      return '<button class="choice '+(current?'chosen':'')+'" data-pick="'+v.id+'" aria-pressed="'+current+'" '+(wait&&available?'':'disabled')+'><img src="'+portrait(v)+'" alt=""><b>'+G.skill(v)+'</b><small>'+label+'</small></button>'
    }).join('')
  }
  const damage=(f,side)=>f.fx.reduce((n,v)=>n+(f.snap.units[v.t].side===side?v.loss:0),0)
  function render(){controls();drawBoard()}
  function exchange(from,to){
    const before=slots(),old=layout
    if(moveable()&&G.move(state,from,to)){
      undo={before,old};layout=-1;Theatre.cue('skill-unit')
    }
    selected=null;render()
  }
  function choose(id){
    pick=id;selected=null
    aim=id===2?G.bestAim(state,state.units[2]):0
  }
  function execute(){
    if(!active())return
    const o=auto?G.autoOrder(state,state.round===1||!undo):{id:pick,aim}
    const frames=G.play(state,o)
    if(!frames.length)return
    if(!start)start={slots:slots(),layout}
    selected=null;trace.push(...frames);advance()
  }
  function advance(){
    frame=trace[index++];elapsed=0;landed=false
    if(frame){
      if(frame.casts.length)Theatre.cue(frame.title==='战法'?(frame.casts.some(c=>view.units[c.id].i===2)?'cast-fire':'cast-charge'):'skill-unit')
      view=index>1?trace[index-2].snap:frame.snap
      if(!frame.casts.length)view=frame.snap
      render();return
    }
    index=trace.length
    state=G.next(trace);view=state;undo=null
    if(state.over){
      if(!replay)previous={loss:3500-G.total(state,0),outcome:state.over,layout:start.layout}
      auto=false;replay=false
      if(state.over==='胜利')Theatre.cue('victory')
      render();show('result')
    }else{
      const o=G.order(state,0)
      choose(o.id)
      if(auto)execute()
      else render()
    }
  }
  function runReplay(){index=0;paused=false;replay=true;advance()}
  function tick(dt){
    if(!frame||paused||panel.open)return
    elapsed+=dt
    const p=Math.min(1,elapsed/(frame.fx.length?(frame.title==='战法'?1550:1280):570))
    if(!landed&&p>=.54){
      landed=true;view=frame.snap;drawBoard()
      if(frame.fx.length)Theatre.cue(frame.title==='战法'?'critical':'strike')
    }
    if(!Theatre.reduced.matches)for(const cast of frame.casts){
      const v=view.units[cast.id],el=cell(v.side,v.slot)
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
      const v=frame.snap.units[id],r=cell(v.side,v.slot).getBoundingClientRect()
      return [r.left-rect.left+r.width*.5,r.top-rect.top+r.height*.44]
    }
    const motion=!Theatre.reduced.matches
    if(p<.54&&motion){
      const t=Math.min(1,p/.54)
      for(const f of frame.fx){
        const [x,y]=posOf(f.a),[tx,ty]=posOf(f.t),u=frame.snap.units[f.a]
        const color=u.side?'#ff864b':'#73ffde'
        ctx.beginPath()
        for(let j=0;j<=12;j++){
          const k=t*(.5+j/24)
          ctx.lineTo(x+(tx-x)*k,y+(ty-y)*k-Math.sin(k*Math.PI)*(u.i===5||u.i===2?58:9))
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
        for(const f of frame.fx.filter(f=>f.a===cast.id)){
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
        const [x,y]=posOf(id),hits=frame.fx.filter(f=>f.t===id)
        const label=frame.snap.units[id].hp?hits.find(f=>f.reason)?.reason:'溃败'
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
    panel.querySelector('h2').textContent=({reset:'重置九宫布阵',help:'九宫布阵 · 玩法',result:'演武 · '+state.over,log:'战况记录'})[which]
    let html=''
    if(which==='help')html=`
      <p><b>先看红框，再摆阵。</b>红框是敌方下一招的范围，金框是你的战法。两边最靠近战场中央的一排是前排。</p>
      <p>先点我军一格，再点空格移动或点另一队交换。开战前不限次数，之后每轮可换一次。也可拖动布阵。</p>
      <p><b>每轮选一将出招</b>，下轮该将休整。仅剩一将时可连续施法。赵云沿自身所在一路贯穿，关羽横扫最近一排，周瑜点选敌格火攻相邻四格。</p>
      <p><b>兵团自动协战</b>。前排矛兵使本路后方受到的贯穿伤害减半，同路矛兵还可截骑反击。骑兵绕后，弓兵追射残兵。工兵使正后方一格减伤 45%，对敌方工兵额外造成 65% 伤害。</p>
      <p>同阶段双方同时出手。击溃全军或第八轮后余兵多者获胜。战报可回看，也可以换阵对比。刷新后重开，不影响正式游戏。</p>`
    if(which==='reset')html='<p>本场战况将清空，另两种演武不受影响。</p><div class="actions">'+button('close','返回')+button('reset','重置',true)+'</div>'
    if(which==='result'){
      const ownLoss=3500-G.total(state,0),delta=compare?compare.loss-ownLoss:0
      html='<p>'+(G.layouts[start.layout]?.name||'自定阵')+' · '+state.round+' 回合<br>我军损兵 <b>'+ownLoss+'</b>　敌军损兵 <b>'+(3500-G.total(state,1))+'</b></p>'
      if(compare)html+='<p>上场'+compare.outcome+'，损兵 '+compare.loss+'。本场<b>'+(delta===0?'战损相同':(delta>0?'少损 ':'多损 ')+Math.abs(delta)+' 人')+'</b></p>'
      for(const u of state.units.slice(0,7))html+='<div class="result"><span>'+u.name+'</span><em>击退 '+u.kills+'</em><small>余 '+u.hp+'</small></div>'
      const saves=trace.flatMap(f=>f.fx).filter(f=>f.t<7&&/工兵掩护|矛墙|截骑/.test(f.reason))
      html+='<p>我军本场触发 '+saves.length+' 次防护。'+(saves.length?'可在战况中查看具体格位和减伤来源。':'试试前排架矛，把工兵放在主将前一格。')+'</p>'
      html+='<div class="actions">'+button('log','逐步战况')+button('replay','整场回看')+button('redo','换阵再战',true)+'</div>'
    }
    if(which==='log'){
      const log=trace.slice(0,index-(frame&&!landed?1:0)).filter(f=>f.fx.length).reverse()
      html=log.map(f=>'<div class="entry"><b>第 '+f.round+' 回合 · '+f.title+'</b><small>'+f.casts.map(c=>f.snap.units[c.id].name+' · '+c.name).join('　')+'</small>'+
        f.fx.map(x=>{const a=f.snap.units[x.a],t=f.snap.units[x.t];return '<small>'+(a.side?'敌':'我')+a.name+' → '+t.name+'（'+pos(t.slot)+'） −'+x.loss+' '+x.reason+'</small>'}).join('')+'</div>').join('')||'<p>开战后可查阅实际命中、截击与减伤。</p>'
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
    if(op==='go'){
      if(frame)paused=!paused
      else if(state.over){show('result');return}
      else{Theatre.cue('skill-unit');execute();return}
    }
    if(op==='auto'){
      auto=!auto;paused=false
      if(!frame&&auto){execute();return}
    }
    if(op==='reset')init()
    if(op==='redo')init(start.slots,start.layout)
    if(op==='replay'){runReplay();return}
    if(op==='undo'&&undo){
      undo.before.forEach((p,i)=>state.units[i].slot=p)
      layout=undo.old;undo=null;selected=null
    }
    if(d.layout!==undefined){
      layout=+d.layout;state=G.create(G.layouts[layout].slots);view=state;undo=null;selected=null
    }
    if(d.pick!==undefined)choose(+d.pick)
    if(d.place!==undefined){
      const p=+d.place
      if(+d.side){aim=p;selected=null}
      else if(selected!==null){exchange(selected,p);return}
      else if(G.at(state,0,p))selected=p
    }
    render()
  }
  let drag=null,suppress=0
  root.addEventListener('pointerdown',e=>{
    const btn=e.target.closest('[data-side="0"]')
    if(moveable()&&btn&&G.at(state,0,+btn.dataset.place)){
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
      const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-side="0"]')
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
  return {render,tick,show}
}
