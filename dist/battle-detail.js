(() => {
  const b=globalThis.SanguoBattle;
  const g=globalThis.Sanguo;
  const media=globalThis.SanguoMedia;
  const dialog=document.getElementById('battle-detail');
  const speeds=[.5,1,1.5,2];
  let session=null;
  let trigger=null;

  const get=id=>dialog.querySelector('#duel-'+id);
  function setText(id,value) {
    const node=get(id);
    if (node.textContent!==value) node.textContent=value;
  }
  const pieces={wedge:[0,3,4,5,6],square:[0,1,3,4,6,7],crane:[0,1,5,6,7]};
  function available(now) {
    if (!session.live || g.state.mission!==session.report) return session.frames.length-1;
    const progress=b.progress(session.report,now);
    return session.frames.findLastIndex(frame=>frame.round<=progress.round);
  }
  function controls(now) {
    const last=session.frames.length-1;
    const canMove=session.index<available(now);
    get('previous').disabled=session.index===0;
    get('next').disabled=!canMove;
    setText('play',session.playing?'暂停':session.index===last?'重播':'播放');
    setText('speed',speeds[session.speed]+' 倍速');
    setText('counter',(session.index+1)+' / '+(session.live&&g.state.mission===session.report?'…':last+1));
    const clock=session.live&&g.state.mission===session.report;
    const progress=clock?b.progress(session.report,now):null;
    const status=progress?.phase==='march'?'行军中 · '+progress.seconds+' 秒后抵达':'自动交战 · 暂停仅影响画面';
    setText('mode',clock?status:session.live?'战斗已结算 · '+b.outcomes[session.report.outcome]:'战报回放');
  }
  function portrait(path, fallback) {
    return media.image(path,fallback,'duel-portrait');
  }
  function sidePanel(side,title,description,path,fallback) {
    return '<div class="duel-hud '+side+'">'+portrait(path,fallback)+'<div class="duel-identity"><strong>'+title+'</strong><small>'+description+'</small>'+
      '<div class="duel-health" role="progressbar" id="duel-bar-'+side+'" aria-label="'+(side==='ally'?'我方':'敌方')+'剩余兵力" aria-valuemin="0"><span></span></div>'+
      '<small class="duel-hptext" id="duel-hp-'+side+'"></small></div></div>';
  }
  function fighter(side,name,path,fallback) {
    return '<figure class="duel-fighter '+side+'">'+media.image(path,fallback,'fighter-art')+'<figcaption>'+name+'</figcaption></figure>';
  }
  function createShell(report) {
    const target=b.targets[report.targetId];
    const enemy=report.opponent||{name:target.enemy||target.name,formation:target.formation};
    const playerName=report.commander?.name||'青川军';
    const playerDesc=(report.commander?'Lv.'+report.commander.level:'无武将领军')+' · '+b.formations[report.formation].name;
    const enemyDesc='守军 · '+b.formations[enemy.formation].name;
    return '<div class="duel-top"><div><small id="duel-mode"></small><h2 id="duel-title">详细战斗 · '+target.name+'</h2></div><div class="duel-top-actions">'+
      '<button type="button" data-audio="effects" class="duel-button">战斗音效</button><button type="button" data-duel="close" class="duel-button" autofocus>返回简版</button></div></div>'+
      '<div class="duel-stage" id="duel-stage">'+
      '<div class="duel-landscape" aria-hidden="true">'+(media.effects.battlefield?'<img src="'+media.effects.battlefield+'" alt="">':'')+'</div>'+
      '<div class="duel-commanders">'+sidePanel('ally',playerName,playerDesc,media.portraits[report.commander?.asset],'军')+
      sidePanel('enemy',enemy.name,enemyDesc,media.effects.garrison,'守')+'</div>'+
      '<div class="duel-line"><div class="duel-array ally" id="duel-array-ally" aria-hidden="true"></div><div class="duel-array enemy" id="duel-array-enemy" aria-hidden="true"></div>'+
      fighter('ally',playerName,report.commander?media.effects.alliedFighter:null,'⚑')+
      fighter('enemy',target.enemy?enemy.name:enemy.name+'守军',media.effects.enemyFighter,'守')+'</div>'+
      '<div class="duel-impact" id="duel-impact" aria-hidden="true"><span></span><i></i><i></i><i></i><i></i><i></i></div>'+
      '<div class="duel-magic" aria-hidden="true"><i></i><i></i><i></i></div><div class="duel-skill" id="duel-skill" hidden></div>'+
      '<div class="duel-battle-caption" aria-live="polite"><span id="duel-round"></span><strong id="duel-event"></strong></div></div>'+
      '<div class="duel-rosters"><div id="duel-roster-ally"></div><div id="duel-roster-enemy"></div></div>'+
      '<footer class="duel-controls"><button type="button" class="duel-button" id="duel-previous" data-duel="previous">上一步</button>'+
      '<button type="button" class="duel-button primary" id="duel-play" data-duel="play">暂停</button>'+
      '<button type="button" class="duel-button" id="duel-next" data-duel="next">下一步</button>'+
      '<button type="button" class="duel-button" id="duel-speed" data-duel="speed">1 倍速</button><span id="duel-counter"></span></footer>'+
      '<p class="duel-rules">'+(report.rounds.some(frame=>frame.hits)?'同回合双方同时出手，画面依次展示命中。':'历史战报按已记录的回合伤亡与技能播放。')+'</p>';
  }
  function unitsText(roster) {
    if (!roster) return '本战报未记录兵种明细';
    const units=b.unitIds.filter(id=>roster[id]>0);
    return units.length?units.map(id=>b.unitTypes[id].name+' '+roster[id]).join(' · '):'阵列已清空';
  }
  function shots(formation,roster,count,opening) {
    const active=pieces[formation]||pieces.square;
    const currentSlots=Math.ceil(count/opening*active.length);
    const unitOrder=roster?b.unitIds.filter(id=>roster[id]>0).sort((a,z)=>roster[z]-roster[a]):[];
    return Array.from({length:9},(_,index)=>{
      const slot=active.indexOf(index);
      if (slot<0) return '<span></span>';
      if (slot>=currentSlots) return '<span class="duel-piece empty"></span>';
      const unit=unitOrder[slot%unitOrder.length];
      return '<span class="duel-piece present">'+(unit?media.image(media.units[unit],b.unitTypes[unit].short):'<i></i>')+'</span>';
    }).join('');
  }
  function sideState(side,count,start,roster,formation) {
    const bar=get('bar-'+side);
    bar.setAttribute('aria-valuemax',String(start));
    bar.setAttribute('aria-valuenow',String(count));
    bar.firstElementChild.style.width=(start?count/start*100:0)+'%';
    get('hp-'+side).textContent=count+' / '+start+' 人';
    const army=get('array-'+side);
    const lineup=shots(formation,roster,count,start);
    if (army.innerHTML!==lineup) army.innerHTML=lineup;
    get('roster-'+side).textContent=(side==='ally'?'我方 · ':'敌方 · ')+unitsText(roster);
  }
  function paint(sound=false) {
    const {report,frames,index}=session;
    const frame=frames[index];
    const target=b.targets[report.targetId];
    const commander=report.commander?.name||'青川军';
    const enemy=report.opponent?.name||target.enemy||target.name;
    sideState('ally',frame.player,frames[0].player,frame.playerUnits,report.formation);
    sideState('enemy',frame.enemy,frames[0].enemy,frame.enemyUnits,report.opponent?.formation||target.formation);
    get('round').textContent=frame.round?'第 '+frame.round+' 回合':'双方列阵';
    const stage=get('stage');
    stage.dataset.phase='';
    void stage.offsetWidth;
    stage.dataset.phase=frame.kind;
    stage.dataset.side=frame.side||'';
    stage.dataset.critical=String(Boolean(frame.critical));
    stage.dataset.skill=frame.skillKind||'';
    stage.dataset.hero=frame.kind==='skill'?(report.commander?.asset||''):'';
    get('impact').firstElementChild.textContent=frame.kind==='hit'?(frame.critical?'暴击 ':'')+'−'+frame.loss:'';
    const skill=get('skill');
    skill.hidden=frame.kind!=='skill';
    const fx=media.skillFx[report.commander?.asset]||media.effects.skill;
    skill.innerHTML=frame.kind==='skill'?(fx?'<img class="skill-effect" src="'+fx+'" alt="">':'')+'<span>'+frame.name+'</span>':'';
    if (frame.kind==='hit') get('event').textContent=(frame.side==='ally'?commander:enemy)+(frame.critical?' 暴击':' 命中')+' · '+(frame.side==='ally'?'敌方':'我方')+'损失 '+frame.loss+' 人'+(frame.critical?'（暴击多造成 '+frame.extra+' 人）':'');
    else if (frame.kind==='skill') get('event').textContent=commander+' 发动 '+frame.name;
    else get('event').textContent=frame.round?'回合结束':'等待交锋';
    if (sound) globalThis.SanguoAudio.timeFrame(frame);
  }
  function show(report,live,source,onClose) {
    if (!report || dialog.open) return;
    trigger=source;
    session={report,live,frames:b.battleTimeline(report),index:0,playing:true,speed:1,beatAt:Date.now()+720,onClose};
    dialog.innerHTML=createShell(report);
    globalThis.SanguoAudio.updateControls();
    dialog.showModal();
    document.body.classList.add('duel-open');
    paint();
    controls(Date.now());
  }
  function tick(now) {
    if (!session||!dialog.open) return;
    if (session.playing&&now>=session.beatAt&&session.index<available(now)) {
      session.index++;
      session.beatAt=now+Math.round(710/speeds[session.speed]);
      if (session.index===session.frames.length-1) session.playing=false;
      paint(true);
    }
    controls(now);
  }
  dialog.addEventListener('click',event=>{
    const action=event.target.closest('button')?.dataset.duel;
    if (!action || !session) return;
    if (action==='close') {dialog.close();return;}
    const now=Date.now();
    if (action==='speed') {
      session.speed=(session.speed+1)%speeds.length;
      get('stage').style.setProperty('--beat-visual',Math.round(570/speeds[session.speed])+'ms');
    }
    if (action==='previous'||action==='next') {
      session.playing=false;
      session.index=Math.max(0,Math.min(available(now),session.index+(action==='next'?1:-1)));
      paint(action==='next');
    }
    if (action==='play') {
      if (session.index===session.frames.length-1) {session.index=0;paint();}
      session.playing=!session.playing;
    }
    session.beatAt=now+Math.round(710/speeds[session.speed]);
    controls(now);
  });
  dialog.addEventListener('close',()=>{
    session?.onClose?.(session.frames[session.index].round);
    session=null;
    document.body.classList.remove('duel-open');
    const back=trigger?.isConnected?trigger:document.querySelector('[data-battle="detail"]')||document.getElementById('tab-battle');
    back?.focus({preventScroll:true});
    trigger=null;
  });
  globalThis.SanguoBattleDetail={show,tick};
})();
