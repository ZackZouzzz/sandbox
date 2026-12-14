import {weeklyTactic} from './systems/east-weekly';
import {veteranSites,veteranMove,roundFormation} from './systems/veterans';
import {waterPlan} from './systems/waterfront';
import {roadSites} from './systems/grain-road';
import {resolveRound,alliance} from './systems/formation';
import {tacticAt,tacticFor} from './systems/garrison';
import {shudaoSites} from './systems/shudao';
import {terrainFor,siteBattlefield,formationEdge,activeEffects} from './systems/battle-strategy';
import {militaryTargets} from './systems/military-news';
import {musterTargets} from './systems/mobilization';
export function initBattle(large=false) {
  const ROUND_MS = 1150;
  const RETURN_MS = 3500;
  const MIN_TROOPS = large?300:6;
  const CRIT_MULTIPLIER = 1.55;
  const formations = {
    wedge: {name:'锋矢阵', sign:'▲', beats:'crane', desc:'集中冲锋，克雁行'},
    square: {name:'方圆阵', sign:'◆', beats:'wedge', desc:'列阵固守，克锋矢'},
    crane: {name:'雁行阵', sign:'◈', beats:'square', desc:'两翼展开，克方圆'}
  };
  const targets = {
    bandits: {name:'流寇营地', kind:'打野', troops:6, formation:'crane', march:5000, pos:[50,82], loot:{food:45,wood:30}},
    rival: {name:'白石城', kind:'模拟 PK', troops:12, formation:'square', march:7500, pos:[61,19], loot:{wood:50,stone:45}}
  };
  const worldSites = [
    ['ford-farm','河湾粮田','food',1,'流寇斥候',6,'crane',[31,66]],
    ['terrace-farm','南坡梯田','food',2,'黄巾掠粮队',11,'square',[31,82]],
    ['reed-farm','金穗长畦','food',3,'黄巾屯卫',18,'wedge',[57,78]],
    ['pine-woods','松风林地','wood',1,'盗木山贼',6,'wedge',[20,44]],
    ['cedar-woods','青杉古林','wood',2,'山贼弓队',12,'crane',[31,28]],
    ['cloud-woods','云岭密林','wood',3,'黑山重卫',19,'square',[50,19]],
    ['gravel-mine','白砂矿场','stone',1,'占矿游匪',7,'square',[69,57]],
    ['slate-mine','青岩石矿','stone',2,'矿道伏兵',13,'wedge',[76,36]],
    ['ridge-mine','铁脊石岭','stone',3,'铁岭匪首',20,'crane',[83,20]]
  ];
  const landTypes = {
    food:{name:'粮田',sign:'禾',loot:[55,110,190]},
    wood:{name:'林地',sign:'木',loot:[45,95,165]},
    stone:{name:'矿场',sign:'石',loot:[35,75,135]}
  };
  for (const [id,name,land,level,enemy,troops,formation,pos] of worldSites) {
    const type = landTypes[land];
    targets[id] = {name,kind:type.name,land,level,enemy,troops,formation,pos,archived:true,
      march:4000+level*1300,loot:{[land]:type.loot[level-1]}};
  }

  // Bounds are ordered west, south, east, north and match the relief image crop.
  const mapBounds = [72,17,138,54];
  const regions = {
    west:{name:'益州 · 雍凉', bounds:[101.4,27.8,111.1,37.8], pin:[103.8,32.5], origin:[103.45,32.65], originName:'青川城', landmark:'蜀道与秦岭', labels:[['秦岭',108.8,34.1],['岷山',102.5,33.7],['沔水',108.7,32.1],['江水',107.7,29.2]]},
    central:{name:'中原 · 荆州', bounds:[108.65,27.7,117.5,37.5], pin:[112.4,34], origin:[110.55,30.9], originName:'荆州前营', landmark:'河水与沔水', labels:[['河水',112.2,35.7],['沔水',110.5,32.9],['江水',114.85,29.15],['洛阳',112.45,34.75]]},
    east:{name:'淮南 · 江东', bounds:[114.1,27.1,123.1,36.9], pin:[120.6,31.15], origin:[117.4,29.15], originName:'江东前营', landmark:'淮水与江水', labels:[['淮水',117,33.25],['江水',120.4,32.6],['东海',122.1,29.3]]}
  };
  const overviewLabels = [['河西',99.3,39.6],['关中',108.8,39.4],['幽州',117.1,42.2],['辽东',126,42.8],['交州',107.7,22.5],['东海',128,27.5]];
  const historicalSites = [
    ['chengdu-fields','west','成都粮田','food',1,'蜀郡流寇',6,'crane',[104.07,30.67]],
    ['hanzhong-woods','west','汉中林地','wood',2,'沔北伏兵',11,'wedge',[107.03,33.07]],
    ['qishan-quarry','west','祁山矿道','stone',3,'陇右重卫',18,'square',[105.22,34.2]],
    ['jiangling-fields','central','江陵屯田','food',1,'江陵游寇',7,'square',[112.25,30.33]],
    ['wan-quarry','central','宛城石场','stone',2,'南阳山匪',12,'crane',[112.53,33]],
    ['xu-woods','central','许都林地','wood',3,'颍川弓队',19,'wedge',[113.82,34.05]],
    ['chaisang-woods','east','柴桑林地','wood',1,'柴桑水寇',7,'wedge',[115.86,29.68]],
    ['wujun-fields','east','吴郡粮田','food',2,'吴郡劫粮队',13,'square',[120.62,31.31]],
    ['jianye-quarry','east','建业石场','stone',3,'石头城重卫',20,'crane',[118.76,32.17]]
  ];
  for (const [id,region,name,land,level,enemy,troops,formation,geo] of historicalSites) {
    const type=landTypes[land];
    targets[id] = {name,kind:type.name,region,geo,land,terrain:land,level,enemy,troops,formation,march:4000+level*1300,
      loot:{[land]:type.loot[level-1]}, yield:[6,11,18][level-1]};
  }
  Object.assign(targets,{
    jiange:{name:'剑阁',kind:'战役要地',region:'west',geo:[105.49,32.28],enemy:'剑阁守军',troops:22,formation:'square',march:8500,loot:{elite:2,stone:75},campaign:true},
    xiangyang:{name:'襄阳',kind:'战役要地',region:'central',geo:[112.15,32],enemy:'襄阳守军',troops:26,formation:'wedge',march:8500,loot:{elite:2,food:100},campaign:true},
    hefei:{name:'合肥',kind:'战役要地',region:'east',geo:[117.23,31.9],enemy:'合肥守军',troops:30,formation:'crane',march:8500,loot:{elite:2,wood:90},campaign:true}
  });

  Object.assign(targets,shudaoSites,roadSites,veteranSites,militaryTargets);
  for(const [id,target] of Object.entries(targets)){
    const battlefield=siteBattlefield(id,target.battlefield,Boolean(target.region&&!target.land));
    if(battlefield)targets[id]={...target,battlefield};
  }
  const unitTypes = {
    spear:{name:'长矛兵', short:'矛', beats:'horse', attack:1, batch:8, seconds:8, cost:{food:35,wood:15}, desc:'克制骑兵'},
    horse:{name:'骑兵', short:'骑', beats:'bow', attack:1.14, batch:5, seconds:9, cost:{food:50,wood:10}, desc:'克制弓兵'},
    engineer:{name:'工兵', short:'工', beats:'spear', attack:.88, batch:4, seconds:9, cost:{food:30,wood:25,stone:10}, desc:'克制长矛兵，攻城攻击 +55%'},
    bow:{name:'弓兵', short:'弓', beats:'engineer', attack:1.06, batch:6, seconds:8, cost:{food:30,wood:25}, desc:'克制工兵'}
  };
  const unitIds = Object.keys(unitTypes);
  const total = roster => unitIds.reduce((sum,id)=>sum+(roster[id]||0),0);
  const spearRoster = count => ({spear:count,horse:0,engineer:0,bow:0});

  function apportion(weights, count) {
    const size = total(weights);
    if (!size) return spearRoster(0);
    const raw = unitIds.map(id=>({id,share:count*(weights[id]||0)/size}));
    const roster = Object.fromEntries(raw.map(({id,share})=>[id,Math.floor(share)]));
    raw.sort((a,b)=>(b.share%1)-(a.share%1));
    const unused = count-total(roster);
    for (const {id} of raw.slice(0,unused)) roster[id]++;
    return roster;
  }

  function defendingArmy(target) {
    if(target.defenders)return {...target.defenders};
    const tactic=tacticFor(target.terrain);
    if(tactic)return apportion(tactic.weights,target.troops);
    const weights = target.campaign ? {spear:5,horse:1,engineer:2,bow:4} : {
      wedge:{spear:2,horse:5,engineer:1,bow:2},
      square:{spear:5,horse:1,engineer:3,bow:1},
      crane:{spear:2,horse:1,engineer:1,bow:6}
    }[target.formation];
    return apportion(weights,target.troops);
  }
  function attackPower(army, enemy, siege, bonuses={}, ledger, terrain) {
    const enemyTotal = total(enemy);
    const strength=unitIds.reduce((power,id)=>{
      const unit = unitTypes[id];
      const counter = .52*(enemy[unit.beats]||0)/enemyTotal;
      const bonus = (id==='engineer' && siege ? .55 : 0) + (bonuses[id]||0);
      const base=(army[id]||0)*unit.attack;
      const terrainFactor=1+(terrain?.units[id]||0)/100;
      if(ledger&&base&&counter){
        ledger.pairs.push({from:id,to:unit.beats,percent:Math.round(counter*1000)/10});
        ledger.counterPower+=base*counter*terrainFactor;
      }
      return power+base*(1+counter+bonus)*terrainFactor;
    },0);
    if(ledger)ledger.withoutCounter=1-ledger.counterPower/strength;
    return strength;
  }
  const edgeFactor=edge=>1+(edge?formationEdge.power/100:0);
  const groundFactor=(terrain,formation)=>1+(terrain?.formations[formation]||0)/100;
  function openingStrength(army, formation, target, bonus, pact, team=[], includeBonds=true) {
    const enemy=defendingArmy(target),enemyFormation=roundFormation(target,1),terrain=terrainFor(target);
    const alliedEdge=formations[formation].beats===enemyFormation;
    const enemyEdge=formations[enemyFormation].beats===formation;
    const opponent=target.opposition||[];
    const {bonuses,rules}=resolveRound(team,{turn:1,army,enemy,start:total(army),formation,siege:Boolean(target.campaign),
      edge:alliedEdge,countered:enemyEdge},new Set(),pact?.guard||0,[],includeBonds);
    const defenceEffects=resolveRound(opponent,{turn:1,army:enemy,enemy:army,start:target.troops,formation:enemyFormation,
      siege:false,edge:enemyEdge,countered:alliedEdge},new Set());
    const attack=attackPower(army,enemy,target.campaign,bonuses,null,terrain)*edgeFactor(alliedEdge&&!defenceEffects.rules.has('cancelEdge'))*
      groundFactor(terrain,formation)*(1+bonus+bonuses.attack+(target.supplyAttack||0))*(1-defenceEffects.bonuses.guard);
    const defence=attackPower(enemy,army,false,defenceEffects.bonuses,null,terrain)*edgeFactor(enemyEdge&&!rules.has('cancelEdge'))*
      groundFactor(terrain,enemyFormation)*(1+(target.enemyBonus||0)+(opponent[0]?.attack||0)+defenceEffects.bonuses.attack)*(1-bonuses.guard);
    const tactic=tacticAt(target.terrain,1,army);
    const modifier=tactic && !tactic.blocked?1+tactic.modifier/100:1;
    const prepared=waterPlan(target,army,formation);
    const water=target.weekly?weeklyTactic(target.weekly,1,army,army,formation):target.veteran?veteranMove(target,1,army,army):
      prepared?.first===1?prepared:null;
    const opening=1+(water?.percent||0)/100;
    const ratio=tactic?.side==='enemy'?attack/(defence*modifier):attack*modifier/defence;
    return water?.side==='enemy'?ratio/opening:ratio*opening;
  }
  function afterLosses(roster, count) {
    const losses = apportion(roster,count);
    return Object.fromEntries(unitIds.map(id=>[id,(roster[id]||0)-losses[id]]));
  }

  function simulate(army, formationId, target, random, bonus, team, pact) {
    const terrain=terrainFor(target);
    function hit(attackers,defenders,advantage,side,mitigation,tactic,attackingRules,defendingRules,ledger,water,formation) {
      const force=attackers*.23*edgeFactor(advantage)*groundFactor(terrain,formation)*(1-mitigation)*(.8+random()*.4);
      const lossFor=multiplier=>Math.min(defenders,Math.max(1,Math.round(force*multiplier)));
      const modifier=tactic && !tactic.blocked?1+tactic.modifier/100:1;
      const waterFactor=1+(water?.percent||0)/100;
      const base=lossFor(modifier*waterFactor);
      const baseRate=(side==='ally'||target.practice===true)?0.14:0.10;
      const baseChance=baseRate+(advantage?formationEdge.critical/100:0);
      const offensiveChance=attackingRules?.has('highCrit')?0.50:baseChance;
      const chance=defendingRules?.has('denyCrit')?0:offensiveChance;
      const criticalMultiplier=random()<chance?CRIT_MULTIPLIER:1;
      const loss=lossFor(modifier*waterFactor*criticalMultiplier);
      if(water){
        water.delta=loss-lossFor(modifier*criticalMultiplier);
        if(water.weekly)water.prevented=lossFor(modifier*(1+water.fullPercent/100)*criticalMultiplier)-loss;
        if((target.veteran==='chiying'&&water.label==='回马再袭')||(target.veteran==='huochuan'&&water.label==='横江火攻'))
          water.prevented=lossFor(modifier*1.4*criticalMultiplier)-loss;
      }
      if(tactic){
        // Same roll and rounding, evaluated once with and once without the terrain modifier.
        tactic.difference=loss-lossFor(criticalMultiplier);
        tactic.prevented=tactic.blocked?Math.abs(loss-lossFor((1+tactic.modifier/100)*criticalMultiplier)):0;
      }
      let matchup;
      if(ledger){
        const sameRoll=modifier*waterFactor*criticalMultiplier;
        matchup={pairs:ledger.pairs,edge:advantage,negated:ledger.rawEdge&&!advantage,
          unitExtra:loss-lossFor(sameRoll*ledger.withoutCounter),
          formationExtra:advantage?loss-lossFor(sameRoll/edgeFactor(true)):0};
      }
      return {side,loss,critical:loss>base,extra:loss-base,...(matchup?{matchup}:{})};
    }
    const enemyArmy = defendingArmy(target);
    let playerUnits = {...army};
    let enemyUnits = {...enemyArmy};
    const rounds = [];
    const prepared=waterPlan(target,army,formationId);
    const used=new Set(),enemyUsed=new Set();
    let previousAllied=[],previousEnemy=[];
    while (total(playerUnits) && total(enemyUnits) && rounds.length < 6) {
      const turn = rounds.length+1;
      const enemyFormation=roundFormation(target,turn);
      const playerHasEdge=formations[formationId].beats===enemyFormation;
      const enemyHasEdge=formations[enemyFormation].beats===formationId;
      const effects=resolveRound(team,{turn,army:playerUnits,enemy:enemyUnits,start:total(army),formation:formationId,
        siege:Boolean(target.campaign),edge:playerHasEdge,countered:enemyHasEdge},used,pact?.guard||0,previousAllied);
      const attackBonus=bonus+(target.supplyAttack||0)+(team[0]?.attack||0)+effects.bonuses.attack;
      const opponent=target.opposition||[];
      const defence=opponent.length?resolveRound(opponent,{turn,army:enemyUnits,enemy:playerUnits,start:target.troops,formation:enemyFormation,siege:false,edge:enemyHasEdge,countered:playerHasEdge},enemyUsed,0,previousEnemy):null;
      previousAllied=effects.events;previousEnemy=defence?.events||[];
      const mitigation=effects.bonuses.guard;
      const tactic=tacticAt(target.terrain,turn,playerUnits);
      const water=target.weekly?weeklyTactic(target.weekly,turn,army,playerUnits,formationId):target.veteran?veteranMove(target,turn,army,playerUnits):prepared&&turn>=prepared.first&&turn<=prepared.last
        ? (target.road==='pickets'?waterPlan(target,playerUnits,formationId):{...prepared}):null;
      const allyLedger=target.practice?{rawEdge:playerHasEdge,counterPower:0,pairs:[]}:null;
      const enemyLedger=target.practice?{rawEdge:enemyHasEdge,counterPower:0,pairs:[]}:null;
      const enemyHit=hit(attackPower(enemyUnits,playerUnits,false,defence?.bonuses,enemyLedger,terrain)*(1+(target.enemyBonus||0)+(opponent[0]?.attack||0)+(defence?.bonuses.attack||0)),total(playerUnits),enemyHasEdge&&!effects.rules.has('cancelEdge'),'enemy',mitigation,tactic?.side==='enemy'?tactic:null,defence?.rules,effects.rules,enemyLedger,water?.side==='enemy'?water:null,enemyFormation);
      const alliedHit=hit(attackPower(playerUnits,enemyUnits,target.campaign,effects.bonuses,allyLedger,terrain)*(1+attackBonus),total(enemyUnits),playerHasEdge&&!defence?.rules.has('cancelEdge'),'ally',defence?.bonuses.guard||0,tactic?.side==='ally'?tactic:null,effects.rules,defence?.rules,allyLedger,water?.side==='ally'?water:null,formationId);
      const playersLost=enemyHit.loss;
      const enemiesLost=alliedHit.loss;
      playerUnits = afterLosses(playerUnits,playersLost);
      enemyUnits = afterLosses(enemyUnits,enemiesLost);
      rounds.push({player:total(playerUnits),enemy:total(enemyUnits),playersLost,enemiesLost,playerUnits,enemyUnits,
        ...(target.veteran?{enemyFormation}:{}), ...(water?{water}:{}), ...(tactic?{tactic}:{}), effects:defence?[...effects.events,...defence.events.map(e=>({...e,side:'enemy'}))]:effects.events,caps:effects.caps,...(effects.passives.length||defence?.passives.length?{passives:[...effects.passives,...(defence?.passives||[]).map(entry=>({...entry,side:'enemy'}))]}:{}),...(target.practice?{enemyCaps:defence?.caps||[]}:{}),skill:effects.events[0]?.name,skillKind:effects.events[0]?.skillKind,hits:[alliedHit,enemyHit]});
    }
    const player = total(playerUnits);
    const enemy = total(enemyUnits);
    // Compare the surviving share of each starting force if neither was routed.
    const margin = player * target.troops - enemy * total(army);
    const outcome = margin > 0 ? 'win' : margin < 0 ? 'loss' : 'draw';
    return {rounds, player, enemy, outcome, army:{...army}, enemyArmy, playerUnits};
  }

  function battleTimeline(report) {
    const opening=report.rounds[0];
    const initialEnemy = report.opponent?.troops ?? (Number.isInteger(opening?.enemiesLost)?opening.enemy+opening.enemiesLost:targets[report.targetId].troops);
    const first={round:0,kind:'start',player:report.count,enemy:initialEnemy,
      playerUnits:report.army,enemyUnits:report.enemyArmy};
    const frames=[first];
    let {player,enemy,playerUnits,enemyUnits}=first;
    report.rounds.forEach((round,index)=>{
      const turn=index+1;
      const record=(kind,data={})=>frames.push({round:turn,kind,player,enemy,playerUnits,enemyUnits,...data});
      if(round.effects) {for(const cast of round.effects)record('skill',{side:'ally',...cast});}
      else if (round.skill) record('skill',{side:'ally',name:round.skill,skillKind:round.skillKind||null});
      // Both attacks use the opening strength of the round. Their display order does not affect damage.
      const hits=round.hits||[{side:'ally'},{side:'enemy'}];
      for (const hit of hits) {
        const ally=hit.side==='ally';
        const difference=ally?enemy-round.enemy:player-round.player;
        if (ally) {enemy=round.enemy; enemyUnits=round.enemyUnits;}
        else {player=round.player; playerUnits=round.playerUnits;}
        if (difference>0) record('hit',{side:hit.side,...(round.enemyFormation?{enemyFormation:round.enemyFormation}:{}),loss:difference,critical:hit.critical===true,extra:hit.extra||0,...(round.water?.side===hit.side?{water:round.water}:{}),...(round.tactic?.side===hit.side?{tactic:round.tactic}:{})});
      }
      if (frames[frames.length-1].round!==turn) record('round');
    });
    return frames;
  }

  function victoryLoot(target,pact) {
    return Object.fromEntries(Object.entries(target.loot).map(([id,amount])=>
      [id,(id==='orders'||id==='elite')?amount:Math.floor(amount*(1+(pact?.loot||0)))]));
  }
  function create(count, formation, targetId, now, random, bonus=0, army=spearRoster(count), team=[], pact=null, target=targets[targetId]) {
    // Retain only this encounter's actual rolls so post-battle retries can use the same opening.
    const retry=['chiying','huochuan'].includes(target.veteran)?{rolls:[],bonus,target:{...target}}:null;
    const sample=retry?()=>{const value=random();retry.rolls.push(value);return value;}:random;
    const result = simulate(army, formation, target, sample, bonus, team, pact);
    const sailing=waterPlan(target,army,formation);
    const arrive = now + Math.round(target.march*(sailing?.travel||1)*(1-(shudaoSites[targetId]?0:pact?.travel||0)));
    const battleEnd = arrive + (result.rounds.length + 1) * ROUND_MS;
    const loot=result.outcome==='win'?victoryLoot(target,pact):{};
    const strategy={terrain:terrainFor(target),formation:{ally:formation,enemy:roundFormation(target,1)},
      ally:activeEffects(team,army),enemy:activeEffects(target.opposition||[],result.enemyArmy)};
    if(result.outcome==='win'&&sailing?.wood)loot.wood+=sailing.wood;
    return {
      ...(retry?{retry}:{}), ...(target.scouting?{scouting:target.scouting}:{}), ...result, strategy, targetId, formation, count, team, commander:team[0]||null, alliance:alliance(team), pact, start:now, arrive, battleEnd,
      opponent:{name:target.enemy||target.name,formation:target.formation,troops:target.troops,...(target.opposition?{team:target.opposition}:{})},
      end:battleEnd + (result.player ? RETURN_MS : 0),
      loot
    };
  }

  function progress(mission, now) {
    if (!mission) return null;
    const clamp = value => Math.min(1, Math.max(0, value));
    if (now < mission.arrive) return {phase:'march', fraction:clamp((now-mission.start)/(mission.arrive-mission.start)), seconds:Math.ceil((mission.arrive-now)/1000), round:0};
    if(mission.grid&&!mission.outcome)return {phase:'fight',fraction:1,round:mission.rounds.length,seconds:Math.max(0,Math.ceil((mission.battleEnd-now)/1000))};
    if (now < mission.battleEnd) return {phase:'fight', fraction:1, round:Math.floor((now-mission.arrive)/ROUND_MS)};
    if (now < mission.end) return {phase:'return', fraction:1-clamp((now-mission.battleEnd)/RETURN_MS), seconds:Math.ceil((mission.end-now)/1000), round:mission.rounds.length};
    return {phase:'done', fraction:0, round:mission.rounds.length};
  }
  function reportTarget(report) {
    if(report.practice)return report.practice;
    const base=targets[report.targetId];
    if(report.wild)return {...base,...report.wild,enemy:report.opponent.name,formation:report.opponent.formation,troops:report.opponent.troops};
    if(!report.convoy)return report.opponent?{...base,enemy:report.opponent.name,troops:report.opponent.troops,formation:report.opponent.formation}:base;
    return {...base,land:null,kind:'护运委托',name:report.convoy.name,enemy:report.opponent.name,
      troops:report.opponent.troops,formation:report.opponent.formation};
  }
  const outcomes = {win:'胜利',loss:'失利',draw:'平局'};
  if(large)musterTargets(targets,apportion);
  const battle = {large,apportion,reportTarget,roundFormation, formations, targets, landTypes, regions, mapBounds, overviewLabels, unitTypes, unitIds, total, spearRoster, defendingArmy, openingStrength, victoryLoot, create, progress, battleTimeline, outcomes, MIN_TROOPS, ROUND_MS};
  if(!large)globalThis.SanguoBattle=battle;
  return battle;
}
