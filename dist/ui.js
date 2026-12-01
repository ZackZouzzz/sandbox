(() => {
  const g = globalThis.Sanguo;
  const battle = globalThis.SanguoBattleView;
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
    const spec = g.jobSpec(id);
    const remaining = job ? Math.max(0, job.end-now) : 0;
    let hint = '';
    if (job) {
      const percent = Math.max(0, 100-remaining/(spec.seconds*10));
      hint = '<div class="progress" aria-label="作业进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.floor(percent)+'" role="progressbar"><span style="width:'+percent+'%"></span></div>';
    } else if (id==='camp' && state.wallet.troops>=g.troopCap()) {
      hint = '<p class="hint">兵力已满，升级主城可提高上限。</p>';
    }
    const hardLimit = id==='camp' && state.wallet.troops>=g.troopCap();
    const ready = Boolean(job && !remaining);
    return '<div class="section work-section"><h2 class="section-title">作业与产出</h2>'+
      '<div class="stats">'+stat('本批产出','+'+(job?.amount ?? spec.amount)+' '+resources[spec.type][0])+stat('作业时间',job?countdown(id,now):spec.seconds+' 秒')+'</div>'+
      (!job && Object.keys(spec.cost).length ? costs(spec.cost):'')+
      button(job?(ready?collect:activity):start,'work',job ? !ready : hardLimit||!g.canAfford(spec.cost))+hint+'</div>';
  }
  function buildingPane(now) {
    const b = buildings[selected];
    const level = state.levels[selected];
    const cost = b.costs[level-1];
    const blocked = selected!=='town' && level>=state.levels.town;
    const stationed = heroes[state.stations[selected]];
    const upgrade = cost
      ? costs(cost)+button('升级至 '+(level+1)+' 级','upgrade',blocked||!g.canAfford(cost),Boolean(b.job))+
        (blocked?'<p class="hint">需要先将主城升至 '+(level+1)+' 级。</p>':'')
      : '<p class="hint">已达到试玩等级上限。</p>';
    return details(b.name,'当前等级 · '+level+' 级',b.icon)+'<p class="desc">'+b.desc+'</p>'+
      (b.job ? workBox(selected,now) : '<div class="stats">'+stat('设施等级上限',level+' 级')+stat('兵力上限',g.troopCap()+' 人')+'</div>')+
      (stationed?'<p class="hint"><strong>'+stationed.name+'</strong> 已派驻 · 产出 +'+stationed.bonus+'%</p>':'')+
      '<div class="section"><h2 class="section-title">'+(selected==='town'?'扩建主城':'升级设施')+'</h2>'+upgrade+'</div>'+
      '<div class="section"><h2 class="section-title">领地设施</h2><div class="build-list">'+Object.entries(buildings).map(([id,item])=>{
        const time = countdown(id,now);
        return '<button class="build-row" id="'+tag(id,'row')+'" data-building="'+id+'" aria-pressed="'+(id===selected)+'">'+icon(item.icon)+item.name+'<small class="'+(time==='可领取'?'is-ready':'')+'">'+(time||('Lv.'+state.levels[id]))+'</small></button>';
      }).join('')+'</div></div>';
  }
  const token = hero => '<span class="hero-token '+hero.color+'" aria-hidden="true">'+hero.faction+'</span>';
  function heroesPane() {
    return details('武将名册','已收录 '+state.owned.length+' / '+heroes.length+' 名','flag')+
      '<p class="desc">每处设施可派驻一名武将，产量加成从下一批作业生效。</p>'+
      (state.owned.length ? '<div class="hero-list">'+state.owned.map(index=>{
        const hero=heroes[index];
        const active=state.stations[hero.station]===index;
        const occupied=heroes[state.stations[hero.station]];
        return '<article class="hero-card">'+token(hero)+'<div><strong>'+hero.name+'</strong><small>'+hero.grade+' · '+buildings[hero.station].name+'产出 +'+hero.bonus+'%</small></div>'+
          button(active?'撤回武将':occupied?'替换 '+occupied.name:'派驻'+buildings[hero.station].name,'station',false,true,'data-hero="'+index+'"')+'</article>';
      }).join('')+'</div>' :
      '<div class="empty">名册暂无武将。'+button('前往招贤','go-draw',false,true)+'</div>');
  }
  function drawPane(animate) {
    const result = state.lastDraw;
    const hero = result && heroes[result.index];
    return details('招贤馆','消耗招贤令招募武将','ticket')+
      '<div class="draw-stage'+(animate?' reveal':'')+'">'+(hero
        ? token(hero)+'<strong>'+hero.name+'</strong><small>'+hero.faction+' · '+hero.grade+' · '+(result.duplicate?'重复转为 45 粮草':buildings[hero.station].name+'产出 +'+hero.bonus+'%')+'</small>'
        : '<span class="detail-icon">'+icon('ticket')+'</span><strong>广纳贤才</strong><small>六位武将等候招募</small>')+'</div>'+
      '<div class="odds"><span>名将 15%</span><span>良将 35%</span><span>武将 50%</span></div>'+
      button(icon('ticket')+' 招募一次 · 1 招贤令','draw',state.wallet.orders===0)+
      '<p class="hint">剩余 <strong>'+state.wallet.orders+'</strong> 枚。完成发展目标可再获招贤令。重复武将转为粮草。</p>'+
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
      '<button class="marker" id="'+tag(id,'marker')+'" data-building="'+id+'" style="left:'+b.pos[0]+'%;top:'+b.pos[1]+'%" aria-pressed="false">'+icon(b.icon)+'<span>'+b.name+'</span><small></small><i hidden class="ready" aria-hidden="true"></i></button>').join('');
  }
  function updateMarkers(now) {
    for (const id of Object.keys(buildings)) {
      const marker = $(tag(id,'marker'));
      marker.setAttribute('aria-pressed',String(tab==='build'&&id===selected));
      marker.querySelector('small').textContent = 'Lv.'+state.levels[id];
      marker.querySelector('i').hidden = countdown(id,now)!=='可领取';
    }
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
      (goal?goal.description:'青川城已达三级，可继续经营领地')+'</small></div>'+
      (goal?'<span class="reward">'+icon('ticket')+goal.reward+'</span>':'');
    updateMarkers(now);
    battle.updateMap(now,tab==='battle');
    updatePane(now,animate);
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
  tabs.addEventListener('keydown', event => {
    const list=['build','heroes','draw','battle'];
    const move={ArrowLeft:(list.indexOf(tab)+list.length-1)%list.length,ArrowRight:(list.indexOf(tab)+1)%list.length,Home:0,End:list.length-1};
    if (event.key in move) {
      event.preventDefault();
      switchTab(list[move[event.key]],true);
    }
  });
  pane.addEventListener('input', event => {
    if (event.target.id==='battle-count') battle.updateCount(event.target);
  });
  document.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.tab) return switchTab(el.dataset.tab);
    if (el.dataset.building) {
      selected = el.dataset.building;
      return switchTab('build');
    }
    const now = Date.now();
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
      battle.startReplay(Number(el.dataset.report),now);
      return updatePane(now);
    }
    if (el.dataset.battle) {
      if (el.dataset.battle==='camp') {
        selected='camp';
        return switchTab('build',true);
      }
      const message = battle.control(el.dataset.battle,now);
      if (message) {
        update(now);
        showMessage(message);
      } else updatePane(now);
      return;
    }
    const action = el.dataset.action;
    if (action==='go-draw') return switchTab('draw',true);
    if (action==='go-heroes') return switchTab('heroes',true);
    const operations = {work:()=>g.work(selected,now),upgrade:()=>g.upgrade(selected),draw:()=>g.draw(),station:()=>g.station(Number(el.dataset.hero))};
    const message = operations[action]?.();
    if (!message) return;
    update(now,action==='draw');
    showMessage(message);
  });
  function showMessage(message) {
    $('toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>$('toast').textContent='',2800);
  }
  buildMarkers();
  battle.buildMarkers();
  g.settleBattle();
  update(Date.now());
  let lastTimer = '';
  setInterval(() => {
    const now = Date.now();
    const settlement = g.settleBattle(now);
    if (settlement) {
      update(now);
      showMessage(settlement);
    }
    if (state.mission) battle.updateMap(now,tab==='battle');
    if (tab==='battle') {
      const frame = battle.tick(now);
      if (frame!==lastBattleFrame) {
        lastBattleFrame = frame;
        if (frame!=='setup') updatePane(now);
      }
    }
    const timer = Object.keys(state.jobs).map(id=>id+countdown(id,now)).join('|');
    if (timer===lastTimer) return;
    lastTimer = timer;
    updateMarkers(now);
    if (tab==='build') updatePane(now);
  },125);
})();
