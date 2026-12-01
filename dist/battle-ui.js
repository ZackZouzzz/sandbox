(() => {
  const g = globalThis.Sanguo;
  const b = globalThis.SanguoBattle;
  const {state} = g;
  const {formations, targets, outcomes, MIN_TROOPS, ROUND_MS} = b;
  let chosen = 'bandits';
  let formation = 'wedge';
  let count = null;
  let replay = null;
  const map = document.getElementById('battle-map');
  const mapPins = document.getElementById('battle-markers');
  const line = map.querySelector('line');
  const army = map.querySelector('.army-pin');
  const [originX,originY] = g.buildings.town.pos;

  function buildMarkers() {
    mapPins.innerHTML = Object.entries(targets).map(([id,target]) =>
      '<button class="marker enemy-marker" id="pin-'+id+'" data-target="'+id+'" aria-pressed="false" style="left:'+target.pos[0]+'%;top:'+target.pos[1]+'%"><span aria-hidden="true">⚑</span> '+target.name+' <small>'+target.kind+'</small></button>'
    ).join('');
  }

  function updateMap(now, active) {
    for (const item of mapPins.querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(active && item.dataset.target===(state.mission?.targetId ?? chosen)));
    }
    const mission = state.mission;
    map.hidden = !mission;
    if (!mission) return;
    const p = b.progress(mission,now);
    const [x,y] = targets[mission.targetId].pos;
    line.setAttribute('x2', x);
    line.setAttribute('y2', y);
    army.style.left = (originX+(x-originX)*p.fraction)+'%';
    army.style.top = (originY+(y-originY)*p.fraction)+'%';
    map.dataset.phase = p.phase;
  }

  const heading = (title,sub) => '<div class="detail"><span class="detail-icon battle-emblem" aria-hidden="true">軍</span><div><small>'+sub+'</small><h1>'+title+'</h1></div></div>';
  const lootText = loot => Object.entries(loot).map(([id,amount])=>g.resources[id][0]+' +'+amount).join(' · ');
  const button = (label,action,opts={}) => '<button class="btn'+(opts.main?'':' secondary')+'" data-battle="'+action+'" '+(opts.disabled?'disabled':'')+'>'+label+'</button>';
  const troopCount = () => count ?? Math.min(state.wallet.troops,16);
  function canDeploy() {
    const troops=troopCount();
    return !state.mission && Number.isInteger(troops) && troops>=MIN_TROOPS && troops<=state.wallet.troops;
  }
  function setup() {
    const target = targets[chosen];
    const form = formations[formation];
    const edge = form.beats===target.formation ? '我方阵型克制对手' :
      formations[target.formation].beats===formation ? '我方阵型被对手克制' : '双方阵型无克制';
    return heading('布阵出征','青川城 · 单队出征')+
      '<p class="desc">选择目标、阵型和参战兵力，队伍抵达后自动交战。</p>'+
      '<div class="section"><h2 class="section-title">出征目标</h2><div class="battle-choices targets">'+Object.entries(targets).map(([id,item])=>
        '<button id="target-'+id+'" class="battle-choice" data-target="'+id+'" aria-pressed="'+(id===chosen)+'"><strong>'+item.name+'</strong><small>'+item.kind+' · '+item.troops+' 人</small></button>'
      ).join('')+'</div><p class="hint">敌阵 '+formations[target.formation].name+' · 胜利战利品 '+lootText(target.loot)+'</p></div>'+
      '<div class="section"><h2 class="section-title">选择阵型</h2><div class="battle-choices formations">'+Object.entries(formations).map(([id,item])=>
        '<button id="formation-'+id+'" class="battle-choice" data-formation="'+id+'" aria-pressed="'+(id===formation)+'"><span class="formation-sign" aria-hidden="true">'+item.sign+'</span><strong>'+item.name+'</strong></button>'
      ).join('')+'</div><p class="hint">'+form.desc+' · <strong>'+edge+'</strong></p></div>'+
      '<div class="section"><label class="troop-field" for="battle-count"><span>参战兵力 <small>可用 '+state.wallet.troops+' 人</small></span>'+
      '<input type="number" id="battle-count" inputmode="numeric" step="1" min="'+MIN_TROOPS+'" max="'+Math.max(MIN_TROOPS,state.wallet.troops)+'" value="'+(Number.isFinite(troopCount())?troopCount():'')+'" '+(state.wallet.troops<MIN_TROOPS?'disabled':'')+'></label>'+
      (state.wallet.troops<MIN_TROOPS?'<p class="hint">至少需要 '+MIN_TROOPS+' 名士兵，先到军营训练并点兵入伍。</p>'+button('前往军营','camp'):
        '<button id="deploy-army" class="btn" data-battle="deploy" '+(canDeploy()?'':'disabled')+'>派队出征</button>')+'</div>'+
      reportList();
  }

  function reportList() {
    return '<div class="section"><h2 class="section-title">战报回放</h2>'+
      (state.reports.length?'<div class="battle-reports">'+state.reports.map((report,index)=>
        '<button class="battle-report" data-report="'+index+'" id="report-'+index+'"><span><strong>'+targets[report.targetId].name+' · '+outcomes[report.outcome]+'</strong><small>'+
        formations[report.formation].name+' · '+report.rounds.length+' 回合 · 归营 '+report.player+' 人</small></span><span>回放</span></button>'
      ).join('')+'</div>':'<p class="hint">第一次出征结束后可回看战斗。</p>')+'</div>';
  }
  function units(side, id, left, start) {
    const slots = {wedge:[0,3,4,5,6],square:[0,1,3,4,6,7],crane:[0,1,5,6,7]}[id];
    const visible = Math.ceil(left/start*slots.length);
    return '<div class="unit-formation '+side+'">'+Array.from({length:9},(_,index)=>{
      const position = slots.indexOf(index);
      return '<i class="'+(position<0?'vacant':position<visible?'soldier':'fallen')+'" aria-hidden="true"></i>';
    }).join('')+'</div>';
  }
  function scene(report, round) {
    const target = targets[report.targetId];
    const frame = report.rounds[round-1] || {player:report.count,enemy:target.troops};
    const phase = round ? '第 '+round+' 回合' : '双方列阵';
    return '<div class="battle-scene" role="group" aria-label="'+phase+'">'+
      '<div class="battle-lineup"><div><span>青川军</span><strong>'+frame.player+' 人</strong><small>'+formations[report.formation].name+'</small></div>'+
      '<b aria-hidden="true">对阵</b><div><span>'+target.name+'</span><strong>'+frame.enemy+' 人</strong><small>'+formations[target.formation].name+'</small></div></div>'+
      '<div class="battle-field'+(round?' clash':'')+'">'+units('ally',report.formation,frame.player,report.count)+
      '<span class="battle-cross" aria-hidden="true">×</span>'+units('foe',target.formation,frame.enemy,target.troops)+'</div>'+
      '<p class="round-note"><strong>'+phase+'</strong> · '+(round?'我方损失 '+frame.playersLost+' 人 · 敌方损失 '+frame.enemiesLost+' 人':'交战前兵力')+'</p></div>';
  }
  function result(report) {
    const loot = lootText(report.loot);
    return '<p class="battle-result"><strong>'+outcomes[report.outcome]+'</strong> · 损失 '+(report.count-report.player)+' 人'+(loot?' · '+loot:'')+'</p>';
  }
  function missionPane(now) {
    const report = state.mission;
    const p = b.progress(report,now);
    const title = {march:'行军中',fight:'自动交战',return:'正在归营',done:'出征结束'}[p.phase];
    const target = targets[report.targetId];
    const timing = p.phase==='march'?'预计 '+p.seconds+' 秒后抵达。':
      p.phase==='return'?'预计 '+p.seconds+' 秒后归营，归营后结算。':'';
    return heading(title, target.kind+' · '+target.name)+
      '<div class="mission-travel"><span>青川城</span><progress max="100" value="'+Math.round(p.fraction*100)+'" aria-label="行军路线进度"></progress><span>'+target.name+'</span></div>'+
      (timing?'<p class="hint mission-time">'+timing+'</p>':'')+
      (p.phase==='march'?'<p class="desc">'+report.count+' 人 · '+formations[report.formation].name+'</p>':scene(report,p.round))+
      (p.phase==='return'||p.phase==='done'?result(report):'');
  }
  function replayPane() {
    const {report,round,playAt} = replay;
    const last = round===report.rounds.length;
    return heading('战报回放',targets[report.targetId].name+' · '+outcomes[report.outcome])+
      scene(report,round)+
      '<div class="replay-control">'+button('上一回合','previous',{disabled:round===0})+
      button(playAt!==null?'暂停':last?'重播':'播放','play',{main:true})+
      button('下一回合','next',{disabled:last})+'</div>'+
      result(report)+
      button(state.mission?'返回当前出征':'返回布阵','back');
  }
  function render(now) {
    return replay ? replayPane() : state.mission ? missionPane(now) : setup();
  }
  function pickTarget(id) {
    chosen=id;
    replay=null;
  }
  function pickFormation(id) { formation=id; }
  function updateCount(input) {
    count = input.valueAsNumber;
    document.getElementById('deploy-army').disabled = !canDeploy();
  }
  function startReplay(index,now) {
    const report=state.reports[index];
    if (report) replay={report,round:0,playAt:now+ROUND_MS};
  }
  function control(action,now) {
    if (action==='deploy') {
      const message = g.deploy(chosen,formation,troopCount(),now);
      if (message) count=null;
      return message;
    }
    if (action==='back') replay=null;
    if (!replay) return '';
    if (action==='play') {
      if (replay.playAt!==null) replay.playAt=null;
      else {
        if (replay.round===replay.report.rounds.length) replay.round=0;
        replay.playAt=now+ROUND_MS;
      }
    }
    if (action==='previous'||action==='next') {
      replay.round += action==='previous'?-1:1;
      replay.playAt=null;
    }
    return '';
  }
  function tick(now) {
    if (replay) {
      if (replay.playAt!==null && now>=replay.playAt) {
        replay.round++;
        replay.playAt=replay.round<replay.report.rounds.length ? now+ROUND_MS : null;
      }
      return 'replay:'+replay.report.start+':'+replay.round+':'+(replay.playAt!==null);
    }
    const p = b.progress(state.mission,now);
    return p ? p.phase+':'+(p.seconds??p.round) : 'setup';
  }
  globalThis.SanguoBattleView = {buildMarkers,updateMap,render,pickTarget,pickFormation,updateCount,startReplay,control,tick};
})();
