import {acceptsGrid,fieldRound} from '../core/systems/grid-field';
import {campaignGrid} from '../core/systems/grid-campaign';
import {expeditionLabel} from './expedition-teams';
import {fillRoster,optimizeRoster} from '../core/systems/army-draft';
import {terrainFor,terrainRules,signed,formationEdge,activeEffects,openingHighlights} from '../core/systems/battle-strategy';
import {officerAwards} from '../core/systems/officer-ledger';
import {battleParties,castIdentity} from '../core/systems/battle-presentation';
import {interceptOrders,veteranReviewLines,orderedTarget} from '../core/systems/veterans';
import {jointLines} from '../core/systems/joint-report';
import {crossingBoatGeo,crossingRoutes,crossingReport} from '../core/systems/jiangdong-crossing';
import {prepareButton} from './preparation';
import {encounterFor,specialRound} from '../core/systems/rematch';
import {createLineupComparison,comparisonNote} from '../core/systems/lineup-comparison';
import './lineup-comparison.css';
import {waterLineup,waterSites} from '../core/systems/waterfront';
import {roadResult,roadPreview,districts} from '../core/systems/grain-road';
import {attachAtlasLabels} from './atlas-labels';
import {theatreBounds,theatreLabels,theatreImage,siteBuilding} from '../render/campaign-art';
import './cartography.css';
import {fieldDesk,fieldNote} from './field-desk'
import {lossNote} from './muster'
import {convoySite} from '../core/systems/convoy';
import {convoyLedger,convoyStation} from './convoy';
import {scoutPanel,scoutingReport,tacticText} from './garrison';
import './convoy.css';
export function initBattleView() {
  const g = globalThis.Sanguo;
  const b = globalThis.SanguoBattle;
  const comparison=createLineupComparison(b);
  const {state,freight} = g;
  const {formations, targets, landTypes, regions, outcomes, MIN_TROOPS, ROUND_MS, unitTypes, unitIds} = b;
  const media = globalThis.SanguoMedia;
  const selections = {town:'bandits'};
  let mapMode = 'town';
  let routeId=null;
  let region = null;
  let formation = 'wedge';
  let selectedArmy = null;
  let expeditionSlot=null,order='volley';
  let replay = null;
  const map = document.getElementById('battle-map');
  const field=g.field,desk=fieldDesk(g,b,map,project,theatreBounds);
  const stock=()=>field.available();
  let watching;
  const mapPins = document.getElementById('battle-markers');
  const layoutAtlas=attachAtlasLabels(document.getElementById('realm-map'),mapPins,document.getElementById('atlas-leaders'));
  const line = map.querySelector('.march-route');
  const routeShadow=map.querySelector('.march-shadow');
  const armyPin = map.querySelector('.army-pin');
  const inWorld = target => Boolean(target.region || target.archived);
  const currentTarget = () => selections[mapMode==='town'?'town':region];
  const selectedRoute=()=>currentTarget()===convoySite&&routeId?g.scoutRoute(routeId):null;
  const siege=()=>field.attacks().find(m=>m.defense&&!m.outcome&&m.targetId===currentTarget());
  const plannedTarget=()=>selectedRoute()||(siege()?field.defense.threat(currentTarget()):g.campaignTarget(currentTarget()));
  const label = target => (target.land||target.veteran) ? target.level+' 级'+target.kind : target.kind;
  function project([longitude,latitude], bounds=theatreBounds) {
    const [west,south,east,north] = bounds;
    return [(longitude-west)/(east-west)*100,(north-latitude)/(north-south)*100];
  }
  const position = ([x,y]) => 'left:'+x+'%;top:'+y+'%';

  function buildMarkers() {
    mapPins.innerHTML = Object.entries(targets).filter(([,target])=>!target.archived).map(([id,target]) => {
      const sign = target.land ? landTypes[target.land].sign : target.campaign?'关':'⚑';
      const point = target.region ? project(target.geo,regions[target.region].bounds) : target.pos;
      const style = target.land?' resource-marker '+target.land:target.campaign?' campaign-marker':'';
      return '<button class="marker enemy-marker'+style+'" id="pin-'+id+'" data-target="'+id+'" data-stamp="'+siteBuilding(target)+'" aria-pressed="false" style="'+position(point)+'" '+(target.region?'hidden ':'')+
        'aria-label="'+target.name+'，'+label(target)+(target.enemy?'，'+target.enemy:'')+'"><span class="map-pin-symbol" aria-hidden="true">'+sign+'</span><span class="pin-name">'+target.name+'</span><small>'+(target.land?'Lv.'+target.level:target.kind)+'</small></button>';
    }).join('')+Object.entries(regions).map(([id,item])=>
      '<button class="marker region-marker" data-stamp="town-6" data-region="'+id+'" hidden style="'+position(project(item.pin))+'">'+item.name+'</button>'
    ).join('')+'<img id="crossing-freight" hidden loading="lazy" src="assets/effects/fire-skiff.webp" alt="横江运粮船" style="'+position(project(crossingBoatGeo,regions.east.bounds))+'"><span class="world-origin" id="world-origin" hidden></span>';
  }

  function selectMap(mode) {
    if(b.large){watching=null;replay=null;}
    comparison.clear();
    routeId=null;
    selectedArmy=null;
    mapMode = mode;
    const world = mode==='world';
    const realm = document.getElementById('realm-map');
    realm.dataset.mode = mode;
    const area = regions[region];
    realm.classList.toggle('atlas-detail',world&&Boolean(area));
    realm.setAttribute('aria-label',world?'三国世界地图':'青川城沙盘');
    document.getElementById('town-map-image').hidden = world;
    const image = document.getElementById('world-map-image');
    image.hidden = !world;
    const bounds = area?.bounds || theatreBounds;
    if (world) {
      const src = 'shudao-art/'+theatreImage(region||'overview');
      if (image.getAttribute('src') !== src) image.src = src;
      Object.assign(image.style,{left:'0',top:'0',width:'100%',height:'100%'});
    }
    document.getElementById('map-kicker').textContent = world?(area?.landmark||'汉末三国 · 地理总览'):'领地沙盘';
    document.getElementById('map-name').textContent = world?(area?.name||'三国舆图'):'青川城';
    document.getElementById('map-level').hidden = world;
    document.getElementById('markers').hidden = world;
    const origin = document.getElementById('world-origin');
    origin.hidden = !world || !area;
    if (area) {
      origin.textContent = area.originName;
      origin.style.cssText = position(project(area.origin,bounds));
    }
    const labels = document.getElementById('geography-labels');
    labels.hidden = !world;
    labels.innerHTML = (area?.labels||theatreLabels).map(([name,x,y])=>'<span style="'+position(project([x,y], bounds))+'">'+name+'</span>').join('');
    document.getElementById('world-overview').hidden = !world || !area;
    document.getElementById('world-legend').hidden = !world || !area;
    document.querySelectorAll('[data-map-mode]').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.mapMode===mode)));
    for (const item of mapPins.querySelectorAll('button[data-target]')) {
      const target = targets[item.dataset.target];
      item.hidden = world ? !region || target.region!==region || (target.road&&!state.campaign[districts[target.region].gate]) : inWorld(target);
    }
    for (const item of mapPins.querySelectorAll('button[data-region]')) item.hidden = !world || Boolean(region);
    layoutAtlas();
    replay = null;
  }
  function selectRegion(id) {
    region = Object.hasOwn(regions,id) ? id : null;
    if (region && !selections[region]) selections[region] = Object.keys(targets).find(key=>targets[key].region===region);
    selectMap('world');
  }

  function updateMap(now, active) {
    document.getElementById('crossing-freight').hidden=!(mapMode==='world'&&region==='east'&&state.crossing?.cleared);
    let relayout=false;
    for (const item of mapPins.querySelectorAll('button[data-target]')) {
      const id = item.dataset.target;
      if(id==='huochuan'){
        const flag=state.crossing?.cleared?'横江渡 · 通航':targets[id].name;
        const name=item.querySelector('.pin-name');
        if(name.textContent!==flag){name.textContent=flag;item.setAttribute('aria-label',flag);relayout=true;}
      }
      if(targets[id].news){
        const event=g.militaryNews('field',g.clockNow());
        const visible=mapMode==='world'&&region===targets[id].region&&
          ((event?.target===id&&!event.resolved)||field.attacks().some(m=>m.targetId===id));
        if(item.hidden===visible){item.hidden=!visible;relayout=true;}
      }
      if(targets[id].road){
        const hide=!(mapMode==='world'&&region===targets[id].region&&state.campaign[districts[region].gate]);
        if(item.hidden!==hide){item.hidden=hide;relayout=true;}
      }
      item.setAttribute('aria-pressed', String(active && !item.hidden && id===(focusBattle()?.targetId ?? currentTarget())));
      item.classList.toggle('controlled',Object.hasOwn(state.territory,id)||Boolean(state.campaign[id]||state.eliteVictories?.[id]));
    }
    const mission = state.mission;
    if(relayout)layoutAtlas();
    if(b.large)return desk.paint(g.clockNow(),mapMode==='world',region);
    const target = mission && targets[mission.targetId];
    map.hidden = !target || target.archived || (mapMode==='world' ? !target.region || (region&&target.region!==region) : inWorld(target));
    if (map.hidden) return;
    const icon=mission.convoy?'粮':'军';
    if(armyPin.dataset.icon!==icon){
      armyPin.dataset.icon=icon;
      armyPin.textContent=icon;
      armyPin.style.backgroundImage=mission.convoy?'url('+media.effects.convoyCart+')':'';
    }
    armyPin.classList.toggle('convoy-cart',Boolean(mission.convoy));
    const p = b.progress(mission,mission.grid?g.clockNow():now);
    const area=regions[target.region],bounds=region?area?.bounds:theatreBounds;
    const [originX,originY]=area?project(target.newsOrigin||area.origin,bounds):g.buildings.town.pos;
    const [x,y]=area?project(target.geo,bounds):target.pos;
    for(const segment of [routeShadow,line]){
      segment.setAttribute('x1',originX);
      segment.setAttribute('y1',originY);
      segment.setAttribute('x2',x);
      segment.setAttribute('y2',y);
    }
    armyPin.style.left = (originX+(x-originX)*p.fraction)+'%';
    armyPin.style.top = (originY+(y-originY)*p.fraction)+'%';
    map.dataset.phase = p.phase;
    armyPin.textContent=mission.convoy?'粮':({march:'出征',fight:'交战',return:'回营',done:'归营'}[p.phase]||'军');
  }

  const heading = (title,sub) => '<div class="detail"><span class="detail-icon battle-emblem" aria-hidden="true">軍</span><div><small>'+sub+'</small><h1>'+title+'</h1></div></div>';
  const lootText = loot => Object.entries(loot).map(([id,amount])=>g.resources[id][0]+' +'+amount).join(' · ');
  const costText = cost => Object.entries(cost).map(([id,amount])=>g.resources[id][0]+' '+amount).join(' · ') || '无资源消耗';
  const button = (label,action,opts={}) => '<button class="btn'+(opts.main?'':' secondary')+'" data-battle="'+action+'" '+(opts.disabled?'disabled':'')+'>'+label+'</button>';
  const currentExpedition=()=>{
    const squads=g.expeditionTeams();
    const free=b.large?field.freeSlot():-1;
    return expeditionSlot??(free>=0?free:squads.findIndex(Boolean));
  };
  const teamIds=()=>g.expeditionTeams()[currentExpedition()]||[];
  function pickExpedition(slot){
    if(!g.expeditionTeams()[slot])return;
    expeditionSlot=slot;
    if(b.large){
      const plan=state.loadouts[slot];
      formation=plan?.formation||'wedge';
      selectedArmy=plan?{...plan.army}:null;
      comparison.clear();
    }
  }
  const commanderId=()=>teamIds()[0]??null;
  function armyLimit(){
    return Math.min(g.commandLimit(teamIds()),selectedRoute()?freight.max:Infinity,b.total(stock()));
  }
  function suggestedArmy(target) {
    const suggested = b.large?(target.suggested||Math.ceil(target.troops*1.25)):target?.region ? Math.max(8,Math.ceil(target.troops*1.5)) : 16;
    const defenders = b.defendingArmy(target);
    const priority = unitIds.slice().sort((a,z)=>defenders[unitTypes[z].beats]-defenders[unitTypes[a].beats]);
    const result = b.spearRoster(0);
    let open=Math.min(armyLimit(),suggested);
    for (const id of priority) {
      result[id]=Math.min(stock()[id],open);
      open-=result[id];
    }
    return result;
  }
  const army = () => selectedArmy || (!selectedRoute()&&state.loadouts[currentExpedition()]?.army) || suggestedArmy(plannedTarget());
  const campaignBonus=()=>Object.keys(state.campaign).length*.05+field.coverage(currentTarget()).percent/100;
  function optimizeArmy(){
    const target=orderedTarget(plannedTarget(),order),limit=armyLimit();
    const total=Math.min(limit,Math.max(selectedRoute()?freight.min:MIN_TROOPS,b.total(army())||b.total(suggestedArmy(target))));
    const team=teamIds().map(g.commandProfile),pact=g.regionalPact(target.region);
    const bonus=campaignBonus()+(team[0]?.attack||0);
    return optimizeRoster(b,stock(),army(),total,roster=>b.openingStrength(roster,formation,target,bonus,pact,team));
  }
  const comparisonKey=()=>currentTarget()+'|'+(routeId||'');
  const draft=()=>({army:army(),formation,team:teamIds(),expeditionSlot:currentExpedition(),...(plannedTarget()?.veteran==='sanying'?{order}:{})});
  function compareReview(){
    return comparison.review(g,{id:currentTarget(),target:plannedTarget(),bonus:campaignBonus(),
      pact:g.regionalPact(targets[currentTarget()].region),...(selectedRoute()?{min:freight.min,max:freight.max}:{})},draft());
  }
  function comparisonPanel(){
    if(comparison.key!==comparisonKey())return button('对比两套配队','compare-open');
    const {rows,verdict}=compareReview();
    return '<h2 class="section-title">同敌推演 <small>'+plannedTarget().name+'</small></h2><p class="compare-verdict">'+verdict+'</p>'+
      '<div class="compare-plans">'+rows.map((r,i)=>{
        const name=i?'B':'A',active=comparison.slot===i;
        return '<article data-plan="'+name+'" class="'+(active?'editing':'')+'"><header>方案 '+name+'</header>'+
          (r.error?'<p>'+r.error+'</p>':'<strong>'+r.losses+'</strong><p>'+r.range+'</p><small>'+r.officers+' · '+r.units+'</small><p>'+r.reason+'</p><p class="strategy-compare">'+r.bondText+'</p>')+
          '<button id="edit-plan-'+name+'" class="btn secondary" data-battle="compare-slot" data-choice="'+i+'" aria-pressed="'+active+'">'+(active?'正在编辑 ':'编辑方案 ')+name+'</button>'+
          '<button class="btn secondary" data-comparison-trial="'+i+'" '+(r.error?'disabled':'')+'>演武试打 '+name+'</button></article>';
      }).join('')+'</div><p class="hint">'+comparisonNote+'</p>'+button('收起对比','compare-close');
  }
  function openComparisonTrial(source){
    if(comparison.key!==comparisonKey())return;
    const rows=compareReview().rows,i=Number(source.dataset.comparisonTrial);
    if(rows[i]?.report)globalThis.SanguoBattleDetail.show(rows[i].report,false,source,null,0,rows[1-i]?.report);
  }
  function canDeploy() {
    const roster=army();
    if(teamIds().length!==3||b.total(roster)>g.commandLimit(teamIds()))return false;
    if(b.large&&!selectedRoute()&&g.marchFood(b.total(roster),plannedTarget())>state.wallet.food)return false;
    if(plannedTarget()?.road==='relief'&&!teamIds().length)return false;
    if(selectedRoute() && (!g.convoyUnlocked()||state.wallet.food<freight.deposit||b.total(roster)<freight.min||b.total(roster)>freight.max))return false;
    return !field.orderBlock(currentTarget(),teamIds(),roster) && !g.campaignLock(currentTarget(),g.clockNow()) && b.total(roster)>=MIN_TROOPS &&
      unitIds.every(id=>Number.isInteger(roster[id])&&roster[id]>=0&&roster[id]<=stock()[id]);
  }
  function supplies(now) {
    const total = g.controlled();
    const wins = Object.keys(state.campaign).length;
    const haul = lootText(g.supply(now));
    return '<div class="section"><h2 class="section-title">领地军需</h2><p class="hint">占领 '+total+' / '+Object.values(targets).filter(t=>t.yield&&!t.archived).length+' · 战役 '+wins+' / 3'+(wins?' · 全军攻击 +'+wins*5+'%':'')+'</p>'+
      (total?'<p class="hint" id="supply-status">'+(haul||'资源地按等级每 20／30／40 秒产出一批，各存 5 批。')+'</p>'+
        button('领取各地资源','collect',{disabled:!haul}):'<p class="hint">首次击败守军可占领资源地，随后持续产出。</p>')+'</div>';
  }
  function updateSupply(now) {
    const status = document.getElementById('supply-status');
    if (!status) return;
    const haul = lootText(g.supply(now));
    const text = haul || '资源地按等级每 20／30／40 秒产出一批，各存 5 批。';
    if (status.textContent!==text) status.textContent = text;
    document.querySelector('[data-battle=collect]').disabled = !haul;
  }
  function overview(now) {
    return heading('三国舆图','三大战区')+'<p class="desc">选择战区，查看资源地与战役要地。</p><div class="atlas-regions">'+
      '<button class="battle-report" data-wild-open><span><strong>天下讨寇</strong><small>侦察各地营寨，协攻精锐，争夺首领</small></span><span>进入</span></button>'+Object.entries(regions).map(([id,item])=>{
        const pact=g.regionalPact(id);
        const hint=pact?.name||(g.controlled(id)?'有地方事件':item.landmark);
        return '<button class="battle-report" data-region="'+id+'" id="region-'+id+'"><span><strong>'+item.name+'</strong><small>'+hint+'</small></span><span>'+g.controlled(id)+' / '+Object.values(targets).filter(s=>s.region===id&&s.yield).length+'</span></button>';
      }).join('')+'</div>'+expeditionBoard()+supplies(now)+reportList();
  }
  function expeditionBoard() {
    return '<section class="section"><button class="battle-report" data-battle="to-convoy"><span><strong>汉中驿站 · 蜀道运粮</strong><small>'+ (g.convoyUnlocked()?'驿站开放，查看今日可走的路线':'主城 2 级并占领汉中林地后开放')+'</small></span><span>前往</span></button></section><section class="section expedition-board" aria-label="远征目标"><h2 class="section-title">远征目标</h2>'+g.expeditionGoals().map(goal=>
      '<article class="expedition-goal"><strong>'+goal.name+'</strong><p>'+goal.steps.map(([label,value,need])=>label+' '+Math.min(value,need)+'/'+need).join(' · ')+'</p><p>'+lootText(goal.reward)+'</p>'+
      (goal.claimed?'<span class="expedition-done">已领取</span>':'<button class="btn secondary" id="claim-'+goal.id+'" data-battle="expedition" data-choice="'+goal.id+'" '+(goal.ready?'':'disabled')+'>'+(goal.ready?'领取奖励':'目标未完成')+'</button>')+'</article>'
    ).join('')+'</section>';
  }
  function regionEvent(id) {
    const event=g.regionalEvents[id];
    if (!event) return '';
    const select=g.state.regionChoices[id];
    if (select) {
      const choice=event.choices[select];
      return '<section class="section region-event"><h2 class="section-title">'+event.name+' · '+choice.name+'</h2><p class="hint">'+choice.description+'</p></section>';
    }
    if (!g.controlled(id)) return '<section class="section region-event"><h2 class="section-title">'+event.name+'</h2><p class="hint">占领本战区首块资源地后解锁地方事件。</p></section>';
    return '<section class="section region-event"><h2 class="section-title">'+event.name+' · '+event.title+'</h2><p class="hint">'+event.story+'</p><p class="hint">每个战区可选一次，效果持续生效。</p><div class="pact-choices">'+Object.entries(event.choices).map(([key,choice])=>{
      const funded=g.canAfford(choice.cost);
      return '<div class="pact-option"><p>'+choice.description+'</p><small>'+costText(choice.cost)+(funded?'':' · 资源不足')+'</small><button id="pact-'+key+'" class="btn secondary" data-battle="pact" data-choice="'+key+'" '+(funded?'':'disabled')+'>'+choice.name+'</button></div>';
    }).join('')+'</div></section>';
  }
  function rosterText(roster) {
    return unitIds.filter(id=>roster[id]>0).map(id=>unitTypes[id].name+' '+roster[id]).join(' · ') || '全员退场';
  }
  function commanderHint() {
    const team=teamIds().map(g.commandProfile);
    const bond=g.alliance(team);
    return team.map(h=>h.name+' · '+h.skills.map(s=>s.name).join('／')+(g.heroes[h.index]?.role?'（'+(h.level<5?'五级解锁 · ':'')+g.heroes[h.index].roleHint+'）':'')).concat(bond?[bond.faction+' · '+bond.name+'（'+bond.count+'人） '+bond.description]:['未激活阵营加成']).join('；');
  }
  function teamControls(){
    const squads=g.expeditionTeams();
    const picks=squads.map((ids,slot)=>ids?'<button type="button" class="btn secondary expedition-pick" id="expedition-pick-'+slot+'" data-battle="expedition-pick" data-choice="'+slot+'" aria-pressed="'+(slot===currentExpedition())+'"><strong>'+
      expeditionLabel(slot)+(field.busy(ids)?' · 在外':'')+'</strong><small>'+ids.map(id=>g.heroes[id].name).join('、')+' · 可领 '+g.commandLimit(ids)+' 人</small></button>':'').join('');
    return '<div class="expedition-picks" aria-label="选择一支出征队伍">'+(picks||'<p class="hint">请先保存一支由三名武将组成的队伍。</p>')+
      '<button type="button" class="btn secondary" data-expedition="open">出征武将 · 管理队伍</button></div>';
  }
  function risk(target) {
    const roster = army();
    if(b.total(roster)>g.commandLimit(teamIds()))return {level:'high',text:'超过统兵上限，请减兵或增派副将。'+g.commandText(teamIds())};
    if(selectedRoute()&&(b.total(roster)<freight.min||b.total(roster)>freight.max))return {level:'high',text:'护运限带 '+freight.min+' 至 '+freight.max+' 人，请调整编制。'};
    if (b.total(roster)<MIN_TROOPS) return {level:'waiting',text:'至少编入 '+MIN_TROOPS+' 人可评估战况。'};
    if (unitIds.some(id=>!Number.isInteger(roster[id])||roster[id]<0||roster[id]>stock()[id])) {
      return {level:'high',text:'请将各兵种人数调整到可用范围内。'};
    }
    const bonus=campaignBonus()+(g.commandProfile(commanderId())?.attack||0);
    const strength=b.openingStrength(roster,formation,orderedTarget(target,order),bonus,g.regionalPact(target.region),teamIds().map(g.commandProfile));
    if (strength<.65) return {level:'high',text:'高风险 · 兵力或克制差距大，可能全军覆没。'};
    if (strength<1.2) return {level:'even',text:'胜负接近 · 可能有较大伤亡，可加兵或换阵型。'};
    return {level:'low',text:'开局占优 · 仍可能伤亡，技能与回合变化会影响结果。'};
  }
  function scout(target){
    return scoutPanel(g,b,target,army(),formation,teamIds().map(g.commandProfile));
  }
  function dutyPreview(target){
    const pact=g.regionalPact(target.region);
    return roadPreview(target,army(),teamIds(),formation,pact,b.victoryLoot(target,pact));
  }
  function updateRisk() {
    const preview=document.getElementById('road-preview');
    if(preview)preview.textContent=dutyPreview(plannedTarget());
    const intelligence=document.getElementById('guard-scout');
    if(intelligence)intelligence.innerHTML=scout(plannedTarget());
    const element=document.getElementById('march-risk');
    if (!element||siege()) return;
    const estimate=risk(plannedTarget());
    element.dataset.rating=estimate.level;
    element.textContent=estimate.text;
  }
  function formationNumbers(ally,enemy,terrain){
    const side=formations[ally].beats===enemy?'我方':formations[enemy].beats===ally?'敌方':'';
    const edge=side?side+'克阵 · 命中威力 +'+formationEdge.power+'%，基础暴击率 +'+formationEdge.critical+' 个百分点（可被技能抵消）':'双方无克阵加成';
    const a=terrain?.formations[ally]||0,z=terrain?.formations[enemy]||0;
    return edge+(a||z?' · 地形阵型命中威力：我方 '+signed(a)+'，敌方 '+signed(z):'');
  }
  function bondPanel(team,roster){
    const effects=activeEffects(team,roster);
    const bonds=effects.bonds.map(bond=>'<span data-active="'+bond.active+'">'+bond.name+' · '+bond.text+(bond.active?'':'（未配对应兵种）')+'</span>');
    const jobs=effects.specialties.filter(entry=>entry.active).map(entry=>entry.name+' '+entry.text);
    return '<div id="lineup-bonds" class="strategy-bonds" aria-label="历史羁绊与兵种专精">'+
      (bonds.join('')||'<small>历史羁绊待激活 · 主将与至少一名副将同属一个羁绊</small>')+
      (jobs.length?'<small>兵种专精 · '+jobs.join('／')+'</small>':'')+'</div>';
  }
  function formationCard(target,estimate){
    const enemy=b.roundFormation(target,1),terrain=terrainFor(target);
    const rules=terrainRules(terrain,formations);
    return '<section class="muster-card"><h2 class="section-title">阵型 <small>敌阵 · '+formations[enemy].name+'</small></h2>'+
      (terrain?'<div class="strategy-ground"><strong>'+terrain.name+'</strong> · '+(rules.join(' ／ ')||terrain.note)+'<small>地形对双方生效</small></div>':'')+
      '<div class="battle-choices formations">'+Object.entries(formations).map(([id,item])=>{
        const edge=item.beats===enemy?'advantage':formations[enemy].beats===id?'warning':'even';
        const tag={advantage:'克制优势',warning:'被克制警告',even:'阵型相持'}[edge];
        const modifier=terrain?.formations[id];
        return '<button id="formation-'+id+'" class="battle-choice" data-formation="'+id+'" aria-pressed="'+(id===formation)+'">'+
          '<strong>'+item.name+'</strong><small class="strategy-edge" data-edge="'+edge+'">'+tag+'</small>'+
          (modifier?'<small class="terrain-modifier">地形 '+signed(modifier)+'</small>':'')+'</button>';
      }).join('')+'</div><p class="hint formation-numbers">'+formationNumbers(formation,enemy,terrain)+'</p>'+
      '<p class="march-risk" id="march-risk" data-rating="'+estimate.level+'">'+estimate.text+'</p></section>';
  }
  function supplyNote(){
    if(!b.large||selectedRoute())return '';
    const cost=g.marchFood(b.total(army()),plannedTarget());
    return ' · 行粮 '+cost+(cost>state.wallet.food?'（粮草不足，先收割）':'');
  }
  function gridOffer(){
    if(siege())return '';
    const site=plannedTarget();
    if(selectedRoute()||!acceptsGrid(site))return '';
    if(!canDeploy())return '<p class="hint">九宫出征需要一支三人出征队和至少 '+MIN_TROOPS+' 名士兵，须满足目标出征条件。</p>';
    const party=teamIds().map(g.commandProfile);
    const m=campaignGrid(b,currentTarget(),orderedTarget(site,order),formation,army(),party,0,campaignBonus(),g.regionalPact(site.region));
    const initial=m.grid.opening,mod=fieldRound(initial);
    const guards=initial.units.slice(0,3).map(v=>'<span>'+v.name+' Lv.'+v.level+(v.command?' · 领 '+v.command.size+'/'+v.command.cap+'，亲卫':' · ')+unitTypes[v.type].short+v.hp+(v.boost?' · 成长 +'+Math.round(v.boost*100)+'%':'')+'</span>').join('<br>');
    const ground=unitIds.filter(k=>m.army[k]&&mod.multipliers[0][k].tags.length).map(k=>unitTypes[k].name+' '+mod.multipliers[0][k].tags.join('、')).join('；');
    return '<details class="grid-plan"><summary>九宫出征 · 亲自指挥</summary><p><strong>'+site.name+' · '+m.count+' 人</strong><br>'+guards+
      '</p><p class="hint">'+mod.label+(mod.event?' · '+mod.event.crew:'')+(site.scouting?'<br>'+site.scouting:'')+(ground?'<br>'+ground:'')+
      '</p><p class="hint">亲卫从现兵中分出，余兵独立成队。抵达后可换位、逐轮下令或托管，5 分钟后自动打完。实际扣兵，归营结算。上方风险与同敌推演按原自动战斗估算。</p>'+
      button('确认九宫出征','grid-march',{main:true})+'</details>';
  }
  function muster() {
    const roster = army();
    if(selectedRoute()&&state.wallet.troops<freight.min)return '<p class="hint">至少要有 '+freight.min+' 名护卫。</p>'+button('前往军营','camp');
    if (b.total(stock())<MIN_TROOPS) return '<div class="section"><p class="hint">城内至少需要 '+MIN_TROOPS+' 名可调动士兵，可等待归营或前往军营。</p>'+button('前往军营','camp')+'</div>';
    return '<section class="muster-card"><h2 class="section-title">兵种 <small id="muster-count">'+b.total(roster)+' 人'+supplyNote()+'</small></h2><div class="muster-grid">'+unitIds.map(id=>
      '<label class="muster-unit" for="muster-'+id+'">'+media.image(media.units[id],unitTypes[id].short,'unit-art')+'<span>'+unitTypes[id].name+'<small>可用 '+stock()[id]+'</small></span>'+
      '<input id="muster-'+id+'" type="number" inputmode="numeric" step="1" min="0" max="'+stock()[id]+'" value="'+(Number.isFinite(roster[id])?roster[id]:'')+'" data-army-unit="'+id+'" '+(stock()[id]?'':'disabled')+'></label>'
    ).join('')+'</div><div class="muster-shortcuts">'+button('一键最优配兵','suggest')+button('一键补满兵力','fill')+
    '</div><p class="hint">最优配兵按当前阵型和武将试算开局，补满则优先沿用现有配兵。</p></section>'+
    '<section class="muster-card"><h2 class="section-title">出征队伍 <small>可领 '+g.commandLimit(teamIds())+' 人</small></h2>'+teamControls()+bondPanel(teamIds().map(g.commandProfile),roster)+
      '<details class="commander-details"><summary>查看武将技能与阵营</summary><p class="hint" id="commander-hint">'+commanderHint()+'</p></details><div id="field-actions">'+fieldControls()+'</div><button id="deploy-army" '+(siege()?'hidden ':'')+'class="btn" data-battle="deploy" '+(canDeploy()?'':'disabled')+'>'+(selectedRoute()?'押粮 40 · 确认发车':comparison.key===comparisonKey()?'以方案 '+(comparison.slot?'B':'A')+' 出征':'派队出征')+'</button><div id="grid-offer">'+gridOffer()+'</div></section>';
  }
  function setup(now) {
    if (mapMode==='world' && !region) return overview(now);
    const chosen = currentTarget();
    const route=selectedRoute();
    const target = plannedTarget();
    const locked = g.campaignLock(chosen,g.clockNow());
    const occupied = !route && Object.hasOwn(state.territory,chosen);
    if(siege()){
      const m=siege();
      return heading('调兵驰援',target.name+'守城战')+fieldNote(m)+
        '<p class="hint">来敌余 '+m.enemy+' 人 · '+rosterText(m.rounds.at(-1)?.enemyUnits||m.enemyArmy)+'。击溃敌方工兵队，下轮恢复城墙减伤。</p>'+
        '<div class="muster-board">'+formationCard(target,{level:'even',text:'入场后独立布阵并下令，援军随战局结束归营。'})+muster()+'</div>'+reportList();
    }
    const estimate = risk(target);
    const destination = target.region
      ? '<div class="land-detail"><span class="land-emblem '+(target.land||'campaign')+'" aria-hidden="true">'+(target.land?landTypes[target.land].sign:target.road?'令':route?'粮':'关')+'</span><div><small>'+label(target)+(occupied?' · 已占领':'')+'</small><strong>'+target.name+'</strong></div></div>'+
        '<p class="land-guard">守军 <strong>'+target.enemy+'</strong> · '+target.troops+' 人</p>'
      : '<div class="battle-choices targets">'+Object.entries(targets).filter(([,item])=>!inWorld(item)).map(([id,item])=>
        '<button id="target-'+id+'" class="battle-choice" data-target="'+id+'" aria-pressed="'+(id===chosen)+'"><strong>'+item.name+'</strong><small>'+item.kind+' · '+item.troops+' 人</small></button>'
      ).join('')+'</div>';
    if(!b.large&&state.hunt?.active)return heading('部队正在讨寇','共享战区')+'<button class="btn" data-wild-open>查看行军与战果</button>'+reportList();
    return heading(route?'为粮队布阵':'布阵出征',regions[target.region]?.name||'青川城 · 单队出征')+
      (field.coverage(chosen).percent?'<p class="field-note">驻军策应 · 本次出征攻击 +'+field.coverage(chosen).percent+'%</p>':'')+
      (target.crossingRoute?'<p class="hint">江东争渡 · '+crossingRoutes[target.crossingRoute].effect+'</p>':'')+
      (target.road?'<p class="hint">'+target.tip+' 基础去程 '+target.march/1000+' 秒。</p><p id="road-preview">'+dutyPreview(target)+'</p>'+(waterSites[chosen]?button('按战法配兵','water-lineup'):''):'')+
      (chosen===convoySite?convoyStation(g,b,media,routeId):'')+
      (route&&state.wallet.food<freight.deposit?'<p class="hint">粮草不足，尚缺 '+(freight.deposit-state.wallet.food)+' 粮。</p><button class="btn secondary" data-route="farm">前往农田</button>':'')+
      '<p class="desc">'+(route?'护卫在途中遇敌，归营后交割粮草。':target.campaign?'首次告捷获战利品及永久全军攻击 +5%。':target.land?'首次取胜即可占领，后续仍可出征获取战利品。':'选择目标、阵型和参战兵力，队伍抵达后自动交战。')+'</p>'+
      '<div class="section"><h2 class="section-title">出征目标</h2>'+destination+(target.suggested?'<p class="hint">建议带兵 '+target.suggested+' 人'+(target.elite?' · 精锐守军，优先针对其战法':'')+'</p>':'')+'<p class="hint">敌军 '+rosterText(b.defendingArmy(target))+' · '+formations[target.formation].name+'</p>'+(target.road?'':'<p class="hint">胜利掉落 '+lootText(b.victoryLoot(target,g.regionalPact(target.region)))+'</p>')+'</div>'+
      (target.terrain||target.scouting?'<section id="guard-scout" class="scout-panel" aria-label="守军情报">'+scout(target)+'</section>':'')+
      (target.yield?'<p class="hint">占领后每 '+g.supplyPeriod(target.level)/1000+' 秒产出 '+g.resources[target.land][0]+' +'+g.supplyYield(target)+'</p>':'')+
      (locked?'<p class="hint campaign-lock">'+locked+'</p>':'')+
      (!route&&target.region&&g.controlled(target.region)?regionEvent(target.region):'')+
      (region&&mapMode==='world'?'<details class="section"><summary>本区高阶守军 · 4～10 级</summary>'+Object.entries(targets).filter(([,s])=>s.region===region&&s.veteran).map(([id,s])=>'<button class="btn secondary" data-target="'+id+'">'+s.level+' 级 · '+(s.elite?'精英 · ':'')+s.name+'</button>').join('')+'</details>':'')+
      (target.firstTickets?'<p class="hint">'+(state.eliteVictories?.[chosen]?'精英首胜已领取':'首胜精英券 ×'+target.firstTickets)+(chosen==='sanying'?' · 称号「濡须破阵」':'')+'</p>':'')+
      (target.veteran==='sanying'?'<div class="section"><h2 class="section-title">截令 · 三选一</h2><p>分别需骑兵、弓兵、工兵占全队至少四分之一。</p>'+Object.entries(interceptOrders).map(([k,v])=>'<button class="btn secondary" aria-pressed="'+(order===k)+'" data-battle="intercept-order" data-choice="'+k+'">'+(order===k?'已选 · ':'')+v+'</button>').join('')+'</div>':'')+
      '<div class="muster-board">'+formationCard(target,estimate)+muster()+'</div>'+
      '<section id="lineup-compare" aria-label="配队对比">'+comparisonPanel()+'</section>'+
      (target.region?(!g.controlled(target.region)?regionEvent(target.region):'')+supplies(now):'')+reportList();
  }

  function reportList() {
    return '<div class="section"><h2 class="section-title">战报回放</h2>'+
      (state.reports.length?'<div class="battle-reports">'+state.reports.map((report,index)=>
        '<button class="battle-report" data-report="'+index+'" id="report-'+index+'"><span><strong>'+(report.slot>=0?'队伍 '+(report.slot+1)+' · ':'')+(report.defense?'守城 · ':report.grid?'九宫 · ':'')+(report.joint?'双军合报 · ':'')+b.reportTarget(report).name+' · '+outcomes[report.outcome]+'</strong><small>'+
        formations[report.formation].name+' · '+report.rounds.length+' 回合 · '+(report.defense?[report,report.aid,report.flank].filter(r=>r===report||r?.joinedRound).map(r=>(r.slot+1)+'队损 '+(r.count-r.player)).join(' · '):report.aid?.joinedRound?'主力损 '+(report.count-report.player)+' · 援军损 '+(report.aid.count-report.aid.player):'归营 '+report.player+' 人')+'</small></span><span>回放</span></button>'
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
    const target = b.reportTarget(report);
    const frame = report.rounds[round-1] || {player:report.count,enemy:target.troops,playerUnits:report.army,enemyUnits:report.enemyArmy};
    const phase = round ? '第 '+round+' 回合' : '双方列阵';
    const detail = frame.playerUnits ? '<div class="battle-rosters"><span>'+rosterText(frame.playerUnits)+'</span><span>'+rosterText(frame.enemyUnits)+'</span></div>' : '';
    const fx=media.skillFx[report.commander?.asset]||media.effects.skill;
    const skill = frame.effects ? frame.effects.map(e=>'<span class="battle-skill">'+media.image(media.portraits[castIdentity(battleParties(report),{...e,kind:'skill'}).asset],e.caster,'duel-cast-face')+e.caster+' · '+e.name+' · '+e.detail+'</span>').join('')+(frame.caps||[]).map(s=>'<small>'+s+'</small>').join('') : frame.skill ? '<span class="battle-skill" data-skill="'+(frame.skillKind||'attack')+'">'+(fx?'<img class="skill-effect" src="'+fx+'" alt="">':'')+(report.commander?.name||'青川军')+' · '+frame.skill+'</span>' : '';
    return '<div class="battle-scene" role="group" aria-label="'+phase+'">'+
      '<div class="battle-lineup"><div><span>青川军</span><strong>'+frame.player+' 人</strong><small>'+formations[report.formation].name+'</small></div>'+
      '<b aria-hidden="true">对阵</b><div><span>'+(target.enemy||target.name)+'</span><strong>'+frame.enemy+' 人</strong><small>'+formations[target.formation].name+'</small></div></div>'+
      '<div class="battle-field'+(round?' clash':'')+'">'+units('ally',report.formation,frame.player,report.count)+
      '<span class="battle-cross" aria-hidden="true">×</span>'+units('foe',target.formation,frame.enemy,target.troops)+'</div>'+
      detail+'<p class="round-note"><strong>'+phase+'</strong> · '+(round?'我方损失 '+frame.playersLost+' 人 · 敌方损失 '+frame.enemiesLost+' 人':'交战前兵力')+'</p>'+(!round?openingHighlights(report.strategy).map(label=>'<div class="strategy-opening">'+label+'</div>').join(''):'')+skill+(frame.passives||[]).map(effect=>'<p class="hint">'+(effect.side==='enemy'?'敌军':'我军')+'羁绊 · '+effect.name+' · '+effect.detail+'</p>').join('')+(frame.tactic?'<p class="hint">'+tacticText(frame.tactic,unitTypes)+'</p>':'')+'</div>';
  }
  function factors(report) {
    if (!report.army) return '';
    const target = b.reportTarget(report);
    const edge = formations[report.formation].beats===target.formation ? '我方阵型克制，命中威力 +35%' :
      formations[target.formation].beats===report.formation ? '敌方阵型克制，守军命中威力 +35%' : '双方阵型无克制';
    const counters = (a,z) => unitIds.filter(id=>a[id]&&z[unitTypes[id].beats]).map(id=>unitTypes[id].name+'克'+unitTypes[unitTypes[id].beats].name);
    const strategy=report.strategy;
    const strings=strategy?[formationNumbers(strategy.formation.ally,strategy.formation.enemy,strategy.terrain),...terrainRules(strategy.terrain,formations),...openingHighlights(strategy),...strategy.ally.specialties.filter(x=>x.active).map(x=>x.name+'专精 · '+x.text)]:[edge];
    const own = counters(report.army,report.enemyArmy);
    const enemy = counters(report.enemyArmy,report.army);
    if (own.length) strings.push('我方 '+own.join('、'));
    if (enemy.length) strings.push('敌方 '+enemy.join('、'));
    if (target.campaign && report.army.engineer) strings.push('工兵攻城攻击 +55%');
    if (report.commander?.attack) strings.push('统军攻击 +'+Math.round(report.commander.attack*100)+'%');
    if(report.team?.length)strings.push(report.team.map(h=>h.name).join('、'));
    if(report.alliance)strings.push(report.alliance.name+' · '+report.alliance.description);
    if (report.pact) strings.push('地方协助 · '+report.pact.name);
    return '<p class="hint battle-factors">'+strings.join(' · ')+'</p>';
  }
  function veteranReview(report,battle){
    return veteranReviewLines(report,battle).map(s=>'<p class="hint">'+s+'</p>').join('');
  }
  function result(report) {
    const loot = report.convoy?'':lootText(report.loot);
    const joint=report.joint?'<section aria-label="双军合报"><h2 class="section-title">双军合报</h2>'+jointLines(report.joint).map(line=>'<p>'+line+'</p>').join('')+'</section>':'';
    return joint+fieldNote(report)+lossNote(report)+'<p class="battle-result"><strong>'+outcomes[report.outcome]+'</strong> · 损失 '+(report.count-report.player)+' 人'+(loot?' · '+loot:'')+(report.conquest?' · '+report.conquest:'')+(report.awards?' · '+report.awards.map(h=>h.name+' 战功 +'+h.xp).join('／'):report.xp?' · 战功 +'+report.xp:'')+'</p>'+(report.crossing?'<p class="hint">江东争渡 · '+crossingReport(report)+'</p>':'')+veteranReview(report,b)+scoutingReport(report,unitTypes)+convoyLedger(report)+(report.road?'<p class="hint">'+districts[targets[report.targetId].region].name+' · '+roadResult(report)+'</p>':'');
  }
  function missionPane(now,report) {
    const p = b.progress(report,report.grid?g.clockNow():now);
    if(report.aid&&p.phase==='march'&&report.frontArrival<=now)return heading('等待援军会师',targets[report.targetId].name)+'<p>主力已到达，援军预计 '+p.seconds+' 秒后赶到。</p>';
    if(report.grid){
      if(report.defense){
        const due=[report.aid,report.flank].find(r=>r&&r.arrive>g.clockNow());
        return heading(targets[report.targetId].name+' · 守城战',report.outcome?outcomes[report.outcome]:'第 '+(report.rounds.length+1)+' 回合')+
          '<p class="mission-time">驻军 '+report.player+' · 来敌 '+report.enemy+' 人 · '+(report.outcome?'整军结算中':p.seconds+' 秒后托管')+'</p>'+
          '<p class="hint">首轮城墙减伤 20%，其后每轮开始时，敌工兵队存活会破墙。守胜且剩余至少 '+MIN_TROOPS+' 人的驻军留守，援军回城。失守保留领地。</p>'+
          button(report.outcome?'守城战报':'进入守城战','grid-open',{main:true})+
          (report.outcome?'':button(due?'立即托管（不等援军）':'托管剩余回合','grid-finish'));
      }
      const gridTitle=p.phase==='march'?'九宫行军中':report.outcome?'九宫战斗 · '+outcomes[report.outcome]:'等待军令 · 第 '+(report.rounds.length+1)+' 回合';
      const info=p.phase==='march'?p.seconds+' 秒后抵达，届时可指挥作战':report.outcome?'我军余 '+(report.player+(report.aid?.player||0))+' 人 · 归营后结算':
        '主力 '+report.player+(report.aid?.joinedRound?' · 援军 '+report.aid.player:'')+' 人 · 敌军 '+report.enemy+' 人 · 余 '+p.seconds+' 秒后托管';
      return heading(gridTitle,targets[report.targetId].name+' · '+formations[report.formation].name)+
        '<p>'+report.team.map(v=>v.name+' Lv.'+v.level).join('　')+'</p><p class="mission-time">'+info+'</p>'+
        (p.phase==='march'?'<progress class="grid-route" max="1" value="'+p.fraction+'"></progress>':
        button(report.outcome?'九宫战报':report.rounds.length?'继续指挥':'进入九宫战场','grid-open',{main:true})+
        (report.outcome?'':button(report.grid.relief&&now<report.aid.arrive?'立即托管（不等援军）':'托管剩余回合','grid-finish')));
    }
    const title = {march:'行军中',fight:'自动交战',return:'正在归营',done:'出征结束'}[p.phase];
    const target = b.reportTarget(report);
    const timing = p.phase==='march'?'预计 '+p.seconds+' 秒后抵达。':
      p.phase==='return'?'预计 '+p.seconds+' 秒后归营，归营后结算。':'';
    return heading(title, label(target)+' · '+target.name)+
      '<div class="mission-travel"><span>青川城</span><progress max="100" value="'+Math.round(p.fraction*100)+'" aria-label="行军路线进度"></progress><span>'+target.name+'</span></div>'+
      (timing?'<p class="hint mission-time">'+timing+'</p>':'')+
      (p.phase==='march'?'<p class="desc">'+report.count+' 人 · '+formations[report.formation].name+(report.commander?' · '+report.commander.name:'')+'</p>':scene(report,p.round))+
      button('详细战斗','detail',{main:true})+
      (p.phase==='return'||p.phase==='done'?result(report):'');
  }
  function redActions(report){
    const scenario=encounterFor(report);if(!scenario)return '';
    const hasCharge=specialRound(report);
    return (hasCharge?button('回看'+scenario.skill,'red-watch'):'')+button('换兵换阵再战','red-lab')+(scenario.id==='huochuan'&&report.army?prepareButton(report.formation,report.army,report.team):'');
  }
  function roundPills(report,active) {
    return '<nav class="round-pills" aria-label="战报回合">'+[null,...report.rounds].map((frame,index)=>{
      const tactic=frame?.tactic?.name;
      const label=index?'第 '+index+' 回合'+(tactic?' · '+tactic:''):'交战前';
      return '<button type="button" id="replay-round-'+index+'" data-battle="round-jump" data-choice="'+index+'"'+
        (active===index?' aria-current="step"':'')+'>'+label+'</button>';
    }).join('')+'</nav>';
  }
  function replayPane() {
    const {report,round,playAt} = replay;
    const last = round===report.rounds.length;
    return heading('战报回放',b.reportTarget(report).name+' · '+outcomes[report.outcome])+
      redActions(report)+roundPills(report,round)+scene(report,round)+button('详细战斗','detail',{main:true})+factors(report)+
      '<div class="replay-control">'+button('上一回合','previous',{disabled:round===0})+
      button(playAt!==null?'暂停':last?'重播':'播放','play',{main:true})+
      button('下一回合','next',{disabled:last})+'</div>'+
      result(report)+officerAwards(report).filter(row=>state.owned.includes(row.index)).map(row=>{
        const growth=g.officerGrowth(row.index),name=g.heroes[row.index].name;
        return '<button class="btn secondary" data-inspect-hero="'+row.index+'">'+name+' · '+(growth.ready?'可晋级':'查看成长')+'</button>';
      }).join('')+(report===state.reports[0]&&report.outcome==='loss'&&!state.mission?'<button class="btn secondary" data-route="recover">查看重整办法</button>':'')+
      button(state.mission?'返回当前出征':'返回布阵','back');
  }
  function focusBattle(){
    if(!b.large||watching===undefined)return state.mission;
    return field.attacks().find(m=>m.start===watching)||null;
  }
  function locate(id){
    const site=targets[id];
    if(site.region)selectRegion(site.region);else selectMap('town');
    pickTarget(id);
  }
  function watch(start){
    const m=field.attacks().find(x=>x.start===start);
    if(!m)return;
    locate(m.targetId);watching=m.start;
  }
  function another(id){
    if(id)locate(id);
    watching=null;replay=null;selectedArmy=null;comparison.clear();
    const slot=field.freeSlot();
    if(slot>=0)pickExpedition(slot);
    else expeditionSlot=null;
  }
  function fieldControls(){
    if(!b.large||selectedRoute())return '';
    const id=currentTarget(),m=field.attacks().find(r=>r.targetId===id);
    const now=g.clockNow(),canAid=field.canAid(m,now);
    const roster=army(),count=b.total(roster),cost=g.marchFood(count,plannedTarget());
    const reason=field.check(teamIds(),roster,formation);
    const locked=reason||state.wallet.food<cost;
    const post=field.ground(id)&&!m?.defense,existing=field.stationed(id).length;
    return (reason?'<p class="hint">'+reason+'</p>':'')+
      button('保存本队阵型与配兵','save-loadout',{disabled:!!reason})+
      (post?'<p class="field-note">已驻防 '+existing+'/2 队。首次驻防抵达 60 秒后来敌，可提前迎敌，守城有实际兵损。同战区新出征获攻击加成，每队 4%～10%，合计至多 20%。撤防后归还兵力。</p>'+
        button((existing?'增驻':'驻防')+targets[id].name+' · 行粮 '+cost,'post',{disabled:!!locked||existing>=2}):'')+
      (canAid?'<p class="field-note">'+(m.grid?'':'本场将转为九宫指挥。')+'援军约 '+Math.ceil(targets[id].march*.65/1000)+' 秒抵达。两队各自布阵下令，分计战功和伤亡。会师首轮敌军先攻援军，之后轮换。提前结束则援军不参战。</p>'+
        '<button class="btn" data-battle="aid" data-choice="'+m.start+'" '+(locked?'disabled':'')+'>确认增援队伍 '+(m.slot+1)+' · 行粮 '+cost+'</button>':
        m?.defense?'<p class="hint">已有援军在途或战场已满，请查看守城战况。</p>':m?'<p class="hint">此处已派兵，请改选目标或查看正在进行的战斗。</p>':'');
  }
  function render(now) {
    if(replay)return replayPane();
    const m=focusBattle();
    if(m)return fieldNote(m)+missionPane(b.large?g.clockNow():now,m)+(b.large?reportList():'');
    return setup(now);
  }
  function pickTarget(id) {
    if(b.large){
      watching=null;
      if(field.busy(teamIds())&&field.freeSlot()>=0)pickExpedition(field.freeSlot());
    }
    if (currentTarget()!==id||routeId){selectedArmy=null;comparison.clear();}
    routeId=null;
    selections[mapMode==='town'?'town':region]=id;
    replay=null;
  }
  function pickFormation(id) { formation=id; }
  function updateCount(input) {
    const unit=input.dataset.armyUnit;
    const raw=input.valueAsNumber;
    const amount=Number.isFinite(raw)?Math.max(0,Math.min(stock()[unit],Math.floor(raw))):0;
    if(Number.isFinite(raw)&&raw!==amount)input.value=String(amount);
    selectedArmy={...army(),[unit]:amount};
    document.getElementById('muster-count').textContent=b.total(selectedArmy)+' 人'+supplyNote();
    document.getElementById('deploy-army').disabled = !canDeploy();
    const ops=document.getElementById('field-actions');
    if(ops)ops.innerHTML=fieldControls();
    const offer=document.getElementById('grid-offer');
    if(offer)offer.innerHTML=gridOffer();
    updateRisk();
    const bonds=document.getElementById('lineup-bonds');
    if(bonds)bonds.outerHTML=bondPanel(teamIds().map(g.commandProfile),selectedArmy);
    const host=document.getElementById('lineup-compare');
    if(host&&comparison.key===comparisonKey())host.innerHTML=comparisonPanel();
  }
  function startReplay(index,now) {
    const report=state.reports[index];
    if (report) replay={report,round:0,playAt:now+ROUND_MS};
  }
  function openDetail(source) {
    const opened=replay;
    if (opened) opened.playAt=null;
    if(source.dataset.battle==='red-lab'&&opened){globalThis.SanguoBattleDetail.openRedLab(opened.report,source);return;}
    const active=opened?.report||focusBattle();
    globalThis.SanguoBattleDetail.show(active,!opened,source,(round,finished)=>{
      if (opened&&replay===opened) {
        opened.round=round;
        globalThis.SanguoAudio.simpleRound(opened,true);
      }else if(finished&&active){
        const recorded=state.reports.find(r=>r.start===active.start&&r.targetId===active.targetId);
        if(recorded){replay={report:recorded,round:recorded.rounds.length,playAt:null};document.getElementById('tab-battle').click();}
      }
    },0,null,false,source.dataset.battle==='red-watch');
  }
  function audioState(now) {
    if (replay) return replay;
    const report=focusBattle();
    if(report?.grid)return null;
    const progress=b.progress(report,b.large?g.clockNow():now);
    return progress&&progress.phase!=='march'?{report,round:progress.round}:null;
  }
  async function control(action,now,choice) {
    if(action==='save-loadout')return g.saveLoadout(currentExpedition(),formation,army());
    if(action==='post'||action==='aid'){
      const result=await g.issueField(action,currentTarget(),currentExpedition(),formation,army(),Number(choice||0));
      if(action==='aid'&&field.attacks().some(m=>m.start===Number(choice)&&m.aid))watch(Number(choice));
      if(action==='post'&&field.busy(teamIds()))another();
      return result||'请重新核对编队';
    }
    if(action==='intercept-order'&&Object.hasOwn(interceptOrders,choice)){order=choice;return '';}
    if(action==='expedition-pick'){pickExpedition(Number(choice));return '';}
    if(action==='compare-open'){comparison.begin(comparisonKey(),draft());return '';}
    if(action==='compare-close'){comparison.fold();return '';}
    if(action==='compare-slot'&&comparison.key===comparisonKey()){
      const next=comparison.choose(Number(choice),draft());
      selectedArmy=next.army;formation=next.formation;expeditionSlot=next.expeditionSlot;order=next.order||'volley';return '';
    }
    if(action==='water-lineup'&&waterSites[currentTarget()]){
      const next=waterLineup(plannedTarget(),stock(),formation,g.commandLimit(teamIds()));
      selectedArmy=next.army;formation=next.formation;
      return '已按现有兵力编队，可继续调整。';
    }
    if(action==='to-convoy'){selectRegion('west');pickTarget(convoySite);return '';}
    if(action==='convoy-route'&&currentTarget()===convoySite&&g.convoyUnlocked()&&g.scoutRoute(choice)){comparison.clear();routeId=choice;selectedArmy=null;return '';}
    if(action==='convoy-leave'){comparison.clear();routeId=null;selectedArmy=null;return '';}
    if(action==='bridge')return g.chooseBridge(choice);
    if (action==='pact') return g.chooseRegionPact(region,choice);
    if (action==='expedition') return g.claimExpedition(choice);
    if(action==='grid-march'){
      if(!canDeploy()||selectedRoute()||!acceptsGrid(plannedTarget()))return '请核对出征条件';
      const msg=await g.marchGrid(currentTarget(),formation,army(),teamIds(),plannedTarget().veteran==='sanying'?order:null);
      if(state.mission?.targetId===currentTarget()){watching=state.mission.start;selectedArmy=null;comparison.clear();}
      return msg||'出征条件已变化，请重新配队';
    }
    if (action==='deploy') {
      if(!canDeploy())return '请核对出征队伍、兵量和敌情';
      const roster=army();
      const args=[formation,b.total(roster),b.large?g.clockNow():now,Math.random,roster,teamIds()];
      const message=selectedRoute()?await g.startConvoy(routeId,...args):await g.deploy(currentTarget(),...args,...(plannedTarget().veteran==='sanying'?[order]:[]));
      if(state.mission?.targetId===currentTarget()){watching=state.mission.start;selectedArmy=null;comparison.clear();}
      return message;
    }
    if(action==='suggest'){selectedArmy=optimizeArmy();return '已按当前敌情优化配兵';}
    if(action==='fill'){selectedArmy=fillRoster(b,stock(),army(),armyLimit());return '已按可用兵力和统兵上限补满';}
    if (action==='collect') return g.collectSupply(now);
    if (action==='back') replay=null;
    if (!replay) return '';
    if(action==='round-jump'){
      const index=Number(choice);
      if(Number.isInteger(index)&&index>=0&&index<=replay.report.rounds.length){replay.round=index;replay.playAt=null;}
      return '';
    }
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
    const m=focusBattle(),p=b.progress(m,b.large||m?.grid?g.clockNow():now);
    return p ? m.start+':'+p.phase+':'+(p.seconds??p.round) : (b.large?'setup'+desk.stamp(g.clockNow()):'setup');
  }
  if(b.large&&state.loadouts[currentExpedition()])formation=state.loadouts[currentExpedition()].formation;
  globalThis.SanguoBattleView = {desk:desk.desk,fieldStamp:desk.stamp,watch,focusBattle,another,mapRegion:()=>mapMode==='world'?region:null,buildMarkers,selectMap,selectRegion,updateMap,updateSupply,render,pickTarget,pickFormation,pickExpedition,expeditionSlot:currentExpedition,updateCount,startReplay,openDetail,openComparisonTrial,audioState,control,tick};
}
