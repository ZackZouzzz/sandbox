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
  const heroes = [
    {name:'诸葛亮', faction:'蜀', grade:'名将', station:'farm', bonus:50, color:'jade', style:'卧龙'},
    {name:'关羽', faction:'蜀', grade:'名将', station:'camp', bonus:50, color:'jade', style:'云长'},
    {name:'张辽', faction:'魏', grade:'良将', station:'camp', bonus:30, color:'blue', style:'文远'},
    {name:'鲁肃', faction:'吴', grade:'良将', station:'forest', bonus:35, color:'red', style:'子敬'},
    {name:'黄盖', faction:'吴', grade:'武将', station:'quarry', bonus:25, color:'red', style:'公覆'},
    {name:'曹洪', faction:'魏', grade:'武将', station:'forest', bonus:25, color:'blue', style:'子廉'}
  ];
  const tasks = [
    {name:'开垦屯田', description:'在农田完成一次收割', reward:'1 枚招贤令', done:s=>s.harvests>=1},
    {name:'扩建青川', description:'将主城升至 2 级', reward:'2 枚招贤令', done:s=>s.levels.town>=2},
    {name:'点兵成军', description:'军中累计入伍 16 名士兵', reward:'1 枚招贤令', done:s=>s.recruited>=16},
    {name:'城池初成', description:'将主城升至 3 级', reward:'2 枚招贤令', done:s=>s.levels.town>=3}
  ];
  const taskRewards = [1,2,1,2];
  const combat = globalThis.SanguoBattle;
  const key = 'sanguo-rise-v1';
  const newGame = () => ({
    wallet: {food:150,wood:110,stone:80,orders:2,troops:0},
    levels: Object.fromEntries(Object.keys(buildings).map(id=>[id,1])),
    jobs: {}, owned: [], stations: {}, draws: 0, harvests: 0, task: 0,
    lastDraw: null, mission: null, reports: [], recruited: 0,
    log: '青川城已就绪。可从农田播种，或到招贤处请一位武将。'
  });
  let saveAvailable = true;
  function read() {
    try {
      const raw = globalThis.localStorage.getItem(key);
      const data = raw && JSON.parse(raw);
      if (data?.wallet && data?.levels) return {...newGame(), ...data, recruited: data.recruited ?? data.wallet.troops};
    } catch { saveAvailable = false; }
    return newGame();
  }
  const state = read();
  function persist() {
    try { globalThis.localStorage.setItem(key,JSON.stringify(state)); saveAvailable = true; }
    catch { saveAvailable = false; }
  }
  function troopCap() { return state.levels.town * 24; }
  function canAfford(cost) {
    return Object.entries(cost).every(([id,value])=>state.wallet[id]>=value);
  }
  function pay(cost) {
    for (const [id,value] of Object.entries(cost)) state.wallet[id]-=value;
  }
  function jobSpec(id) {
    const [, , , type, base, seconds] = buildings[id].job;
    const level = state.levels[id];
    const stationed = heroes[state.stations[id]];
    const amount = Math.floor(base * (1 + (level-1)*0.4) * (1 + (stationed?.bonus || 0)/100));
    return {type, amount, seconds, cost: id==='camp' ? {food:35+10*(level-1),wood:15+5*(level-1)} : {}};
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
  function work(id, now = Date.now()) {
    if (!buildings[id]?.job) return '';
    const [start, collect] = buildings[id].job;
    const job = state.jobs[id];
    if (job) {
      if (job.end > now) return '';
      const amount = job.type==='troops' ? Math.min(job.amount, troopCap()-state.wallet.troops) : job.amount;
      state.wallet[job.type] += amount;
      if (id==='farm') state.harvests++;
      if (id==='camp') state.recruited += amount;
      delete state.jobs[id];
      return complete(collect + ' · ' + resources[job.type][0] + ' +' + amount);
    }
    const spec = jobSpec(id);
    if (!canAfford(spec.cost)) return '';
    if (id==='camp' && state.wallet.troops>=troopCap()) return '';
    pay(spec.cost);
    state.jobs[id] = {
      type:spec.type,
      amount:id==='camp' ? Math.min(spec.amount,troopCap()-state.wallet.troops) : spec.amount,
      end:now+spec.seconds*1000
    };
    return complete(start + ' · ' + buildings[id].name + '已开始作业');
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
    if (duplicate) state.wallet.food += 45;
    else state.owned.push(index);
    state.draws++;
    state.lastDraw = {index, duplicate};
    return complete(duplicate ? heroes[index].name + '已在册 · 粮草 +45' : heroes[index].name + '前来投效');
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
  function deploy(targetId, formation, count, now = Date.now(), random = Math.random) {
    if (state.mission || !Object.hasOwn(combat.targets,targetId) || !Object.hasOwn(combat.formations,formation) ||
        !Number.isInteger(count) || count<combat.MIN_TROOPS || count>state.wallet.troops) return '';
    state.mission = combat.create(count,formation,targetId,now,random);
    return complete('青川城派出 '+count+' 名士兵，正前往'+combat.targets[targetId].name);
  }
  function settleBattle(now = Date.now()) {
    const mission = state.mission;
    if (!mission || now<mission.end) return '';
    const losses = mission.count-mission.player;
    state.wallet.troops -= losses;
    for (const [id,amount] of Object.entries(mission.loot)) state.wallet[id] += amount;
    state.reports = [mission,...state.reports].slice(0,12);
    state.mission = null;
    return complete(combat.targets[mission.targetId].name+' · '+combat.outcomes[mission.outcome]+
      ' · '+(mission.player?'归营 '+mission.player+' 人':'队伍已全军覆没')+' · 战报已存档');
  }
  globalThis.Sanguo = {resources,buildings,heroes,tasks,state,canAfford,jobSpec,troopCap,work,upgrade,draw,station,deploy,settleBattle,get saveAvailable(){return saveAvailable;}};
})();
