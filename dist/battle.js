(() => {
  const ROUND_MS = 1150;
  const RETURN_MS = 3500;
  const MIN_TROOPS = 6;
  const formations = {
    wedge: {name:'锋矢阵', sign:'▲', beats:'crane', desc:'集中冲锋，克雁行'},
    square: {name:'方圆阵', sign:'◆', beats:'wedge', desc:'列阵固守，克锋矢'},
    crane: {name:'雁行阵', sign:'◈', beats:'square', desc:'两翼展开，克方圆'}
  };
  const targets = {
    bandits: {name:'流寇营地', kind:'打野', troops:6, formation:'crane', march:5000, pos:[50,82], loot:{food:45,wood:30}},
    rival: {name:'白石城', kind:'模拟 PK', troops:12, formation:'square', march:7500, pos:[61,19], loot:{wood:50,stone:45}}
  };

  function simulate(count, formationId, target, random) {
    const playerHasEdge = formations[formationId].beats === target.formation;
    const enemyHasEdge = formations[target.formation].beats === formationId;
    const power = hasEdge => hasEdge ? 1.35 : 1;
    const casualties = (attackers, defenders, advantage) => Math.min(defenders,
      Math.max(1, Math.round(attackers * 0.23 * power(advantage) * (0.8 + random() * 0.4))));
    let player = count;
    let enemy = target.troops;
    const rounds = [];
    while (player && enemy && rounds.length < 6) {
      const playersLost = casualties(enemy, player, enemyHasEdge);
      const enemiesLost = casualties(player, enemy, playerHasEdge);
      player -= playersLost;
      enemy -= enemiesLost;
      rounds.push({player, enemy, playersLost, enemiesLost});
    }
    // Compare the surviving share of each starting force if neither was routed.
    const margin = player * target.troops - enemy * count;
    const outcome = margin > 0 ? 'win' : margin < 0 ? 'loss' : 'draw';
    return {rounds, player, enemy, outcome};
  }

  function create(count, formation, targetId, now, random) {
    const target = targets[targetId];
    const result = simulate(count, formation, target, random);
    const arrive = now + target.march;
    const battleEnd = arrive + (result.rounds.length + 1) * ROUND_MS;
    return {
      ...result, targetId, formation, count, start:now, arrive, battleEnd,
      end:battleEnd + (result.player ? RETURN_MS : 0),
      loot:result.outcome === 'win' ? target.loot : {}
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
  globalThis.SanguoBattle = {formations, targets, create, progress, outcomes, MIN_TROOPS, ROUND_MS};
})();
