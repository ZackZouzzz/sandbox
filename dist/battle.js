(() => {
  const ROUND_MS = 1150;
  const RETURN_MS = 3500;
  const MIN_TROOPS = 6;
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
    central:{name:'中原 · 荆州', bounds:[108.65,27.7,117.5,37.5], pin:[112.4,37.5], origin:[110.55,30.9], originName:'荆州前营', landmark:'河水与沔水', labels:[['河水',112.2,35.7],['沔水',110.5,32.9],['江水',114.85,29.15],['洛阳',112.45,34.75]]},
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
    targets[id] = {name,kind:type.name,region,geo,land,level,enemy,troops,formation,march:4000+level*1300,
      loot:{[land]:type.loot[level-1]}, yield:[6,11,18][level-1]};
  }
  Object.assign(targets,{
    jiange:{name:'剑阁',kind:'战役要地',region:'west',geo:[105.49,32.28],enemy:'剑阁守军',troops:22,formation:'square',march:8500,loot:{orders:2,stone:75},campaign:true},
    xiangyang:{name:'襄阳',kind:'战役要地',region:'central',geo:[112.15,32],enemy:'襄阳守军',troops:26,formation:'wedge',march:8500,loot:{orders:2,food:100},campaign:true},
    hefei:{name:'合肥',kind:'战役要地',region:'east',geo:[117.23,31.9],enemy:'合肥守军',troops:30,formation:'crane',march:8500,loot:{orders:2,wood:90},campaign:true}
  });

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
    const weights = target.campaign ? {spear:5,horse:1,engineer:2,bow:4} : {
      wedge:{spear:2,horse:5,engineer:1,bow:2},
      square:{spear:5,horse:1,engineer:3,bow:1},
      crane:{spear:2,horse:1,engineer:1,bow:6}
    }[target.formation];
    return apportion(weights,target.troops);
  }
  function attackPower(army, enemy, siege, skill) {
    const enemyTotal = total(enemy);
    return unitIds.reduce((power,id)=>{
      const unit = unitTypes[id];
      const counter = .52*(enemy[unit.beats]||0)/enemyTotal;
      const bonus = (id==='engineer' && siege ? .55 : 0) + (skill?.unit===id ? skill.effect : 0);
      return power+((army[id]||0)*unit.attack*(1+counter+bonus));
    },0);
  }
  function openingStrength(army, formation, target, bonus, pact) {
    const enemy = defendingArmy(target);
    const alliedEdge = formations[formation].beats===target.formation;
    const enemyEdge = formations[target.formation].beats===formation;
    const advantage = edge => edge ? 1.35 : 1;
    const attack = attackPower(army,enemy,target.campaign)*advantage(alliedEdge)*(1+bonus);
    const defence = attackPower(enemy,army,false)*advantage(enemyEdge)*(1-(pact?.guard||0));
    return attack/defence;
  }
  function afterLosses(roster, count) {
    const losses = apportion(roster,count);
    return Object.fromEntries(unitIds.map(id=>[id,(roster[id]||0)-losses[id]]));
  }

  function simulate(army, formationId, target, random, bonus, commander, pact) {
    const playerHasEdge = formations[formationId].beats === target.formation;
    const enemyHasEdge = formations[target.formation].beats === formationId;
    const power = hasEdge => hasEdge ? 1.35 : 1;
    function hit(attackers,defenders,advantage,side,mitigation=0) {
      const force=attackers*.23*power(advantage)*(1-mitigation)*(.8+random()*.4);
      const lossFor=multiplier=>Math.min(defenders,Math.max(1,Math.round(force*multiplier)));
      const base=lossFor(1);
      const chance=(side==='ally'?.14:.10)+(advantage?.04:0);
      const loss=random()<chance ? lossFor(CRIT_MULTIPLIER) : base;
      return {side,loss,critical:loss>base,extra:loss-base};
    }
    const enemyArmy = defendingArmy(target);
    let playerUnits = {...army};
    let enemyUnits = {...enemyArmy};
    const rounds = [];
    while (total(playerUnits) && total(enemyUnits) && rounds.length < 6) {
      const turn = rounds.length+1;
      const skill = commander?.ability;
      const fires = skill && turn%2===skill.parity && (!skill.unit || playerUnits[skill.unit]>0);
      const activeSkill = fires ? skill : null;
      const attackBonus = bonus+(commander?.attack||0)+(activeSkill?.kind==='attack' ? activeSkill.effect : 0);
      const mitigation = (activeSkill?.kind==='guard' ? activeSkill.effect : 0)+(pact?.guard||0);
      const enemyHit=hit(attackPower(enemyUnits,playerUnits,false),total(playerUnits),enemyHasEdge,'enemy',mitigation);
      const alliedHit=hit(attackPower(playerUnits,enemyUnits,target.campaign,activeSkill)*(1+attackBonus),total(enemyUnits),playerHasEdge,'ally');
      const playersLost=enemyHit.loss;
      const enemiesLost=alliedHit.loss;
      playerUnits = afterLosses(playerUnits,playersLost);
      enemyUnits = afterLosses(enemyUnits,enemiesLost);
      rounds.push({player:total(playerUnits),enemy:total(enemyUnits),playersLost,enemiesLost,playerUnits,enemyUnits,
        skill:activeSkill?.name||null,skillKind:activeSkill?.kind||null,hits:[alliedHit,enemyHit]});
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
      if (round.skill) record('skill',{side:'ally',name:round.skill,skillKind:round.skillKind||null});
      // Both attacks use the opening strength of the round. Their display order does not affect damage.
      const hits=round.hits||[{side:'ally'},{side:'enemy'}];
      for (const hit of hits) {
        const ally=hit.side==='ally';
        const difference=ally?enemy-round.enemy:player-round.player;
        if (ally) {enemy=round.enemy; enemyUnits=round.enemyUnits;}
        else {player=round.player; playerUnits=round.playerUnits;}
        if (difference>0) record('hit',{side:hit.side,loss:difference,critical:hit.critical===true,extra:hit.extra||0});
      }
      if (frames[frames.length-1].round!==turn) record('round');
    });
    return frames;
  }

  function victoryLoot(target,pact) {
    return Object.fromEntries(Object.entries(target.loot).map(([id,amount])=>
      [id,id==='orders'?amount:Math.floor(amount*(1+(pact?.loot||0)))]));
  }
  function create(count, formation, targetId, now, random, bonus=0, army=spearRoster(count), commander=null, pact=null) {
    const target = targets[targetId];
    const result = simulate(army, formation, target, random, bonus, commander, pact);
    const arrive = now + Math.round(target.march*(1-(pact?.travel||0)));
    const battleEnd = arrive + (result.rounds.length + 1) * ROUND_MS;
    const loot=result.outcome==='win'?victoryLoot(target,pact):{};
    return {
      ...result, targetId, formation, count, commander, pact, start:now, arrive, battleEnd,
      opponent:{name:target.enemy||target.name,formation:target.formation,troops:target.troops},
      end:battleEnd + (result.player ? RETURN_MS : 0),
      loot
    };
  }

  function progress(mission, now) {
    if (!mission) return null;
    const clamp = value => Math.min(1, Math.max(0, value));
    if (now < mission.arrive) return {phase:'march', fraction:clamp((now-mission.start)/(mission.arrive-mission.start)), seconds:Math.ceil((mission.arrive-now)/1000), round:0};
    if (now < mission.battleEnd) return {phase:'fight', fraction:1, round:Math.floor((now-mission.arrive)/ROUND_MS)};
    if (now < mission.end) return {phase:'return', fraction:1-clamp((now-mission.battleEnd)/RETURN_MS), seconds:Math.ceil((mission.end-now)/1000), round:mission.rounds.length};
    return {phase:'done', fraction:0, round:mission.rounds.length};
  }
  const outcomes = {win:'胜利',loss:'失利',draw:'平局'};
  globalThis.SanguoBattle = {formations, targets, landTypes, regions, mapBounds, overviewLabels, unitTypes, unitIds, total, spearRoster, defendingArmy, openingStrength, victoryLoot, create, progress, battleTimeline, outcomes, MIN_TROOPS, ROUND_MS};
})();
