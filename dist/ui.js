(() => {
  const g = globalThis.Sanguo;
  const battle = globalThis.SanguoBattleView;
  const media = globalThis.SanguoMedia;
  const audio = globalThis.SanguoAudio;
  const {unitTypes,unitIds} = globalThis.SanguoBattle;
  const {resources, buildings, heroes, tasks, state} = g;
  const $ = id => document.getElementById(id);
  const pane = $('pane');
  const tabs = $('tabs');
  const paths = {
    town:'M3 20h18M5 20v-7m14 7v-7M3 13h18L12 5 3 13Zm5-5V5m8 3V5m-7 15v-5h6v5',
    wheat:'M6 21 17 4m-5 8c-4 0-6-3-5-6 4 0 6 2 5 6Zm-3 5c-4 0-6-2-5-5 4 0 6 2 5 5Zm4-5c4 1 7-1 7-4-3-1-6 1-7 4Zm-2 4c3 2 7 1 8-2-3-2-6-1-8 2Zm4-8c-2-3-1-5 2-7 2 3 1 5-2 7Z',
    wood:'M5 9h12l3 4-3 4H5m0-8c-1.7 0-3 1.8-3 4s1.3 4 3 4 3-1.8 3-4-1.3-4-3-4Zm5 3h8m-8 3h8m-7-6 3-4h4l3 4',
    stone:'M3 17 7 9l6-4 6 4 3 8-2 2H5l-2-2Zm4-8 5 4 7-4m-7 4-2 6',
    flag:'M6 21V3m0 1c5-3 8 3 14 0v11c-6 3-9-3-14 0',
    ticket:'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm9 1v2m0 2v2m0 2v2',
    task:'M7 4h10v3h3v14H4V7h3m0-3 2-2h6l2 2v4H7V4Zm1 11 3 3 5-6',
    check:'m5 12 5 5L20 7'
  };
  const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  const details = (name, sub, symbol) => '<div class="detail"><span class="detail-icon">'+icon(symbol)+'</span><div><small>'+sub+'</small><h1>'+name+'</h1></div></div>';
  const button = (label,action, disabled=false, secondary=false, extra='') => '<button class="btn'+(secondary?' secondary':'')+'" data-action="'+action+'" '+(disabled?'disabled ':'')+extra+'>'+label+'</button>';
  const costs = cost => '<div class="costs">'+Object.entries(cost).map(([id,value])=>'<span class="'+id+(state.wallet[id]<value?' short':'')+'">'+icon(resources[id][1])+resources[id][0]+' '+value+'</span>').join('')+'</div>';
  const stat = (label,value) => '<div class="stat"><small>'+label+'</small><strong>'+value+'</strong></div>';
  const tag = (id, kind) => kind+'-'+id;
  let selected = 'town';
  let tab = 'build';
  let toastTimer;
  let lastBattleFrame = '';
  let trainingUnit = 'spear';
  let inspectingHero = null;

  function countdown(id, now) {
    const job = state.jobs[id];
    if (!job) return '';
    const seconds = Math.max(0, Math.ceil((job.end-now)/1000));
    return seconds ? seconds+' 秒' : '可领取';
  }
  function workBox(id, now) {
    const b = buildings[id];
    const [start, collect, activity] = b.job;
    const job = state.jobs[id];
    const unitId = id==='camp' ? (job ? job.unit||'spear' : trainingUnit) : null;
    const unit = unitTypes[unitId];
    const spec = g.jobSpec(id,unitId);
    const training = id==='camp' ? '<div class="training-options" aria-label="选择训练兵种">'+unitIds.map(key=>
      '<button class="battle-choice" id="train-'+key+'" data-training="'+key+'" aria-pressed="'+(key===unitId)+'" '+(job?'disabled':'')+'>'+media.image(media.units[key],unitTypes[key].short,'unit-art')+'<strong>'+unitTypes[key].name+'</strong><small>在册 '+state.units[key]+'</small></button>'
    ).join('')+'</div><p class="hint training-hint">'+unit.desc+'</p>' : '';
    const remaining = job ? Math.max(0, job.end-now) : 0;
    let hint = '';
    if (job) {
      const percent = Math.max(0, 100-remaining/((job.seconds||spec.seconds)*10));
      hint = '<div class="progress" aria-label="作业进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.floor(percent)+'" role="progressbar"><span style="width:'+percent+'%"></span></div>';
    } else if (id==='camp' && state.wallet.troops>=g.troopCap()) {
      hint = '<p class="hint">兵力已满，升级主城可提高上限。</p>';
    }
    const hardLimit = id==='camp' && state.wallet.troops>=g.troopCap();
    const ready = Boolean(job && !remaining);
    return '<div class="section work-section"><h2 class="section-title">'+(unit?'兵种训练':'作业与产出')+'</h2>'+training+
      '<div class="stats">'+stat('本批产出','+'+(job?.amount ?? spec.amount)+' '+(unit?.name||resources[spec.type][0]))+stat('作业时间',job?countdown(id,now):spec.seconds+' 秒')+'</div>'+
      (!job && Object.keys(spec.cost).length ? costs(spec.cost):'')+
      button(job?(ready?collect:activity):start,'work',job ? !ready : hardLimit||!g.canAfford(spec.cost))+hint+'</div>';
  }
  function buildingArt(id, level) {
    return '<img class="building-art" src="'+media.buildingImage(id,level)+'" alt="" draggable="false">';
  }
  function expansionPreview(id, level) {
    const unit = state.jobs.camp?.unit || trainingUnit;
    let change;
    if (id==='town') {
      change = '兵力上限 '+g.troopCap(level)+' → '+g.troopCap(level+1)+' 人';
    } else {
      const current = g.jobSpec(id,unit,level);
      const next = g.jobSpec(id,unit,level+1);
      change = (id==='camp'?unitTypes[unit].name+'每批':'每批'+resources[current.type][0])+' '+current.amount+' → '+next.amount;
    }
    return '<div class="expansion-preview">'+buildingArt(id,level+1)+'<div><small>下一级 · '+(level+1)+' 级</small><strong>'+
      media.buildingStages[id][level]+'</strong><span>'+change+'</span></div></div>';
  }
  function buildingPane(now) {
    const b = buildings[selected];
    const level = state.levels[selected];
    const cost = b.costs[level-1];
    const blocked = selected!=='town' && level>=state.levels.town;
    const stationed = heroes[state.stations[selected]];
    const upgrade = cost
      ? expansionPreview(selected,level)+costs(cost)+button('升级至 '+(level+1)+' 级','upgrade',blocked||!g.canAfford(cost),Boolean(b.job))+
        (blocked?'<p class="hint">需要先将主城升至 '+(level+1)+' 级。</p>':'')
      : '<p class="hint">已建成最高规模 · '+g.maxBuildingLevel+' 级</p>';
    return '<div class="building-profile">'+buildingArt(selected,level)+'<div><small>'+b.name+' · '+level+' / '+g.maxBuildingLevel+' 级</small><h1>'+
      media.buildingStages[selected][level-1]+'</h1></div></div><p class="desc">'+b.desc+'</p>'+
      (b.job ? workBox(selected,now) : '<div class="stats">'+stat('设施等级上限',level+' 级')+stat('兵力上限',g.troopCap()+' 人')+'</div>')+
      (stationed?'<p class="hint"><strong>'+stationed.name+'</strong> 已派驻 · 产出 +'+stationed.bonus+'%</p>':'')+
      '<div class="section"><h2 class="section-title">'+(selected==='town'?'扩建主城':'升级设施')+'</h2>'+upgrade+'</div>'+
      '<div class="section"><h2 class="section-title">领地设施</h2><div class="build-list">'+Object.entries(buildings).map(([id,item])=>{
        const time = countdown(id,now);
        return '<button class="build-row" id="'+tag(id,'row')+'" data-building="'+id+'" aria-pressed="'+(id===selected)+'">'+icon(item.icon)+item.name+'<small class="'+(time==='可领取'?'is-ready':'')+'">'+(time||('Lv.'+state.levels[id]))+'</small></button>';
      }).join('')+'</div></div>';
  }
  const token = hero => media.image(media.portraits[hero.asset],hero.faction,'hero-art '+hero.color);
  function heroHall(index) {
    const hero = heroes[index];
    const record = g.heroRecord(index);
    const profile = g.commandProfile(index);
    const ability = profile.ability;
    const pct = Math.round(ability.effect*100);
    const effect = ability.kind==='guard' ? '全军损失减少 '+pct+'%' : (unitTypes[ability.unit]?.name||'全军')+'攻击 +'+pct+'%';
    const upgrades = [['drill','演武获 12 战功'],['level','提升武将等级'],['skill','升级主动技能'],['forge',record.weapon?'进阶武器':'锻造并装备']];
    const active = state.stations[hero.station]===index;
    return '<div class="hero-profile">'+token(hero)+'<div><small>'+hero.faction+' · '+hero.grade+' · '+hero.style+'</small><h1>'+hero.name+'</h1><p>Lv.'+record.level+' · 战功 '+record.xp+' · 统军攻击 +'+Math.round(profile.attack*100)+'%</p></div></div>'+
      '<div class="section hero-ability"><h2 class="section-title">'+ability.name+' · Lv.'+record.skill+'</h2><p class="hint">'+(ability.parity?'奇数':'偶数')+'回合自动触发 · '+effect+(ability.unit?' · 需该兵种仍在阵中':'')+'</p></div>'+
      '<div class="section weapon-row">'+media.image(media.weapons[hero.asset]||media.weapons.default,'器','weapon-art')+'<div><h2 class="section-title">'+hero.weapon+'</h2><p class="hint">'+(record.weapon?'已装备 · '+record.weapon+' 阶 · 全军攻击 +'+record.weapon*7+'%':'可消耗木材和石料锻造')+'</p></div></div>'+
      '<div class="section hero-development">'+upgrades.map(([action,label])=>{
        const step=g.development(index,action);
        return '<div class="upgrade-option">'+button(label,'develop-'+action,!step||Boolean(step.requirement)||!g.canAfford(step.cost),action==='drill','data-hero="'+index+'"')+
          (step?costs(step.cost)+(step.requirement?'<p class="hint">'+step.requirement+'</p>':''):'<p class="hint">已满级</p>')+'</div>';
      }).join('')+'</div><div class="section">'+button(active?'撤回派驻':'派驻'+buildings[hero.station].name+' · 产出 +'+hero.bonus+'%','station',false,true,'data-hero="'+index+'"')+'</div>'+
      '<div class="section">'+button('返回武将名册','hero-back',false,true)+'</div>';
  }
  function heroesPane() {
    if (state.owned.includes(inspectingHero)) return heroHall(inspectingHero);
    return details('武将名册','已收录 '+state.owned.length+' / '+heroes.length+' 名','flag')+
      '<p class="desc">武将可在军中领兵赚取战功，也能派驻设施加成生产。</p>'+
      (state.owned.length ? '<div class="hero-list">'+state.owned.map(index=>{
        const hero=heroes[index];
        const active=state.stations[hero.station]===index;
        return '<button class="hero-card hero-open" data-inspect-hero="'+index+'" id="hero-'+index+'">'+token(hero)+'<span><strong>'+hero.name+' · Lv.'+g.heroRecord(index).level+'</strong><small>'+hero.ability.name+(active?' · 已派驻':'')+'</small></span><span>培养</span></button>';
      }).join('')+'</div>' :
      '<div class="empty">名册暂无武将。'+button('前往招贤','go-draw',false,true)+'</div>');
  }
  function drawPane(animate) {
    const result = state.lastDraw;
    const hero = result && heroes[result.index];
    return details('招贤馆','消耗招贤令招募武将','ticket')+
      '<div class="draw-stage'+(animate?' reveal':'')+'">'+(hero
        ? token(hero)+'<strong>'+hero.name+'</strong><small>'+hero.faction+' · '+hero.grade+' · '+(result.duplicate?'粮草 +45 · 战功 +10':hero.ability.name)+'</small>'
        : '<span class="detail-icon">'+icon('ticket')+'</span><strong>广纳贤才</strong><small>六位武将等候招募</small>')+'</div>'+
      '<div class="odds"><span>名将 15%</span><span>良将 35%</span><span>武将 50%</span></div>'+
      button(icon('ticket')+' 招募一次 · 1 招贤令','draw',state.wallet.orders===0)+
      '<p class="hint">剩余 <strong>'+state.wallet.orders+'</strong> 枚。发展目标可奖励招贤令。重复招募获得粮草和战功。</p>'+
      (state.owned.length?'<div class="section">'+button('查看武将名册','go-heroes',false,true)+'</div>':'');
  }
  function updatePane(now, animate=false) {
    if (tab==='battle') lastBattleFrame = battle.tick(now);
    const focus = pane.contains(document.activeElement) ? document.activeElement : null;
    const focusId = focus?.id;
    const action = focus?.dataset.action;
    const hero = focus?.dataset.hero;
    const scroll = pane.scrollTop;
    const battleAction = focus?.dataset.battle;
    const views = {build:()=>buildingPane(now),heroes:heroesPane,draw:()=>drawPane(animate),battle:()=>battle.render(now)};
    pane.innerHTML = views[tab]();
    pane.scrollTop = scroll;
    if (focus && focus!==pane) {
      const restored = focusId ? $(focusId) : battleAction ? pane.querySelector('[data-battle="'+battleAction+'"]') :
        Array.from(pane.querySelectorAll('[data-action]')).find(el=>el.dataset.action===action && el.dataset.hero===hero);
      (restored && !restored.disabled ? restored : pane).focus({preventScroll:true});
    }
  }
  function buildMarkers() {
    $('markers').innerHTML = Object.entries(buildings).map(([id,b])=>
      '<button class="building-site" id="'+tag(id,'marker')+'" data-building="'+id+'" style="left:'+b.pos[0]+'%;bottom:'+(100-b.pos[1]-10)+'%" aria-pressed="false">'+
      buildingArt(id,state.levels[id])+'<span class="site-label"><span>'+b.name+'</span><small></small><i hidden class="ready" aria-hidden="true"></i></span></button>').join('');
  }
  function updateMarkers(now) {
    for (const id of Object.keys(buildings)) {
      const marker = $(tag(id,'marker'));
      marker.setAttribute('aria-pressed',String(tab==='build'&&id===selected));
      const level = state.levels[id];
      if (marker.dataset.level!==String(level)) {
        marker.dataset.level=String(level);
        marker.style.setProperty('--site-scale',String(.8 + (level-1)*.022));
        const image=marker.querySelector('img');
        const path=media.buildingImage(id,level);
        if (image.getAttribute('src')!==path) {
          image.hidden=false;
          image.src=path;
        }
        marker.querySelector('small').textContent = level+'级';
        marker.setAttribute('aria-label',buildings[id].name+'，'+level+' 级，'+media.buildingStages[id][level-1]);
      }
      marker.querySelector('i').hidden = countdown(id,now)!=='可领取';
    }
  }
  function guideWork(id, now) {
    const job=state.jobs[id];
    const [start,collect,activity]=buildings[id].job;
    return job ? (job.end<=now?collect:activity+' · '+countdown(id,now)) : start;
  }
  function recoveryStep(now) {
    if (state.wallet.troops>=6) return ['begin','去流寇营地整队','先面对 6 人守军，查看敌阵和伤亡风险再出征。'];
    if (state.jobs.camp) return ['camp','军营 · '+guideWork('camp',now),'完成这批训练，再点兵入伍。'];
    const {cost}=g.jobSpec('camp','spear');
    if (state.wallet.food<cost.food) return ['farm','农田 · '+guideWork('farm',now),'还缺 '+(cost.food-state.wallet.food)+' 粮草。播种和收割均可免费完成。'];
    if (state.wallet.wood<cost.wood) return ['forest','林场 · '+guideWork('forest',now),'还缺 '+(cost.wood-state.wallet.wood)+' 木材。派工伐木免费，完成后可领取。'];
    return ['camp','军营 · 补充长矛兵','补给已齐。训练并点兵入伍，凑够 6 人即可重新出征。'];
  }
  function guideStep(now) {
    const latest=state.reports[0];
    if (!state.mission && latest?.outcome==='loss' && state.recoveryHiddenFor!==(latest.start ?? latest.end ?? 0)) {
      const [route,action,description]=recoveryStep(now);
      const result=latest.player===0?'出征队伍全灭':'战败归营，损失 '+(latest.count-latest.player)+' 人';
      return {kind:'recovery',label:'战败重整',title:result+' · 在册 '+state.wallet.troops+' 人',description,route,action,secondary:['report','看战报'],hide:'dismiss'};
    }
    if (state.guideDone) return null;
    const guide={kind:'intro',label:'初入青川',hide:'skip'};
    if (state.mission) return {...guide,title:'首支部队已出征',description:'抵达后自动交战。可以继续经营，也可以查看行军和交战。',route:'resume',action:'查看出征'};
    if (latest) return {...guide,title:'首场战斗已结束',description:'战报能逐回合查看兵力、伤亡和技能。',route:'report',action:'打开首份战报'};
    if (state.wallet.troops>=6) {
      const mixed=unitIds.filter(id=>state.units[id]>0).length>=2;
      const unit=state.units.spear?'bow':'spear';
      const title=mixed?'混编出征':'再招一种兵，体验混编';
      if (!mixed && (state.jobs.camp||g.canAfford(g.jobSpec('camp',unit).cost)) && state.wallet.troops<g.troopCap()) {
        return {...guide,title,description:'可以补充'+unitTypes[unit].name+'，再在同一队里安排两种兵。',route:'mix',action:'军营 · '+guideWork('camp',now),secondary:['begin','先试一场']};
      }
      return {...guide,title:mixed?title:'试一次出征',description:'推荐挑战流寇营地。可在出征页选择主将、兵力和阵型。',route:'begin',action:'前往流寇营地'};
    }
    if (!state.owned.length && state.wallet.orders && !state.jobs.camp && !state.recruited) {
      return {...guide,title:'招将或征兵',description:'可用开局招贤令请一位武将，也可先训练长矛兵。',route:'draw',action:'前往招贤',secondary:['camp','先去军营']};
    }
    const [route,action,description]=recoveryStep(now);
    return {...guide,title:'筹备第一支部队',description,route,action};
  }
  function updateGuide(now) {
    const guide=$('march-guide');
    const step=guideStep(now);
    guide.hidden=!step;
    if (!step) return;
    guide.dataset.kind=step.kind;
    const action=(route,label,style='')=>'<button type="button" class="guide-action '+style+'" data-route="'+route+'">'+label+'</button>';
    const content='<div class="guide-copy"><strong>'+step.label+'</strong><span>'+step.title+'</span><p>'+step.description+'</p></div><div class="guide-controls">'+
      action(step.route,step.action,'primary')+(step.secondary?action(...step.secondary):'')+action(step.hide,step.kind==='recovery'?'收起':'跳过引导','quiet')+'</div>';
    if (guide.dataset.content===content) return;
    const focus=guide.contains(document.activeElement)?document.activeElement.dataset.route:null;
    guide.dataset.content=content;
    guide.innerHTML=content;
    if (focus) (guide.querySelector('[data-route="'+focus+'"]')||guide.querySelector('.primary')).focus({preventScroll:true});
  }
  function update(now, animate=false) {
    $('resources').innerHTML = Object.entries(resources).map(([id,[name,symbol]])=>
      '<div class="resource '+id+'">'+icon(symbol)+'<small>'+name+'</small><strong>'+state.wallet[id]+(id==='troops'?'/'+g.troopCap():'')+'</strong></div>').join('');
    $('save-status').textContent = g.saveAvailable ? '本地存档' : '存档不可用';
    $('map-level').textContent = '主城 '+state.levels.town+' 级';
    $('chronicle').textContent = state.log;
    const goal = tasks[state.task];
    $('objective').innerHTML = '<span class="detail-icon">'+icon(goal?'task':'check')+'</span><div><strong>'+
      (goal?'发展目标 · '+goal.name:'发展目标全部完成')+'</strong><small>'+
      (goal?goal.description:'青川城 '+state.levels.town+' 级 · 建筑最高 '+g.maxBuildingLevel+' 级')+'</small></div>'+
      (goal?'<span class="reward">'+icon('ticket')+goal.reward+'</span>':'');
    updateMarkers(now);
    battle.updateMap(now,tab==='battle');
    updateGuide(now);
    updatePane(now,animate);
    updateAudio(now);
  }
  function updateAudio(now) {
    const frame=tab==='battle'?battle.audioState(now):null;
    const details=$('battle-detail').open;
    audio.setScene(details||frame?'battle':$('realm-map').dataset.mode==='world'?'world':'city');
    audio.simpleRound(frame);
  }
  function switchTab(next, focus=false) {
    tab = next;
    pane.scrollTop = 0;
    for (const item of tabs.querySelectorAll('button')) {
      const active = item.dataset.tab===next;
      item.setAttribute('aria-selected',String(active));
      item.tabIndex = active?0:-1;
      if (active&&focus) item.focus();
    }
    pane.setAttribute('aria-labelledby','tab-'+next);
    update(Date.now());
  }
  function openReport(index,now) {
    if (!state.reports[index]) return;
    g.finishGuide();
    battle.startReplay(index,now);
    switchTab('battle');
  }
  function followRoute(route,now) {
    if (route==='skip') {g.finishGuide(); return updateGuide(now);}
    if (route==='dismiss'||route==='recover') {g.showRecovery(route==='recover'); return updateGuide(now);}
    if (route==='draw') switchTab('draw',true);
    if (['camp','mix','farm','forest'].includes(route)) {
      selected=route==='mix'?'camp':route;
      if (selected==='camp') trainingUnit=route==='mix'&&state.units.spear?'bow':'spear';
      battle.selectMap('town');
      switchTab('build',true);
    }
    if (route==='begin') {
      battle.selectMap('town');
      battle.pickTarget('bandits');
      switchTab('battle',true);
    }
    if (route==='resume') switchTab('battle',true);
    if (route==='report') openReport(0,now);
    if (matchMedia('(max-width: 760px)').matches) tabs.scrollIntoView({block:'start'});
  }
  tabs.addEventListener('keydown', event => {
    const list=['build','heroes','draw','battle'];
    const move={ArrowLeft:(list.indexOf(tab)+list.length-1)%list.length,ArrowRight:(list.indexOf(tab)+1)%list.length,Home:0,End:list.length-1};
    if (event.key in move) {
      event.preventDefault();
      switchTab(list[move[event.key]],true);
    }
  });
  pane.addEventListener('input', event => {
    if (event.target.dataset.armyUnit) battle.updateCount(event.target);
  });
  pane.addEventListener('change', event => {
    if (event.target.id==='army-commander') battle.pickCommander(event.target.value);
  });
  document.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.route) return followRoute(el.dataset.route,Date.now());
    if (el.dataset.mapMode) {
      battle.selectMap(el.dataset.mapMode);
      return switchTab(el.dataset.mapMode==='world'?'battle':'build');
    }
    if (el.dataset.region) {
      battle.selectRegion(el.dataset.region);
      return switchTab('battle');
    }
    if (el.dataset.tab) return switchTab(el.dataset.tab);
    if (el.dataset.building) {
      selected = el.dataset.building;
      return switchTab('build');
    }
    const now = Date.now();
    if (el.dataset.training) {
      trainingUnit=el.dataset.training;
      return updatePane(now);
    }
    if (el.dataset.inspectHero!==undefined) {
      inspectingHero=Number(el.dataset.inspectHero);
      pane.scrollTop=0;
      return updatePane(now);
    }
    if (el.dataset.target) {
      battle.pickTarget(el.dataset.target);
      if (tab==='battle') update(now);
      else switchTab('battle');
      if (el.classList.contains('enemy-marker') && matchMedia('(max-width: 760px)').matches) {
        tabs.scrollIntoView({block:'start'});
      }
      return;
    }
    if (el.dataset.formation) {
      battle.pickFormation(el.dataset.formation);
      return updatePane(now);
    }
    if (el.dataset.report!==undefined) {
      return openReport(Number(el.dataset.report),now);
    }
    if (el.dataset.battle) {
      if (el.dataset.battle==='detail') return battle.openDetail(el);
      if (el.dataset.battle==='camp') {
        selected='camp';
        return switchTab('build',true);
      }
      const message = battle.control(el.dataset.battle,now,el.dataset.choice);
      if (message) {
        update(now);
        showMessage(message);
      } else updatePane(now);
      return;
    }
    const action = el.dataset.action;
    if (action==='go-draw') return switchTab('draw',true);
    if (action==='go-heroes') return switchTab('heroes',true);
    if (action==='hero-back') {
      inspectingHero=null;
      return updatePane(now);
    }
    const operations = {work:()=>g.work(selected,now,trainingUnit),upgrade:()=>g.upgrade(selected),draw:()=>g.draw(),station:()=>g.station(Number(el.dataset.hero))};
    const message = action?.startsWith('develop-') ? g.develop(Number(el.dataset.hero),action.slice(8)) : operations[action]?.();
    if (!message) return;
    update(now,action==='draw');
    if (action==='upgrade') {
      const marker=$(tag(selected,'marker'));
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        marker.querySelector('.building-art').animate?.([{filter:'brightness(1.45)'},{filter:'brightness(1)'}],{duration:500});
      }
      showMessage(message+' · '+media.buildingStages[selected][state.levels[selected]-1]);
    } else showMessage(message);
  });
  function showMessage(message) {
    $('toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>$('toast').textContent='',2800);
  }
  buildMarkers();
  battle.buildMarkers();
  g.settleBattle();
  const missionTarget = globalThis.SanguoBattle.targets[state.mission?.targetId];
  if (missionTarget?.region || missionTarget?.archived) {
    battle.selectRegion(missionTarget.region);
    if (missionTarget.region) battle.pickTarget(state.mission.targetId);
    switchTab('battle');
  } else if (state.mission) switchTab('battle');
  else update(Date.now());
  let lastTimer = '';
  setInterval(() => {
    const now = Date.now();
    const finished=state.mission;
    const settlement = g.settleBattle(now);
    if (settlement) {
      update(now);
      showMessage(settlement);
      if (finished.outcome==='win') audio.effect('victory');
    }
    globalThis.SanguoBattleDetail.tick(now);
    if (state.mission) battle.updateMap(now,tab==='battle');
    if (tab==='battle') {
      battle.updateSupply(now);
      const frame = battle.tick(now);
      if (frame!==lastBattleFrame) {
        lastBattleFrame = frame;
        if (frame!=='setup') updatePane(now);
      }
    }
    updateAudio(now);
    const timer = Object.keys(state.jobs).map(id=>id+countdown(id,now)).join('|');
    if (timer===lastTimer) return;
    lastTimer = timer;
    updateMarkers(now);
    updateGuide(now);
    if (tab==='build') updatePane(now);
  },125);
})();
