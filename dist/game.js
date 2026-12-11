(() => {
  const resources = {
    food: ['粮草', 'wheat'], wood: ['木材', 'wood'], stone: ['石料', 'stone'],
    orders: ['招贤令', 'ticket'], troops: ['兵力', 'flag']
  };
  const buildings = {
    town: { name: '主城', icon: 'town', pos: [55, 48], desc: '统领各处设施。主城升级后，可扩建其他设施，并提高兵力上限。', costs: [{wood:75,stone:55},{food:125,wood:170,stone:125}] },
    farm: { name: '农田', icon: 'wheat', pos: [30, 70], desc: '播种后等待作物成熟，再收割粮草。', costs: [{wood:45,stone:25},{wood:90,stone:55}], job: ['播种', '收割', '作物生长中', 'food', 75, 7] },
    forest: { name: '林场', icon: 'wood', pos: [27, 34], desc: '派遣役夫伐木，攒下扩建城池所需的木材。', costs: [{food:45,stone:25},{food:85,stone:55}], job: ['派工伐木', '领取木材', '伐木中', 'wood', 60, 6] },
    quarry: { name: '采石场', icon: 'stone', pos: [80, 31], desc: '开采山间石料，用于主城和各处设施的扩建。', costs: [{food:45,wood:35},{food:85,wood:65}], job: ['派工采石', '领取石料', '采石中', 'stone', 45, 6] },
    camp: { name: '军营', icon: 'flag', pos: [80, 69], desc: '消耗粮草和木材训练士兵，待训练完成后点兵入伍。', costs: [{wood:55,stone:35},{wood:110,stone:75}], job: ['训练士兵', '点兵入伍', '练兵中', 'troops', 8, 8] }
  };
  // Later expansions use the level-three price of each facility as their base.
  const expansionFactors = [1.45, 2, 2.7, 3.5, 4.5, 5.7, 7];
  for (const building of Object.values(buildings)) {
    const base = building.costs[1];
    for (const factor of expansionFactors) {
      building.costs.push(Object.fromEntries(Object.entries(base).map(([id, price]) =>
        [id, 5 * Math.round(price * factor / 5)])));
    }
  }
  const maxBuildingLevel = buildings.town.costs.length + 1;
  const heroes = [
    {name:'诸葛亮', faction:'蜀', grade:'名将', station:'farm', bonus:50, color:'jade', style:'卧龙', asset:'zhuge-liang', weapon:'羽扇', ability:{name:'奇门布阵',kind:'attack',parity:0,base:18}},
    {name:'关羽', faction:'蜀', grade:'名将', station:'camp', bonus:50, color:'jade', style:'云长', asset:'guan-yu', weapon:'偃月刀', ability:{name:'横扫千军',kind:'unit',unit:'spear',parity:1,base:32}},
    {name:'张辽', faction:'魏', grade:'良将', station:'camp', bonus:30, color:'blue', style:'文远', asset:'zhang-liao', weapon:'贯阵枪', ability:{name:'铁骑突阵',kind:'unit',unit:'horse',parity:1,base:36}},
    {name:'鲁肃', faction:'吴', grade:'良将', station:'forest', bonus:35, color:'red', style:'子敬', asset:'lu-su', weapon:'江东长剑', ability:{name:'临阵调度',kind:'guard',parity:0,base:20}},
    {name:'黄盖', faction:'吴', grade:'武将', station:'quarry', bonus:25, color:'red', style:'公覆', asset:'huang-gai', weapon:'破垒铁鞭', ability:{name:'烈火攻坚',kind:'unit',unit:'engineer',parity:0,base:42}},
    {name:'曹洪', faction:'魏', grade:'武将', station:'forest', bonus:25, color:'blue', style:'子廉', asset:'cao-hong', weapon:'护军长刀', ability:{name:'坚壁护阵',kind:'guard',parity:1,base:18}}
  ];
  const tasks = [
    {name:'开垦屯田', description:'在农田完成一次收割', reward:'1 枚招贤令', done:s=>s.harvests>=1},
    {name:'扩建青川', description:'将主城升至 2 级', reward:'2 枚招贤令', done:s=>s.levels.town>=2},
    {name:'点兵成军', description:'军中累计入伍 16 名士兵', reward:'1 枚招贤令', done:s=>s.recruited>=16},
    {name:'城池初成', description:'将主城升至 3 级', reward:'2 枚招贤令', done:s=>s.levels.town>=3}
  ];
  const taskRewards = [1,2,1,2];
  const regionalEvents = {
    west:{name:'蜀道乡勇',title:'栈道还是乡勇',story:'山民愿为青川效力。可以出资修复栈道，也可以请乡勇轮值护送。', choices:{
      roads:{name:'共修栈道',description:'本战区去程时间缩短 30%。',cost:{wood:45,stone:30},effect:{travel:.30}},
      patrol:{name:'请乡勇护军',description:'本战区每回合我方伤亡减少 10%。',cost:{},effect:{guard:.10}}
    }},
    central:{name:'荆州乡绅',title:'兴修水渠',story:'江陵旧渠淤塞。乡绅可以组织修渠，也可以推荐熟悉当地地势的教习。', choices:{
      canals:{name:'合力修渠',description:'本战区占领的粮田产出增加 50%。',cost:{wood:45,stone:25},effect:{foodYield:.50}},
      instructors:{name:'延请教习',description:'武将在本战区每场战斗额外获得 8 战功。',cost:{},effect:{xp:8}}
    }},
    east:{name:'江东船帮',title:'江上商路',story:'船帮愿提供渡船。若资助修整货船，也愿意帮军队运回更多物资。', choices:{
      cargo:{name:'整修货船',description:'本战区胜利所得粮草、木材和石料增加 25%。',cost:{food:45,wood:40},effect:{loot:.25}},
      ferries:{name:'借舟渡江',description:'本战区去程时间缩短 25%。',cost:{},effect:{travel:.25}}
    }}
  };
  const combat = globalThis.SanguoBattle;
  const key = 'sanguo-rise-v1';
  const newGame = () => ({
    wallet: {food:150,wood:110,stone:80,orders:2,troops:0},
    levels: Object.fromEntries(Object.keys(buildings).map(id=>[id,1])),
    jobs: {}, owned: [], stations: {}, draws: 0, harvests: 0, task: 0,
    lastDraw: null, mission: null, reports: [], recruited: 0, territory: {}, campaign: {},
    units:combat.spearRoster(0), heroProgress:{}, guideDone:false, recoveryHiddenFor:null,
    regionChoices:{}, expeditionClaims:{},
    log: '青川城已就绪。可从农田播种，或到招贤处请一位武将。'
  });
  let saveAvailable = true;
  function read() {
    try {
      const raw = globalThis.localStorage.getItem(key);
      const data = raw && JSON.parse(raw);
      if (data?.wallet && data?.levels) return {...newGame(), ...data,
        units:data.units ?? combat.spearRoster(data.wallet.troops), recruited:data.recruited ?? data.wallet.troops,
        guideDone:data.guideDone ?? Boolean(data.reports?.length || data.task>=3)};
    } catch { saveAvailable = false; }
    return newGame();
  }
  const state = read();
  function persist() {
    try { globalThis.localStorage.setItem(key,JSON.stringify(state)); saveAvailable = true; }
    catch { saveAvailable = false; }
  }
  function troopCap(level = state.levels.town) { return level * 24; }
  function canAfford(cost) {
    return Object.entries(cost).every(([id,value])=>state.wallet[id]>=value);
  }
  function pay(cost) {
    for (const [id,value] of Object.entries(cost)) state.wallet[id]-=value;
  }
  function jobSpec(id, unitId='spear', level=state.levels[id]) {
    const [, , , type, base, seconds] = buildings[id].job;
    const stationed = heroes[state.stations[id]];
    const unit = id==='camp' ? combat.unitTypes[unitId] : null;
    const amount = Math.floor((unit?.batch ?? base) * (1 + (level-1)*0.4) * (1 + (stationed?.bonus || 0)/100));
    const cost = unit ? {...unit.cost,food:unit.cost.food+10*(level-1),wood:unit.cost.wood+5*(level-1)} : {};
    return {type, amount, seconds:unit?.seconds ?? seconds, cost};
  }
  function complete(message) {
    const rewards = [];
    while (tasks[state.task]?.done(state)) {
      const count = taskRewards[state.task];
      state.wallet.orders += count;
      rewards.push(count);
      state.task++;
    }
    const bonus = rewards.reduce((sum,count)=>sum+count,0);
    state.log = message + (bonus ? ' · 目标达成，招贤令 +' + bonus : '');
    persist();
    return state.log;
  }
  function work(id, now = Date.now(), unitId='spear') {
    if (!buildings[id]?.job) return '';
    const [start, collect] = buildings[id].job;
    const job = state.jobs[id];
    if (job) {
      if (job.end > now) return '';
      const amount = job.type==='troops' ? Math.min(job.amount, troopCap()-state.wallet.troops) : job.amount;
      state.wallet[job.type] += amount;
      if (id==='farm') state.harvests++;
      const unit = job.unit || 'spear';
      if (id==='camp') {
        state.recruited += amount;
        state.units[unit] += amount;
      }
      delete state.jobs[id];
      return complete(collect + ' · ' + (id==='camp'?combat.unitTypes[unit].name:resources[job.type][0]) + ' +' + amount);
    }
    if (id==='camp' && !Object.hasOwn(combat.unitTypes,unitId)) return '';
    const spec = jobSpec(id,unitId);
    if (!canAfford(spec.cost)) return '';
    if (id==='camp' && state.wallet.troops>=troopCap()) return '';
    pay(spec.cost);
    state.jobs[id] = {
      type:spec.type,
      amount:id==='camp' ? Math.min(spec.amount,troopCap()-state.wallet.troops) : spec.amount,
      end:now+spec.seconds*1000, seconds:spec.seconds,
      ...(id==='camp'?{unit:unitId}:{})
    };
    return complete(start + ' · ' + (id==='camp'?combat.unitTypes[unitId].name:buildings[id].name) + '已开始作业');
  }
  function upgrade(id) {
    const level = state.levels[id];
    const cost = buildings[id]?.costs[level-1];
    if (!cost || !canAfford(cost) || (id!=='town' && level>=state.levels.town)) return '';
    pay(cost);
    state.levels[id]++;
    return complete(buildings[id].name + '升至 ' + (level+1) + ' 级');
  }
  function draw(random = Math.random) {
    if (!state.wallet.orders) return '';
    state.wallet.orders--;
    const roll = random();
    const index = roll < .15 ? (roll < .075 ? 0 : 1) :
      roll < .5 ? (roll < .325 ? 2 : 3) : (roll < .75 ? 4 : 5);
    const duplicate = state.owned.includes(index);
    if (duplicate) {
      state.wallet.food += 45;
      addExperience(index,10);
    }
    else state.owned.push(index);
    state.draws++;
    state.lastDraw = {index, duplicate};
    return complete(duplicate ? heroes[index].name + '已在册 · 粮草 +45 · 战功 +10' : heroes[index].name + '前来投效');
  }
  const heroRecord = index => state.heroProgress[index] || {level:1,xp:0,skill:1,weapon:0};
  function addExperience(index,amount) {
    const progress = heroRecord(index);
    progress.xp += amount;
    state.heroProgress[index] = progress;
  }
  function development(index,action) {
    const {level,xp,skill,weapon} = heroRecord(index);
    if (action==='level') return level>=5 ? null : {requirement:xp>=level*20?'':'需要 '+level*20+' 战功',cost:{food:35*level}};
    if (action==='skill') return skill>=3 ? null : {requirement:level>=skill*2?'':'需要武将 '+skill*2+' 级',cost:{wood:30*skill,stone:25*skill}};
    if (action==='forge') return weapon>=3 ? null : {requirement:level>=(weapon===0?1:weapon*2)?'':'需要武将 '+weapon*2+' 级',cost:{wood:30+weapon*30,stone:25+weapon*25}};
    if (action==='drill') return level>=5 ? null : {requirement:'',cost:{food:35}};
    return null;
  }
  function develop(index,action) {
    if (!state.owned.includes(index)) return '';
    const step = development(index,action);
    if (!step || step.requirement || !canAfford(step.cost)) return '';
    pay(step.cost);
    const progress = heroRecord(index);
    const actions = {
      drill:()=>{progress.xp+=12; return '演武完成 · 战功 +12';},
      level:()=>{progress.xp-=progress.level*20; return '升至 '+(++progress.level)+' 级';},
      skill:()=>heroes[index].ability.name+'升至 '+(++progress.skill)+' 级',
      forge:()=>heroes[index].weapon+'锻造并装备至 '+(++progress.weapon)+' 阶'
    };
    const result=actions[action]();
    state.heroProgress[index]=progress;
    return complete(heroes[index].name+' · '+result);
  }
  function commandProfile(index) {
    if (!state.owned.includes(index)) return null;
    const hero = heroes[index];
    const progress = heroRecord(index);
    return {index,name:hero.name,asset:hero.asset,weapon:progress.weapon?hero.weapon:null,level:progress.level,
      attack:((progress.level-1)*5+progress.weapon*7)/100,
      ability:{...hero.ability,effect:(hero.ability.base+(progress.skill-1)*8)/100}};
  }
  function station(index) {
    const hero = heroes[index];
    if (!hero || !state.owned.includes(index)) return '';
    if (state.stations[hero.station]===index) {
      delete state.stations[hero.station];
      return complete(hero.name + '已离开' + buildings[hero.station].name);
    }
    state.stations[hero.station] = index;
    return complete(hero.name + '已派驻' + buildings[hero.station].name);
  }
  const SUPPLY_PERIOD = 20000;
  const SUPPLY_CAP = 5;
  function controlled(region) {
    return Object.keys(state.territory).filter(id=>!region || combat.targets[id]?.region===region).length;
  }
  function regionalPact(region) {
    const choice = regionalEvents[region]?.choices[state.regionChoices[region]];
    return choice ? {name:choice.name,...choice.effect} : null;
  }
  function chooseRegionPact(region, choiceId) {
    if (!Object.hasOwn(regionalEvents,region)) return '';
    const event=regionalEvents[region];
    if (state.regionChoices[region] || !controlled(region) || !Object.hasOwn(event.choices,choiceId)) return '';
    const choice=event.choices[choiceId];
    if (!canAfford(choice.cost)) return '';
    pay(choice.cost);
    state.regionChoices[region]=choiceId;
    return complete(event.name+' · '+choice.name+' · '+choice.description);
  }
  function expeditionGoals() {
    const lands=controlled();
    const pacts=Object.keys(state.regionChoices).length;
    const campaigns=Object.keys(state.campaign).length;
    const regions=Object.keys(combat.regions).filter(region=>controlled(region)>0).length;
    return [
      {id:'foothold',name:'站稳脚跟',steps:[['资源地',lands,3],['地方约定',pacts,1]],reward:{orders:1,wood:45}},
      {id:'three-routes',name:'三路进军',steps:[['有占领地的战区',regions,3],['战役告捷',campaigns,1]],reward:{orders:2,food:100}},
      {id:'victory',name:'三线告捷',steps:[['战役告捷',campaigns,3],['地方约定',pacts,3]],reward:{orders:3,stone:150}}
    ].map(goal=>({...goal,ready:goal.steps.every(([,count,need])=>count>=need),claimed:Boolean(state.expeditionClaims[goal.id])}));
  }
  function claimExpedition(id) {
    const goal=expeditionGoals().find(item=>item.id===id);
    if (!goal?.ready || goal.claimed) return '';
    state.expeditionClaims[id]=true;
    const grant=Object.entries(goal.reward);
    for (const [resource,amount] of grant) state.wallet[resource]+=amount;
    return complete(goal.name+' · '+grant.map(([resource,amount])=>resources[resource][0]+' +'+amount).join(' · '));
  }
  function supplyYield(target) {
    const foodBonus=target.land==='food'?(regionalPact(target.region)?.foodYield||0):0;
    return Math.floor(target.yield*(1+foodBonus));
  }
  function campaignLock(id) {
    const target = combat.targets[id];
    if (!target?.campaign) return '';
    if (state.campaign[id]) return '该战役已告捷。';
    if (state.levels.town<2 || controlled(target.region)<2) return '需要 2 级主城，并占领本战区至少两块资源地。';
    return '';
  }
  function supply(now = Date.now(), claim=false) {
    const haul = {};
    for (const [id,since] of Object.entries(state.territory)) {
      const target = combat.targets[id];
      if (!target?.yield) continue;
      const periods = Math.floor((now-since)/SUPPLY_PERIOD);
      if (periods<1) continue;
      const quantity = Math.min(SUPPLY_CAP,periods)*supplyYield(target);
      haul[target.land] = (haul[target.land] || 0) + quantity;
      if (claim) state.territory[id] = since+periods*SUPPLY_PERIOD;
    }
    return haul;
  }
  function collectSupply(now = Date.now()) {
    const haul = Object.entries(supply(now,true));
    if (!haul.length) return '';
    for (const [id,quantity] of haul) state.wallet[id] += quantity;
    return complete('领取领地产出 · '+haul.map(([id,quantity])=>resources[id][0]+' +'+quantity).join(' · '));
  }
  function finishGuide() {
    if (state.guideDone) return;
    state.guideDone = true;
    persist();
  }
  function showRecovery(visible) {
    const report = state.reports[0];
    state.recoveryHiddenFor = visible ? null : (report?.start ?? report?.end ?? 0);
    persist();
  }
  function deploy(targetId, formation, count, now = Date.now(), random = Math.random, army=combat.spearRoster(count), commanderId=null) {
    if (state.mission || !Object.hasOwn(combat.targets,targetId) || combat.targets[targetId].archived || campaignLock(targetId) || !Object.hasOwn(combat.formations,formation) ||
        !Number.isInteger(count) || count<combat.MIN_TROOPS || count>state.wallet.troops) return '';
    if (combat.total(army)!==count || combat.unitIds.some(id=>!Number.isInteger(army[id]) || army[id]<0 || army[id]>state.units[id])) return '';
    const commander=commandProfile(commanderId);
    if (commanderId!==null && !commander) return '';
    state.mission = combat.create(count,formation,targetId,now,random,Object.keys(state.campaign).length*.05,army,commander,regionalPact(combat.targets[targetId].region));
    return complete((commander?.name||'青川城')+'率 '+count+' 名士兵，正前往'+combat.targets[targetId].name);
  }
  function settleBattle(now = Date.now()) {
    const mission = state.mission;
    if (!mission || now<mission.end) return '';
    const losses = mission.count-mission.player;
    if (mission.army) {
      for (const id of combat.unitIds) state.units[id] -= mission.army[id]-mission.playerUnits[id];
    } else state.units.spear -= losses;
    const target = combat.targets[mission.targetId];
    let conquest = '';
    if (mission.outcome==='win' && target.yield && !Object.hasOwn(state.territory,mission.targetId)) {
      state.territory[mission.targetId] = mission.end;
      mission.conquest = '已占领';
      conquest = ' · 资源地已占领';
    }
    if (mission.outcome==='win' && target.campaign) {
      state.campaign[mission.targetId] = true;
      mission.conquest = '战区告捷';
      conquest = ' · 全军攻击 +5%';
    }
    state.wallet.troops -= losses;
    if (mission.commander) {
      mission.xp = (mission.outcome==='win'?22:10)+(target.level||0)*3+(target.campaign?10:0)+(mission.pact?.xp||0);
      addExperience(mission.commander.index,mission.xp);
    }
    for (const [id,amount] of Object.entries(mission.loot)) state.wallet[id] += amount;
    state.reports = [mission,...state.reports].slice(0,12);
    state.mission = null;
    return complete(target.name+' · '+combat.outcomes[mission.outcome]+
      ' · '+(mission.player?'归营 '+mission.player+' 人':'队伍已全军覆没')+conquest+
      (mission.commander?' · '+mission.commander.name+'战功 +'+mission.xp:'')+' · 战报已存档');
  }
  globalThis.Sanguo = {resources,buildings,maxBuildingLevel,heroes,tasks,state,canAfford,jobSpec,troopCap,work,upgrade,draw,station,heroRecord,development,develop,commandProfile,finishGuide,showRecovery,deploy,settleBattle,controlled,regionalEvents,regionalPact,chooseRegionPact,expeditionGoals,claimExpedition,campaignLock,supplyYield,supply,collectSupply,get saveAvailable(){return saveAvailable;}};
})();
