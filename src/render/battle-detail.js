import {battleParties,castIdentity,battleCue,keyMoments,hitAccounting,matchingFrame,frameDuration,beats} from '../core/systems/battle-presentation';
import {encounterFor,chargeFrame} from '../core/systems/rematch';
import {initRedLab} from './red-riders-lab';
import {waterHit} from '../core/systems/waterfront';
import {openingHighlights} from '../core/systems/battle-strategy';
import {tacticText} from '../ui/garrison';
import {encounterScene,loadEncounterArt} from '../battlefield/encounter';

import {createUltimateCinema,preloadUltimatePoster} from './ultimate-cinema';
export function initDetailedView(){
  const b=globalThis.SanguoBattle,g=globalThis.Sanguo,media=globalThis.SanguoMedia;
  const dialog=document.getElementById('battle-detail'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const speeds=[1,2,3];
  const cutInDuration=900;
  let session=null,requestId=0;
  const get=id=>dialog.querySelector('#duel-'+id);
  const cinema=createUltimateCinema(()=>{if(session){session.stamp=0;schedule()}});
  document.addEventListener('click',event=>{
    const key=event.target.closest('[data-preview-ultimate]')?.dataset.previewUltimate;
    if(!key)return;
    const officer=g.heroes.find(h=>h.skills.some(s=>s.ultimate===key));
    const skill=officer?.skills.find(s=>s.ultimate===key);
    if(skill)cinema.show(key,officer.name,skill.name,skill.lore+' '+skill.description,true);
  });
  function setText(id,value){const node=get(id);if(node.textContent!==value)node.textContent=value}
  function progress(){
    return session.live?b.progress(g.field.attacks().find(m=>m.start===session.report.start&&m.targetId===session.report.targetId)||null,g.clockNow()):null;
  }
  function available(){
    const p=progress();
    return !session.simulation&&p&&p.phase!=='return'&&p.phase!=='done'?session.frames.findLastIndex(f=>f.round<=p.round):session.frames.length-1;
  }
  function sidePanel(side,title,description,path,fallback){
    return '<div class="duel-hud '+side+'">'+media.image(path,fallback,'duel-portrait')+'<div class="duel-identity"><strong>'+title+'</strong><small>'+description+'</small>'+
      '<div class="duel-health" role="progressbar" id="duel-bar-'+side+'" aria-label="'+(side==='ally'?'我方':'敌方')+'剩余兵力" aria-valuemin="0"><span></span></div>'+
      '<small id="duel-hp-'+side+'"></small></div></div>';
  }
  function shell(report,target){
    const enemy=report.opponent||{name:target.enemy||target.name,formation:target.formation};
    const parties=battleParties(report);
    const leader=report.commander,team=report.team||[],formation=b.formations[report.formation].name;
    const allyDesc=(leader?'Lv.'+leader.level+(leader.stars?' · '+leader.stars+'星':''):'无武将领军')+' · '+formation+(team.length>1?' · '+team.slice(1).map(h=>h.name).join('、'):'');
    return '<div class="duel-top"><div><small id="duel-mode"></small><h2 id="duel-title">详细战斗 · '+target.name+'</h2></div><div class="duel-top-actions">'+
      '<button type="button" data-audio="effects" class="duel-button">战斗音效</button><button type="button" data-duel="close" class="duel-button" autofocus>返回简版</button></div></div>'+
      '<div id="duel-march" hidden><span id="duel-march-route"></span><progress id="duel-march-progress" max="1" aria-label="行军进度"></progress><button type="button" class="duel-button" data-duel="simulate">立即查看推演</button></div>'+
      '<div class="duel-stage" id="duel-stage"><canvas id="duel-field" aria-label="双方将领与部队的斜视战场"></canvas><div class="duel-commanders">'+
      sidePanel('ally',leader?.name||'青川军',allyDesc,media.portraits[parties.ally[0].asset]||'./assets/effects/ally-commander.webp','军')+
      sidePanel('enemy',enemy.name,(enemy.team?enemy.team.slice(1).map(h=>h.name).join('、'):'守军')+' · '+b.formations[enemy.formation].name,media.portraits[parties.enemy[0].asset]||'./assets/effects/enemy-commander.webp','守')+'</div>'+
      '<div id="duel-cut-in" hidden></div><img id="duel-cast-art" class="skill-effect" hidden alt=""><div class="duel-battle-caption" aria-live="polite"><span id="duel-speaker"></span><span id="duel-round"></span><strong id="duel-event"></strong></div></div>'+
      '<div class="duel-rosters"><div id="duel-roster-ally"></div><div id="duel-roster-enemy"></div></div>'+
      '<button type="button" class="duel-button" data-duel="swap" hidden></button><div id="duel-moments" aria-label="关键回合"></div>'+
      '<input type="range" min="0" step="1" value="0" id="duel-seek" aria-label="战斗回放进度">'+
      '<footer class="duel-controls"><button type="button" class="duel-button" id="duel-previous" data-duel="previous">上一步</button>'+
      '<button type="button" class="duel-button primary" id="duel-play" data-duel="play">暂停</button>'+
      '<button type="button" class="duel-button" id="duel-next" data-duel="next">下一步</button>'+
      '<button type="button" class="duel-button" id="duel-speed" data-duel="speed">1 倍速</button><button type="button" class="duel-button" id="duel-skip" data-duel="skip">跳过战斗直达战报</button><span id="duel-counter"></span></footer>'+
      '<p class="duel-rules">同回合双方同时出手，画面依次展示命中。'+(Math.max(report.count,enemy.troops||0)>16?'大编制以小队展示。':'')+'</p>';
  }
  function controls(){
    const cap=available(),last=session.frames.length-1,p=progress();
    get('previous').disabled=session.index===0;get('next').disabled=session.index>=cap;
    setText('play',session.playing?'暂停':session.index===last?'重播':'播放');
    setText('speed',speeds[session.speed]+' 倍速');setText('counter',(session.index+1)+' / '+(p?'…':last+1));
    const jumps=session.moments.filter(m=>m.index<=cap);
    const key=jumps.length+'|'+(session.other?.comparison||'');
    if(key!==session.momentKey){
      session.momentKey=key;
      get('moments').innerHTML=jumps.map(m=>'<button type="button" class="duel-button" data-duel="jump" value="'+m.index+'">'+m.label+'</button>').join('');
      const swap=dialog.querySelector('[data-duel=swap]');swap.hidden=!session.other;
      if(session.other)swap.textContent='同回合看方案 '+session.other.comparison;
    }
    const seek=get('seek');seek.max=cap;seek.disabled=!cap;seek.value=session.index;
    const marching=p?.phase==='march'&&!session.simulation;
    get('march').hidden=!marching;
    if(marching){
      setText('march-route','青川城 ⟶ '+session.target.name+' · '+p.seconds+' 秒后抵达');
      get('march-progress').value=p.fraction;
    }
    get('skip').disabled=session.live&&!session.simulation&&p?.phase!=='return'&&p?.phase!=='done'&&!!p;
    get('skip').textContent=session.simulation?'跳至推演结果':'跳过战斗直达战报';
    const status=p?.phase==='march'?'行军中 · '+p.seconds+' 秒后抵达':p?.phase==='return'?'正在归营':'自动交战';
    const settled=session.frames[session.index].kind==='end';
    setText('mode',session.simulation?(settled?'推演结果 · '+b.outcomes[session.report.outcome]:'行军推演 · 实际部队继续行军'):p?status:settled?'战斗已结算 · '+b.outcomes[session.report.outcome]:session.report.comparison?'第 1 场推演 · '+b.outcomes[session.report.outcome]+' · 我军损失 '+(session.report.count-session.report.player)+' 人':'战报回放');
  }
  function sideState(side,count,opening,roster){
    const bar=get('bar-'+side);bar.setAttribute('aria-valuemax',opening);bar.setAttribute('aria-valuenow',count);
    bar.firstElementChild.style.width=(opening?100*count/opening:0)+'%';
    setText('hp-'+side,count+' / '+opening+' 人');
    const units=roster?b.unitIds.filter(k=>roster[k]>0).map(k=>b.unitTypes[k].name+' '+roster[k]).join(' · ')||'阵列已清空':'本战报未记录兵种明细';
    setText('roster-'+side,(side==='ally'?'我方 · ':'敌方 · ')+units);
  }
  function clearCutIn(){
    const panel=get('cut-in');
    panel.hidden=true;panel.replaceChildren();
    session.cutInUntil=0;
  }
  function showCutIn(frame,caster){
    const panel=get('cut-in'),officer=g.heroes.find(h=>h.asset===caster?.asset);
    if(!officer)return;
    const key=frame.ultimate||officer.skills.find(skill=>skill.ultimate)?.ultimate;
    if(key){
      const art=new Image();
      art.alt='';art.hidden=true;
      art.onload=()=>{if(art.parentElement===panel)art.hidden=false;};
      art.src='./assets/ultimates/'+key+'.webp';
      panel.append(art);
    }
    const label=document.createElement('div'),name=document.createElement('small'),skill=document.createElement('strong');
    name.textContent=caster.name;skill.textContent=frame.name;
    label.append(name,skill);panel.append(label);panel.hidden=false;
    session.cutInUntil=performance.now()+cutInDuration;
  }
  function commit(index,playSound=false,film=false){
    const {frames,report,target}=session;session.index=index;
    const frame=frames[index],caster=castIdentity(session.parties,frame);
    const enemyForm=report.rounds[Math.max(0,frame.round-1)]?.enemyFormation;
    if(enemyForm)dialog.querySelector('.duel-hud.enemy .duel-identity small').textContent=(session.parties.enemy.slice(1).map(h=>h.name).join('、')||'守军')+' · '+b.formations[enemyForm].name;
    sideState('ally',frame.player,frames[0].player,frame.playerUnits);
    sideState('enemy',frame.enemy,frames[0].enemy,frame.enemyUnits);
    setText('round',frame.kind==='end'?'':frame.round?'第 '+frame.round+' 回合':'双方列阵');
    const opening=frame.kind==='start'?openingHighlights(report.strategy):[];
    let message=opening.join(' ／ ')||'等待交锋';
    get('event').classList.toggle('strategy-opening',opening.length>0);
    if(frame.kind==='hit')message=(frame.side==='ally'?'我军':'敌军')+(frame.critical?' 暴击':' 命中')+' · '+(frame.side==='ally'?'敌方':'我方')+'损失 '+frame.loss+' 人'+(frame.critical?'（暴击多造成 '+frame.extra+' 人）':'');
    const sideLabel=report.practice?(frame.side==='enemy'?'对手 · ':'我军 · '):'';
    if(frame.kind==='skill')message=sideLabel+caster.name+' · '+frame.name+(frame.detail?' · '+frame.detail:'');
    if(frame.kind==='round')message='回合结束';
    if(frame.kind==='end')message='战局已定 · '+({win:'我军大胜',loss:'战败撤退',draw:'双方罢兵'}[report.outcome]||'战斗结束');
    const cue=battleCue(report,frame);
    if(cue)message=cue.title+' · '+cue.detail+' · '+hitAccounting(frame);
    else if(frame.water)message+=' · '+waterHit(frame.water);
    const speaker=get('speaker');
    speaker.innerHTML=caster?.asset?media.image(media.portraits[caster.asset],caster.name,'duel-cast-face'):'';
    speaker.dataset.officer=caster?.asset||'';
    get('field').dataset.cue=cue?.id||'';
    if(frame.tactic)message+=' · '+tacticText(frame.tactic,b.unitTypes);
    const effect=get('cast-art'),path=frame.kind==='skill'&&media.skillFx[caster?.asset];
    effect.hidden=!path;if(path && effect.getAttribute('src')!==path)effect.src=path;
    clearCutIn();
    if(film&&frame.kind==='skill')showCutIn(frame,caster);
    const prev=frames[Math.max(0,index-1)];
    const landed=frame.kind==='hit'&&(frame.side==='enemy'?prev.enemy:prev.player)>0;
    if(playSound&&landed&&!reduce.matches){
      session.shake?.cancel();
      session.shake=get('field').animate([{transform:'translateX(0)'},{transform:'translateX(-4px)'},{transform:'translateX(3px)'},{transform:'translateX(-1px)'},{transform:'translateX(0)'}],{duration:120});
    }else if(frame.kind==='end')session.shake?.cancel();
    setText('event',message);
    if(playSound&&(frame.kind!=='hit'||landed))globalThis.SanguoAudio.timeFrame(frame,cue);
  }
  function render(){
    const {frames,position,art,draw}=session;
    const to=Math.ceil(position),phase=position%1||1;
    draw(art,frames[to],frames[Math.max(0,to-1)],phase,reduce.matches,position);
  }
  function schedule(){
    if(!requestId&&!cinema.open()&&session?.playing&&!document.hidden&&session.position<available())requestId=requestAnimationFrame(animate);
  }
  function animate(stamp){
    requestId=0;if(!session?.playing||!dialog.open)return;
    if(session.cutInUntil&&stamp<session.cutInUntil){session.stamp=stamp;schedule();return;}
    if(session.cutInUntil)clearCutIn();
    const delta=session.stamp?Math.min(stamp-session.stamp,90):0;
    session.stamp=stamp;
    const cap=Math.min(available(),session.clipEnd??Infinity);
    const next=session.frames[Math.min(Math.floor(session.position)+1,session.frames.length-1)];
    session.position=Math.min(cap,session.position+delta*speeds[session.speed]/frameDuration(session.report,next));
    if(cap===session.frames.length-1&&session.position>=cap-1&&session.clipEnd==null)session.position=cap;
    const to=Math.ceil(session.position);
    const beat=session.frames[to].kind==='skill'?beats.release:beats.impact;
    const index=session.position>=to-1+beat?to:Math.max(0,to-1);
    if(index!==session.index){commit(index,true,true);controls()}
    render();
    if(session.position>=session.frames.length-1||session.position===session.clipEnd){session.playing=false;session.clipEnd=null;controls()}
    if(session.position>=cap)session.stamp=0;
    schedule();
  }
  function seek(index,playSound=false,film=true){
    session.clipEnd=null;session.playing=false;session.stamp=0;session.position=Math.max(0,Math.min(index,available()));
    commit(session.position,playSound,film);render();controls();
  }
  function show(report,live,trigger,onClose,startFrame=0,other=null,swap=false,focusCharge=false){
    if(!report||(dialog.open&&!swap))return;
    if(swap){session.shake?.cancel();session.resize.disconnect();cancelAnimationFrame(requestId);requestId=0;cinema.close();}
    const target=b.reportTarget(report),frames=b.battleTimeline(report);
    const last=frames.at(-1);
    frames.push({kind:'end',round:last.round+1,player:last.player,enemy:last.enemy,
      playerUnits:last.playerUnits,enemyUnits:last.enemyUnits});
    dialog.innerHTML=shell(report,target);
    if(encounterFor(report)&&!live&&!trigger?.closest('.red-lab')){
      const action=document.createElement('button');action.type='button';action.className='duel-button';action.dataset.duel='red-lab';action.textContent='换兵换阵再战';
      get('moments').before(action);
    }
    if(report.comparison){
      dialog.querySelector('#duel-title').textContent='配队演武 · 方案 '+report.comparison+' · '+target.name;
      dialog.querySelector('[data-duel=close]').textContent='返回配队对比';
    }else if(report.weekly){
      dialog.querySelector('#duel-title').textContent='江东周战役 · '+target.name;
      dialog.querySelector('[data-duel=close]').textContent='返回周战报';
    }else if(report.practice)dialog.querySelector('[data-duel=close]').textContent='返回演武复盘';
    if(trigger?.closest('.red-lab'))dialog.querySelector('[data-duel=close]').textContent='返回复战对比';
    globalThis.SanguoAudio.updateControls();
    if(!dialog.open)dialog.showModal();document.body.classList.add('duel-open');
    const draw=encounterScene(get('field'),report,target,frames);
    const owner=session={report,target,frames,parties:battleParties(report),moments:keyMoments(report,frames),other,trigger,onClose,live,index:0,position:0,stamp:0,playing:!reduce.matches,speed:0,art:{},draw,cutInUntil:0,simulation:false};
    const activeOfficers=new Set(frames.filter(f=>f.kind==='skill').map(f=>castIdentity(owner.parties,f)?.asset));
    for(const hero of g.heroes)if(activeOfficers.has(hero.asset))preloadUltimatePoster(hero.skills.find(s=>s.ultimate)?.ultimate);
    owner.resize=new ResizeObserver(()=>{if(session===owner)render()});owner.resize.observe(get('field'));
    if(focusCharge&&chargeFrame(b,report)>=0)playCharge(chargeFrame(b,report));
    else if(startFrame>0||swap)seek(startFrame,!swap);
    else {commit(0);controls();render();schedule();}
    let pendingPaint=false;
    loadEncounterArt(report,target,media,(key,image)=>{
      if(session!==owner)return;
      owner.art[key]=image;
      if(pendingPaint)return;
      pendingPaint=true;
      requestAnimationFrame(()=>{pendingPaint=false;if(session===owner)render()});
    });
  }
  function playCharge(index){
    if(reduce.matches){seek(index,false,false);return;}
    seek(index-1,false,false);session.clipEnd=index;session.playing=true;controls();schedule();
  }
  const openRedLab=initRedLab(b,(report,source)=>show(report,false,source,null,0,null,false,true));
  document.addEventListener('click',e=>{
    const entry=e.target.closest('[data-red-training],[data-water-training]');
    if(entry)openRedLab(null,entry,entry.hasAttribute('data-water-training')?'huochuan':'chiying');
  });
  function tick(){
    if(!session||!dialog.open)return;
    if(session.cutInUntil&&performance.now()>=session.cutInUntil&&!session.playing)clearCutIn();
    controls();schedule();
  }
  dialog.addEventListener('input',e=>{if(session&&e.target.id==='duel-seek')seek(e.target.valueAsNumber)});
  dialog.addEventListener('click',e=>{
    const action=e.target.closest('button')?.dataset.duel;if(!action||!session)return;
    if(action==='jump'){
      const button=e.target.closest('button'),index=Number(button.value);
      if(session.frames[index].water?.label&&session.frames[index].water.label===encounterFor(session.report)?.skill){playCharge(index);return;}
      if(button.textContent.includes('暴击 · 损兵')&&!reduce.matches){
        seek(index-1,false,false);session.playing=true;controls();schedule();
      }else seek(index,true);
      return;
    }
    if(action==='swap'&&session.other){
      const {other,report,trigger,frames,index}=session;
      const at=matchingFrame(b.battleTimeline(other),frames[index]);
      show(other,false,trigger,null,at,report,true);
      dialog.querySelector('[data-duel=swap]')?.focus({preventScroll:true});return;
    }
    if(action==='red-lab'){
      const {report,trigger}=session;dialog.close();openRedLab(report,trigger);return;
    }
    if(action==='simulate'&&progress()?.phase==='march'){
      session.simulation=true;seek(0,false,false);
      session.playing=!reduce.matches;controls();schedule();return;
    }
    if(action==='skip'){
      seek(session.frames.length-1,false,false);
      const recorded=g.state.reports.some(r=>r.start===session.report.start&&r.targetId===session.report.targetId);
      if(!session.simulation&&(!session.live||recorded))dialog.close();
      return;
    }
    if(action==='close'){dialog.close();return}
    if(action==='speed')session.speed=(session.speed+1)%speeds.length;
    if(action==='previous'||action==='next')seek(session.index+(action==='next'?1:-1),action==='next');
    if(action==='play'){
      if(!session.playing&&session.position>=session.frames.length-1)seek(0);
      session.playing=!session.playing;session.stamp=0;
    }
    controls();schedule();
  });
  reduce.addEventListener('change',()=>{if(session)seek(session.index)});
  document.addEventListener('visibilitychange',()=>{if(session){session.stamp=0;if(!document.hidden)schedule()}});
  dialog.addEventListener('close',()=>{
    if(!session)return;
    cinema.close();
    const {onClose,index,frames,trigger,resize,report,shake}=session;session=null;
    shake?.cancel();
    cancelAnimationFrame(requestId);requestId=0;resize.disconnect();
    document.body.classList.remove('duel-open');onClose?.(Math.min(frames[index].round,report.rounds.length),index===frames.length-1);
    (trigger?.isConnected?trigger:document.querySelector('[data-battle="detail"]')||document.getElementById('tab-battle'))?.focus({preventScroll:true});
  });
  globalThis.SanguoBattleDetail={show,tick,openRedLab};
}
