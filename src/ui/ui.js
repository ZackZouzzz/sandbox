import {mobilizationPanel} from './muster'
import {crossingPanel} from '../core/systems/jiangdong-crossing';
import {preparationLink,preparationPane} from './preparation';
import {renderRoad} from './grain-road';
import {roadBrief,roadSites,districts} from '../core/systems/grain-road';
import {renderFrontier} from './frontier';
import {initWilds} from './wilds';
import {createExpeditionEditor} from './expedition-teams';
import {initMilitaryNews} from './military-news';
import {isCorridorDispatch} from '../core/systems/military-news';
import {initShudao} from './shudao';
import {shudaoSites} from '../core/systems/shudao';
import {resourceBuildings,storageBatches} from '../core/systems/production';
import {commandPerStar,skillPerStar,maxStars} from '../core/systems/stars';
import {latestOfficerBattle} from '../core/systems/officer-ledger';
import {returnBrief} from '../core/systems/return-brief';
import {preloadUltimatePoster} from '../render/ultimate-cinema';
import {installJourney,journeyEntry} from './journey';
import {installEastWeekly} from './east-weekly';
import {installRoleControls} from './cloud-role';
import {chooseCloud,onPages} from '../save/cloud';
import {withSaveLock,onOtherTabSave} from '../save/local-game';
import {skillList,recruitmentView,recruitAction,selectCatalog,updateClock,resetRecruitmentView} from './recruitment';
import './recruitment.css';
import {initGridPractice} from './grid-practice';
export function initInterface() {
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
  let roadDistrict=null;
  let toastTimer;
  let lastBattleFrame = '';
  let trainingUnit = 'spear',trainingPlan=null,reviewPrep=false;
  const combat=globalThis.SanguoBattle;
  const levy=mobilizationPanel(g,combat,media,pane);
  pane.addEventListener('input',e=>levy.input(e.target,trainingUnit));
  let inspectingHero = null;
  const teamEditor=createExpeditionEditor(g);
  let expeditionEditor=false,expeditionReturn='heroes',expeditionPreparation=false,expeditionWild=false;

  const news=initMilitaryNews(g,(id,slot,choice)=>void transact(async()=>{
    const msg=await g.resolveNews(id,slot,choice);
    update(Date.now());
    if(msg)showMessage(msg);
  }).catch(()=>showMessage('操作未确认，请刷新军情后重试')),(id)=>{
    battle.selectRegion(combat.targets[id].region);
    battle.pickTarget(id);
    switchTab('battle',true);
    pane.scrollIntoView({block:'nearest'});
  });
  const corridor=initShudao(g,{
    muster(id){
      const site=globalThis.SanguoBattle.targets[id];
      if(site?.region)battle.selectRegion(site.region);else battle.selectMap('town');
      battle.pickTarget(id);switchTab('battle',true);
      pane.scrollIntoView({block:'nearest'});
    },
    report:i=>void transact(()=>openReport(i,Date.now()))
  });
  const wilds=initWilds(g,{teams:()=>openExpeditionEditor(true),transact,refreshGame:()=>update(Date.now()),camp:()=>{selected='camp';battle.selectMap('town');switchTab('build',true);},report:i=>void transact(()=>openReport(i,Date.now()))});
  const jobTime = now => g.cloud?g.clockNow():now;
  function countdown(id, now) {
    now=jobTime(now);
    const job = state.jobs[id];
    if (!job) return '';
    if(resourceBuildings.includes(id)){
      const stock=g.production(id,now);
      if(stock.batches)return '可领取';
    }
    const seconds = Math.max(0, Math.ceil((job.end-now)/1000));
    return seconds ? seconds+' 秒' : '可领取';
  }
  function workBox(id, now) {
    if(resourceBuildings.includes(id)){
      const clock=jobTime(now),stock=g.production(id,clock),full=stock.batches===storageBatches;
      const seconds=Math.ceil(Math.max(0,stock.end-clock)/1000);
      const resource=resources[stock.type][0],ready=stock.batches>0,delivery=id==='farm'?state.roadGrain:0;
      return '<div class="section work-section"><h2 class="section-title">自动采集</h2><div class="stats">'+
        stat('待收'+resource,'+'+stock.bank+' · '+stock.batches+'/'+storageBatches+' 批')+
        stat(full?'仓储已满':'下批收成',full?'等待收获':'+'+stock.amount+' · '+seconds+' 秒')+'</div>'+
        '<p class="hint">离线也会采集，最多储存 '+storageBatches+' 批。收获后材料入库。</p>'+
        (delivery?'<p class="hint">汉中护粮 +'+delivery+' 将随本批收获入库。</p>':'')+
        button(ready?'收获'+resource+' · +'+(stock.bank+delivery):'采集中 · '+seconds+' 秒','work',!ready)+'</div>';
    }
    const b = buildings[id];
    const [start, collect, activity] = b.job;
    const job = state.jobs[id];
    const unitId = id==='camp' ? (job ? job.unit||'spear' : trainingUnit) : null;
    const unit = unitTypes[unitId];
    const fromDraft=id==='camp'&&trainingPlan!=null&&trainingPlan===state.preparation?.id;
    if(id==='camp'&&combat.large&&!fromDraft)return levy.render(trainingUnit);
    const guided=fromDraft&&!job&&g.preparationBatch(unitId);
    const spec = guided||g.jobSpec(id,unitId);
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
      (fromDraft&&job?button(ready?'点兵入伍并返回备战':activity,'prep-collect',!ready,false,'data-plan="'+trainingPlan+'" data-end="'+job.end+'"'):
      fromDraft&&!guided?'<button class="btn secondary" data-prep="open">查看缺口与驻军空位</button>':
      button(job?(ready?collect:activity):guided?'按缺口征'+unit.name:start,guided?'prep-train':'work',job ? !ready : hardLimit||!g.canAfford(spec.cost),false,guided?'data-plan="'+trainingPlan+'" data-unit="'+unitId+'"':''))+hint+'</div>';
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
      change = (id==='camp'?unitTypes[unit].name+'每批':'每批'+resources[current.type][0])+' '+current.amount+' → '+next.amount+(id==='camp'?'':'，周期 '+current.seconds+' → '+next.seconds+' 秒（下批生效）');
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
  const token = hero => media.image(media.portraits[hero.asset],hero.faction,'hero-art '+hero.color+(state.recruit.equipped['skin-'+hero.asset]?' gilded':''));
  function heroHall(index) {
    preloadUltimatePoster(heroes[index].skills.find(skill=>skill.ultimate)?.ultimate);
    const hero = heroes[index];
    const record = g.heroRecord(index);
    const profile = g.commandProfile(index);
    const growth=g.officerGrowth(index),last=latestOfficerBattle(state.reports,index,hero);
    const growthPanel='<section class="hall-section officer-growth"><h2>领兵晋级 <span>'+growth.progress+'</span></h2>'+
      '<progress aria-label="晋级战功" max="'+(growth.threshold||1)+'" value="'+(growth.threshold?Math.min(growth.xp,growth.threshold):1)+'"></progress>'+
      '<p>'+growth.capacity+'</p><p>'+growth.unlock+'</p>'+
      (growth.ready?button('晋升至 '+(growth.level+1)+' 级','officer-promote',false,false,'data-promote="'+index+'"'):'')+
      (last?'<p>上次参战 · '+(combat.reportTarget(last.report)?.name||last.report.opponent?.name||'野战')+' · 战功 +'+last.xp+
        (last.skills.length?' · 第 '+last.skills[0].round+' 回合施放「'+last.skills[0].name+'」':'')+'</p>':'')+'</section>';
    const starStep=g.development(index,'star');
    const starPanel='<div class="hall-section star-section"><h2>武将升星 <span>'+record.stars+' / '+maxStars+' 星</span></h2>'+
      (starStep?'<p>专属碎片 <strong>'+record.shards+' / '+starStep.need+'</strong> · 每次重复招募 +10</p>'+
        '<p>下一星：主将统军攻击 +'+commandPerStar+' 个百分点，各技能效果 +'+skillPerStar+' 个百分点。</p>'+
        button('升至 '+(record.stars+1)+' 星','develop-star',Boolean(starStep.requirement),false,'data-hero="'+index+'"'):'<p>已达满星，重复招募可得双倍衣纹。</p>')+'</div>';
    const upgrades = [['skill','升级主动技能'],['forge',record.weapon?'进阶武器':'锻造并装备']];
    const active = state.stations[hero.station]===index;
    return '<div class="hero-profile">'+token(hero)+'<div><small>'+hero.faction+' · '+hero.grade+' · '+hero.style+' · '+record.stars+' 星</small><h1>'+hero.name+'</h1><p>Lv.'+record.level+' · 主将可领 '+g.commandLimit([index])+' 人 · 实战经验 '+record.xp+' · 统军攻击 +'+Math.round(profile.attack*100)+'%</p></div></div>'+
      '<button class="quest-link" data-journey-hero="'+index+'"><strong>随身宝物</strong><span>'+(profile.relic?.name||'未佩戴')+' · 装备管理 ›</span></button>'+
      growthPanel+starPanel+skillList(hero,record.level,record.skill,record.stars)+
      '<div class="section weapon-row">'+media.image(media.weapons[hero.asset]||media.weapons.default,'器','weapon-art')+'<div><h2 class="section-title">'+hero.weapon+'</h2><p class="hint">'+(record.weapon?'已装备 · '+record.weapon+' 阶 · 全军攻击 +'+record.weapon*7+'%':'可消耗木材和石料锻造')+'</p></div></div>'+
      '<div class="section hero-development">'+upgrades.map(([action,label])=>{
        const step=g.development(index,action);
        return '<div class="upgrade-option">'+button(label,'develop-'+action,!step||Boolean(step.requirement)||!g.canAfford(step.cost),action==='drill','data-hero="'+index+'"')+
          (step?costs(step.cost)+(step.requirement?'<p class="hint">'+step.requirement+'</p>':''):'<p class="hint">已满级</p>')+'</div>';
      }).join('')+'</div><div class="section">'+button(active?'撤回派驻':'派驻'+buildings[hero.station].name+' · 产出 +'+hero.bonus+'%','station',false,true,'data-hero="'+index+'"')+'</div>'+
      '<div class="section">'+button('返回武将名册','hero-back',false,true)+'</div>';
  }
  function heroesPane() {
    if(expeditionEditor)return teamEditor.render();
    if (state.owned.includes(inspectingHero)) return heroHall(inspectingHero);
    return details('武将名册','已收录 '+state.owned.length+' / '+heroes.length+' 名','flag')+
      '<button class="btn" type="button" data-open-grid>九宫演武 · 自由布阵</button>'+
      '<button class="btn" type="button" data-expedition="open">出征武将</button><button class="btn" type="button" data-open-practice>双军演武 · 免费试用</button><button class="btn secondary" type="button" data-red-training>赤缨骑 · 回马再袭演练</button><button class="btn secondary" type="button" data-water-training>江东 · 横江火攻演练</button><p class="desc">武将可在军中领兵赚取战功，也能派驻设施加成生产。</p>'+
      (state.owned.length ? '<div class="hero-list">'+g.orderedOfficers().map(index=>{
        const hero=heroes[index];
        const active=state.stations[hero.station]===index;
        return '<button class="hero-card hero-open" data-inspect-hero="'+index+'" id="hero-'+index+'">'+token(hero)+'<span><strong>'+hero.name+' · Lv.'+g.heroRecord(index).level+' · '+g.heroRecord(index).stars+' 星</strong><small>'+hero.skills[0].name+(active?' · 已派驻':'')+'</small></span><span>培养</span></button>';
      }).join('')+'</div>' :
      '<div class="empty">名册暂无武将。'+button('前往招贤','go-draw',false,true)+'</div>');
  }
  function updatePane(now, animate=false) {
    if (tab==='battle') lastBattleFrame = battle.tick(now);
    const focus = pane.contains(document.activeElement) ? document.activeElement : null;
    const focusId = focus?.id;
    const action = focus?.dataset.action;
    const hero = focus?.dataset.hero;
    const scroll = pane.scrollTop;
    const roundScroll=pane.querySelector('.round-pills')?.scrollLeft ?? 0;
    const commanderDetailsOpen=pane.querySelector('.commander-details')?.open;
    const battleAction = focus?.dataset.battle;
    const views = {build:()=>buildingPane(now),heroes:heroesPane,draw:()=>recruitmentView(g,media),battle:()=>battle.render(now)};
    const reviewing=tab==='battle'&&reviewPrep&&state.preparation;
    const chapterVisible=tab==='build'&&(state.crossing||state.guideDone||state.reports.length)||tab==='battle'&&battle.mapRegion()==='east';
    const chapter=chapterVisible?crossingPanel(state):null;
    const chapterHtml=chapter?'<section class="section" aria-label="江东争渡"><h2 class="section-title">江东争渡 · '+chapter.title+'</h2><p>'+chapter.detail+'</p>'+
      chapter.actions.map(([op,label])=>'<button class="btn secondary" data-crossing="'+op+'">'+label+'</button>').join('')+'</section>':'';
    const weeklyEntry=chapterVisible?'<button class="btn secondary" data-east-weekly>江东周战役</button>':'';
    pane.innerHTML=reviewing?preparationPane(g,combat):
      ((tab==='build'||tab==='battle')?battle.desk()+preparationLink(g,combat):'')+(tab==='build'?(selected!=='camp'?levy.notice():'')+journeyEntry(state)+weeklyEntry+chapterHtml:'')+views[tab]()+(tab==='battle'?(weeklyEntry||(state.campaign.hefei?'<button class="btn secondary" data-east-weekly>江东周战役 · 周战报</button>':''))+chapterHtml:'');
    if(tab==='draw')updateClock(state,g.clockNow());
    pane.scrollTop = scroll;
    const rounds=pane.querySelector('.round-pills');
    if(rounds)rounds.scrollLeft=roundScroll;
    const commanderDetails=pane.querySelector('.commander-details');
    if(commanderDetails&&commanderDetailsOpen)commanderDetails.open=true;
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
    const status=countdown(id,now);
    return job ? (status==='可领取'?collect:activity+' · '+status) : start;
  }
  function recoveryStep(now) {
    if (state.wallet.troops>=combat.MIN_TROOPS) return ['begin','去流寇营地整队','先面对 '+combat.targets.bandits.troops+' 人守军，查看敌阵和伤亡风险再出征。'];
    if (state.jobs.camp) return ['camp','军营 · '+guideWork('camp',now),'完成这批训练，再点兵入伍。'];
    const {cost}=g.jobSpec('camp','spear');
    if (state.wallet.food<cost.food) return ['farm','农田 · '+guideWork('farm',now),'还缺 '+(cost.food-state.wallet.food)+' 粮草。农田自动生长，成熟后可免费收割。'];
    if (state.wallet.wood<cost.wood) return ['forest','林场 · '+guideWork('forest',now),'还缺 '+(cost.wood-state.wallet.wood)+' 木材。林场自动伐木，完成后可免费领取。'];
    return ['camp','军营 · 补充长矛兵','补给已齐。训练并点兵入伍，凑够 '+combat.MIN_TROOPS+' 人即可重新出征。'];
  }
  function guideStep(now) {
    const next=g.guideStep(now);
    if(next)return {...next,kind:'intro',label:'首战指引　'+next.number+' / 5',route:['report','resume'].includes(next.code)?next.code:'guide-'+next.code,hide:'skip'};
    const latest=state.reports[0];
    if (!state.mission && latest?.outcome==='loss' && state.recoveryHiddenFor!==(latest.start ?? latest.end ?? 0)) {
      const [route,action,description]=recoveryStep(now);
      const result=latest.player===0?'出征队伍全灭':'战败归营，损失 '+(latest.count-latest.player)+' 人';
      return {kind:'recovery',label:'战败重整',title:result+' · 在册 '+state.wallet.troops+' 人',description,route,action,secondary:['report','看战报'],hide:'dismiss'};
    }
    return null;
  }
  function updateGuide(now) {
    const guide=$('march-guide');
    const step=guideStep(now);
    guide.hidden=!step;
    if (!step) return;
    guide.dataset.kind=step.kind;
    const action=(route,label,style='',disabled=false)=>'<button type="button" '+(disabled?'disabled ':'')+'class="guide-action '+style+'" data-route="'+route+'">'+label+'</button>';
    const content='<div class="guide-copy"><strong>'+step.label+'</strong><span>'+step.title+'</span><p>'+step.description+'</p></div><div class="guide-controls">'+
      action(step.route,step.action,'primary',step.waiting)+(step.secondary?action(...step.secondary):'')+action(step.hide,step.kind==='recovery'?'收起':'跳过引导','quiet')+'</div>';
    if (guide.dataset.content===content) return;
    const focus=guide.contains(document.activeElement)?document.activeElement.dataset.route:null;
    guide.dataset.content=content;
    guide.innerHTML=content;
    if (focus) (guide.querySelector('[data-route="'+focus+'"]')||guide.querySelector('.primary')).focus({preventScroll:true});
  }
  function update(now, animate=false) {
    $('resources').innerHTML = Object.entries(resources).filter(([id])=>id!=='elite').map(([id,[name,symbol]])=>
      '<div class="resource '+id+'">'+icon(symbol)+'<small>'+(id==='orders'?'普／精':name)+'</small><strong>'+state.wallet[id]+(id==='orders'?'／'+state.wallet.elite:'')+(id==='troops'?'/'+g.troopCap():'')+'</strong></div>').join('');
    $('save-status').textContent = g.cloud?'云端试玩 ▾':g.saveAvailable?'本地存档 ▾':'存档不可用';
    $('map-level').textContent = '主城 '+state.levels.town+' 级'+(state.recruit.equipped.banner?' · '+state.recruit.equipped.banner+'旗':'');
    $('chronicle').textContent = state.log;
    $('chronicle-preview').textContent = state.log;
    const goal = tasks[state.task];
    const objective=$('objective');
    objective.hidden=!goal;
    objective.innerHTML=goal?'<span class="detail-icon">'+icon('task')+'</span><div><strong>发展目标 · '+goal.name+
      '</strong><small>'+goal.description+'</small></div><span class="reward">'+icon('ticket')+goal.reward+'</span>':'';
    updateMarkers(now);
    battle.updateMap(now,tab==='battle');
    news.refresh();
    updateGuide(jobTime(now));
    renderRoad($('road-intel'),state,jobTime(now),tab,tab==='battle'?(battle.mapRegion()||roadDistrict):roadDistrict);
    renderFrontier($('front-advance'),g.frontPlan(jobTime(now)),tab);
    updatePane(now,animate);
    updateAudio(now);
  }
  function updateAudio(now) {
    const frame=tab==='battle'?battle.audioState(now):null;
    const details=$('battle-detail').open;
    audio.setScene(details||frame?'battle':$('realm-map').dataset.mode==='world'?'world':'city');
    audio.simpleRound(frame);
  }
  function switchTab(next, focus=false, preparation=false) {
    reviewPrep=preparation;
    if(next!=='heroes')expeditionEditor=false;
    if(next==='draw'&&tab!=='draw')resetRecruitmentView();
    tab = next;
    document.querySelector('.workspace').dataset.view=tab;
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
  const campaignView=initGridPractice(true);
  function enterGrid(report){
    const {start,targetId}=report;
    const current=()=>[...g.field.attacks(),...state.reports].find(m=>m?.grid&&m.start===start&&m.targetId===targetId);
    const send=cmd=>transact(async()=>{
      const m=current();
      if(m&&!m.outcome&&m.rounds.length+1===cmd.round)await g.issueGrid(cmd);
      update(Date.now());
      return current();
    });
    campaignView(report,send,current,null,report.defense?{
      available:()=>g.field.freeSlot()>=0&&g.field.unitsOut().length<5&&g.field.canAid(current(),g.clockNow()),
      open:()=>{
        battle.another(targetId);switchTab('battle',true);
        ($('field-actions')||pane).scrollIntoView({block:'center'});
      }
    }:null);
  }
  async function openReport(index,now) {
    if (!state.reports[index]) return;
    if(!state.guideDone)await g.finishGuide();
    if(state.reports[index]?.grid)return enterGrid(state.reports[index]);
    battle.startReplay(index,now);
    switchTab('battle');
  }
  async function followRoute(route,now) {
    if(route.startsWith('guide-')){
      const msg=await g.guideAct(route.slice(6));
      update(Date.now());if(msg)showMessage(msg);return;
    }
    if (route==='skip') {await g.finishGuide(); return updateGuide(now);}
    if (route==='dismiss'||route==='recover') {await g.showRecovery(route==='recover'); return updateGuide(now);}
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
    if (route==='report') await openReport(0,now);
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
    if(event.target.dataset.expeditionSeat!==undefined){teamEditor.assign(Number(event.target.dataset.expeditionSeat),event.target.value);updatePane(Date.now());}
    if(event.target.id==='catalog-officer'||event.target.hasAttribute('data-recruit-officer')){selectCatalog(event.target.value);updatePane(Date.now());}
  });
  function transact(command){
    return withSaveLock(()=>{
      const changed=g.restore();
      if(changed)update(Date.now());
      return command();
    });
  }
  const refreshRoles=installRoleControls(g,transact);
  const openJourney=installJourney(g,combat,transact,()=>update(Date.now()),campaignView,()=>switchTab('draw',true));
  const openEastWeekly=installEastWeekly(g,combat,transact,()=>update(Date.now()),campaignView);
  onOtherTabSave(()=>{if(g.restore())update(Date.now());});
  document.addEventListener('click',event=>{
    const el=event.target.closest('button');
    if(el)void transact(()=>handleButton(el)).catch(()=>showMessage('操作未确认，请检查连接并刷新进度'));
  });
  function openPreparation(){
    if(!state.preparation)return;
    battle.selectRegion('east');battle.pickTarget('huochuan');switchTab('battle',true,true);
    pane.scrollIntoView({block:'nearest'});
  }
  function openExpeditionEditor(fromWild=false){
    expeditionReturn=tab;expeditionPreparation=reviewPrep;expeditionWild=fromWild;
    teamEditor.select(Math.max(0,battle.expeditionSlot()??0));
    expeditionEditor=true;switchTab('heroes',true);
  }
  async function handleButton(el){
    if(el.dataset.fieldMeet||el.dataset.fieldFort||el.id==='fort-news'){
      const serial=Number(el.dataset.watch==='meet'?el.dataset.reference:el.dataset.fieldMeet);
      if(serial){
        const msg=await g.defendPost(serial);
        update(Date.now());if(msg)showMessage(msg);
      }
      const m=g.field.attacks().find(r=>r.defense&&(serial?r.postSerial===serial:r.start===Number(el.dataset.fieldFort||el.dataset.reference)));
      if(m){battle.watch(m.start);switchTab('battle',true);enterGrid(m);}
      return;
    }
    if(el.dataset.fieldRecall){
      const msg=await g.recallPost(Number(el.dataset.fieldRecall));
      update(Date.now());if(msg)showMessage(msg);return;
    }
    if(el.dataset.fieldView||el.dataset.fieldAid||el.dataset.fieldPost||el.hasAttribute('data-field-next')){
      const m=g.field.attacks().find(v=>v.start===Number(el.dataset.fieldAid));
      const post=state.posts.find(p=>p.serial===Number(el.dataset.fieldPost));
      if(el.dataset.fieldView)battle.watch(Number(el.dataset.fieldView));
      else battle.another(m?.targetId||post?.targetId);
      switchTab('battle',true);
      if(m||post)($('field-actions')||$('pane')).scrollIntoView({block:'center'});
      else if(matchMedia('(max-width:760px)').matches)$('realm-map').scrollIntoView({block:'start'});
      return;
    }
    if(el.dataset.muster){
      const op=el.dataset.muster;
      if(op==='camp'){
        trainingPlan=null;selected='camp';switchTab('build');
        $('levy')?.scrollIntoView({block:'start'});return;
      }
      const message=await levy.act(op,trainingUnit);
      update(Date.now());
      if(message!==null)showMessage(message||'请核对可用兵力、训练队列和资源');
      return;
    }
    if(el.dataset.expedition){
      const action=el.dataset.expedition;
      if(action==='open')return openExpeditionEditor();
      if(action==='back'){
        expeditionEditor=false;
        if(expeditionReturn==='battle'&&g.expeditionTeams()[teamEditor.slot])battle.pickExpedition(teamEditor.slot);
        switchTab(expeditionReturn,true,expeditionPreparation);
        if(expeditionWild)wilds.open();
        return;
      }
      if(action==='recruit'){expeditionEditor=false;return switchTab('draw',true);}
      const result=await teamEditor.action(action,Number(el.dataset.slot));
      if(result)showMessage(result);
      return updatePane(Date.now());
    }
    if(el.hasAttribute('data-military-open'))return news.open();
    if(el.hasAttribute('data-journey-open'))return openJourney();
    if(el.dataset.journeyHero!==undefined)return openJourney(Number(el.dataset.journeyHero));
    if(el.hasAttribute('data-east-weekly'))return openEastWeekly();
    if(el.dataset.crossing){
      const op=el.dataset.crossing,chapter=crossingPanel(state);
      if(!chapter.actions.some(([key])=>key===op))return;
      if(op==='go'){battle.selectRegion('east');battle.pickTarget(chapter.target);switchTab('battle',true);pane.scrollIntoView({block:'nearest'});return;}
      const msg=op==='supply'?await g.collectSupply():await g.crossingOrder(op);
      if(msg||op==='supply')showMessage(msg||'粮船正在途中，暂时没有可领取的补给');
      update(Date.now());return;
    }
    if(el.dataset.prepSource){
      const [form,army,team]=JSON.parse(decodeURIComponent(el.dataset.prepSource));
      const message=await g.savePreparation(form,army,team);
      if(message!=='横江备战草案已保存'){if(message)showMessage(message);return;}
      document.querySelector('.red-lab[open]')?.close();
      openPreparation();return;
    }
    if(el.dataset.prep){
      const op=el.dataset.prep,id=Number(el.dataset.plan);
      if(op==='open'){openPreparation();return;}
      if(!state.preparation||id!==state.preparation.id){update(Date.now());return;}
      if(op==='dismiss'){switchTab('build',true);return;}
      if(op==='camp'){
        trainingPlan=id;trainingUnit=el.dataset.unit;selected='camp';battle.selectMap('town');switchTab('build',true);
        pane.scrollIntoView({block:'nearest'});return;
      }
      if(op==='team'){
        const message=await g.choosePreparationTeam(id,Number(el.dataset.slot));
        if(message)showMessage(message);
        return update(Date.now());
      }
      const confirmed=op==='confirm';
      if(confirmed&&!g.assignedPreparationTeam())return;
      const msg=confirmed?await g.confirmPreparation(id):await g.adjustPreparation(id,op);
      if(msg)showMessage(msg);
      if(confirmed&&!state.preparation&&state.mission)battle.watch(state.mission.start);
      if(!state.preparation)switchTab(confirmed?'battle':'build',true);else update(Date.now());
      return;
    }
    if(el.dataset.action==='prep-collect'){
      const msg=await g.collectPreparation(Number(el.dataset.plan),Number(el.dataset.end));
      if(msg)showMessage(msg);
      if(msg?.startsWith('点兵入伍')&&state.preparation)openPreparation();else update(Date.now());
      return;
    }
    if(el.dataset.action==='prep-train'){
      const msg=await g.trainPreparation(Number(el.dataset.plan),el.dataset.unit);
      if(msg)showMessage(msg);update(Date.now());return;
    }
    if(el.dataset.roadDistrict){
      const id=el.dataset.roadDistrict;
      if(!districts[id]||!state.campaign[districts[id].gate])return;
      roadDistrict=id;
      if(tab==='battle')battle.selectRegion(id);
      update(Date.now());return;
    }
    if(el.dataset.road){
      const id=el.dataset.road;
      if(!Object.hasOwn(roadSites,id)||!roadBrief(state,jobTime(Date.now()),roadSites[id].region)?.open)return;
      roadDistrict=roadSites[id].region;battle.selectRegion(roadDistrict);battle.pickTarget(id);switchTab('battle',true);pane.scrollIntoView({block:'nearest'});return;
    }
    if(el.dataset.roadFarm!==undefined){
      selected='farm';battle.selectMap('town');switchTab('build',true);pane.scrollIntoView({block:'nearest'});return;
    }
    if(el.dataset.roadReport!==undefined){
      const i=state.reports.findIndex(r=>r.road&&r.start===Number(el.dataset.roadReport));
      if(i>=0){await openReport(i,Date.now());pane.scrollIntoView({block:'nearest'});}
      return;
    }
    if(el.dataset.frontPref){
      const key=el.dataset.frontPref;
      await g.frontPreference(key);
      if(key==='show'&&tab!=='build'){battle.selectMap('town');switchTab('build');}
      else update(Date.now());
      return;
    }
    if(el.dataset.frontGo){
      const plan=g.frontPlan(jobTime(Date.now())),slot=el.dataset.frontGo;
      if(!plan)return;
      const pact=slot==='pact',a=plan[slot];
      if(pact?(el.dataset.id!==plan.focus.id||!plan.canPact||state.mission||state.hunt?.active):(!a||a.disabled||el.dataset.op!==a.op||el.dataset.id!==(a.id||'')))return;
      if(pact||a.op==='site'||a.op==='map'){
        battle.selectRegion(plan.focus.id);
        battle.pickTarget(pact||a.op==='map'?plan.focus.gateId:a.id);
        switchTab('battle',true);
        (pact?pane.querySelector('.region-event')||pane:pane).scrollIntoView({block:'nearest'});
      }else if(a.op==='mission'){
        battle.watch(state.mission.start);switchTab('battle',true);pane.scrollIntoView({block:'nearest'});
      }else if(a.op==='hunt'){$('open-wilds').click();}
      else{
        const message=a.op==='upgrade'?await g.upgrade(a.id):await g.work(a.id,Date.now(),'spear');
        update(Date.now());if(message)showMessage(message);
      }
      return;
    }
    if(el.id==='save-status'){
      refreshRoles();const dialog=$('save-mode');dialog.querySelector('h2').textContent=g.cloud?'云端试玩存档':'本地试玩存档';
      dialog.querySelector('p').textContent=g.cloud?'当前在 X5 保存进度。返回本地可继续此前的单机进度。':'X5 云端试玩使用独立进度。当前本地武将和资源将保留，随时可以切回。';
      if(onPages&&!g.cloudIdentity?.bound)dialog.querySelector('p').textContent=g.cloud?
        '请先绑定角色并保存找回码，换设备或 X5 入口变更后可凭码继续。':
        '已有 X5 角色请用找回码登录。旧网址的本地存档保留在原浏览器和原网址下。';
      $('switch-save').textContent=g.cloud?'返回本地存档':'进入云端试玩';dialog.showModal();return;
    }
    if(el.id==='resume-cloud-play'){
      $('save-mode').close();
      const brief=returnBrief(state,combat,g.clockNow());
      if(brief?.kind==='report')return openReport(0,Date.now());
      if(brief?.kind==='preparation')return openPreparation();
      if(brief?.kind==='hunt')return $('open-wilds').click();
      if(brief?.kind==='camp'){selected='camp';battle.selectMap('town');return switchTab('build',true);}
      if(brief?.kind==='mission'){battle.watch(state.mission.start);return switchTab('battle',true);}
      return;
    }
    if(el.id==='switch-save')return chooseCloud(!g.cloud);
    if(el.id==='close-save')return $('save-mode').close();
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
      trainingPlan=null;selected = el.dataset.building;
      switchTab('build');
      if(selected==='camp')$('levy')?.scrollIntoView({block:'start'});
      return;
    }
    const now = Date.now();
    if(el.dataset.recruit){
      const msg=await recruitAction(g,el);
      update(now);
      if(msg)showMessage(msg);
      pane.querySelector('.exchange-confirm')?.scrollIntoView({block:'nearest'});
      return;
    }
    if (el.dataset.training) {
      trainingPlan=null;trainingUnit=el.dataset.training;
      return updatePane(now);
    }
    if(el.dataset.promote!==undefined){
      const message=await g.develop(Number(el.dataset.promote),'level');
      update(Date.now());if(message)showMessage(message);return;
    }
    if (el.dataset.inspectHero!==undefined) {
      inspectingHero=Number(el.dataset.inspectHero);
      return switchTab('heroes');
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
    if (el.dataset.comparisonTrial!==undefined) return battle.openComparisonTrial(el);
    if (el.dataset.battle) {
      if (['detail','red-watch','red-lab'].includes(el.dataset.battle)) return battle.openDetail(el);
      if (el.dataset.battle==='camp') {
        selected='camp';
        return switchTab('build',true);
      }
      if(el.dataset.battle==='grid-open'||el.dataset.battle==='grid-finish'){
        const m=battle.focusBattle();
        if(!m?.grid||g.clockNow()<m.arrive)return;
        if(el.dataset.battle==='grid-open')return enterGrid(m);
        if(!m.outcome){
          const msg=await g.issueGrid({start:m.start,round:m.rounds.length+1,finish:true});
          update(Date.now());if(msg)showMessage(msg);
        }
        return;
      }
      const before=state.mission;
      const message = await battle.control(el.dataset.battle,now,el.dataset.choice);
      const nextTarget=state.mission?.targetId;
      if(el.dataset.battle==='deploy'&&state.mission!==before&&(Object.hasOwn(shudaoSites,nextTarget)||isCorridorDispatch(nextTarget)))corridor.open();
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
    const message = await (action?.startsWith('develop-') ? g.develop(Number(el.dataset.hero),action.slice(8)) : operations[action]?.());
    if (!message) return;
    update(now,action==='draw');
    if (action==='upgrade') {
      const marker=$(tag(selected,'marker'));
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        marker.querySelector('.building-art').animate?.([{filter:'brightness(1.45)'},{filter:'brightness(1)'}],{duration:500});
      }
      showMessage(message+' · '+media.buildingStages[selected][state.levels[selected]-1]);
    } else showMessage(message);
  }
  function showMessage(message) {
    $('toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>$('toast').textContent='',2800);
  }
  buildMarkers();
  battle.buildMarkers();
  if(!g.cloud)void transact(()=>{const changed=g.reconcile();if(g.settleBattle(combat.large||state.mission?.grid?g.clockNow():Date.now())||changed)update(Date.now());});
  const missionTarget = globalThis.SanguoBattle.targets[state.mission?.targetId];
  if (missionTarget?.region || missionTarget?.archived) {
    battle.selectRegion(missionTarget.region);
    if(combat.large)battle.watch(state.mission.start);
    else if (missionTarget.region) battle.pickTarget(state.mission.targetId);
    switchTab('battle');
  } else if (state.mission) {if(combat.large)battle.watch(state.mission.start);switchTab('battle');}
  else update(Date.now());
  let lastTimer = '',syncPending=false,nextCloudSync=0;
  setInterval(() => {
    const now = Date.now();
    const serverNow=g.clockNow();
    const due=g.field.defense.pending(serverNow)||state.posts.some(p=>p.end&&p.end<=serverNow)||g.field.attacks().some(m=>
      (m.grid&&!m.outcome?m.battleEnd:m.end)<=(combat.large||m.grid||g.cloud?serverNow:now));
    const creditDue=serverNow-state.recruit.cursor>=3600000;
    const day=Math.floor((serverNow+8*3600000)/86400000);
    const scheduled=due||state.ward?.light.some(j=>j.end<=serverNow)||creditDue||day>state.recruit.daily.day;
    if(g.cloud){
      if(!syncPending&&now>=nextCloudSync&&(scheduled||document.visibilityState==='visible')){
        syncPending=true;
        void transact(async()=>{
          const old=JSON.stringify(state);
          const message=await g.sync();
          if(old!==JSON.stringify(state))update(now);
          if(message)showMessage(message);
        }).catch(()=>showMessage('云端同步暂缓')).finally(()=>{syncPending=false;nextCloudSync=Date.now()+(state.mission||state.hunt?.active||state.posts.some(p=>p.recall||p.raidAt-serverNow<=65000)?1000:10000);});
      }
    }else if(scheduled)void transact(()=>{
      const changed=g.reconcile(),result=g.settleBattle(combat.large||state.mission?.grid?serverNow:now);
      if(changed||result)update(now);
      if(result){showMessage(result);if(state.reports[0]?.outcome==='win')audio.effect('victory');}
    });
    if(tab==='draw')updateClock(state,serverNow);
    globalThis.SanguoBattleDetail.tick(now);
    if(news.refresh()||state.mission||state.posts.length)battle.updateMap(now,tab==='battle');
    if (tab==='battle') {
      battle.updateSupply(now);
      const frame = battle.tick(now);
      if (frame!==lastBattleFrame) {
        lastBattleFrame = frame;
        if (frame!=='setup') updatePane(now);
      }
    }
    updateAudio(now);
    const timer = Object.keys(state.jobs).map(id=>{
      if(!resourceBuildings.includes(id))return id+countdown(id,now);
      const stock=g.production(id,jobTime(now));
      return id+':'+stock.batches+':'+(stock.batches===storageBatches?0:Math.ceil((stock.end-jobTime(now))/1000));
    }).join('|')+(state.posts.length?battle.fieldStamp(serverNow):'')+(state.mission&&!state.guideDone?'|'+Math.floor(jobTime(now)/1000):'');
    if (timer===lastTimer) return;
    lastTimer = timer;
    updateMarkers(now);
    updateGuide(jobTime(now));
    renderRoad($('road-intel'),state,jobTime(now),tab,tab==='battle'?(battle.mapRegion()||roadDistrict):roadDistrict);
    renderFrontier($('front-advance'),g.frontPlan(jobTime(now)),tab);
    if (tab==='build'&&!document.activeElement?.closest('#levy input,#levy select')) updatePane(now);
  },125);
}
