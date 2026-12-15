import {fieldCommand} from './systems/field-command';
import {challenge,orderJourney,equipRelic} from './systems/journey';
import {worn} from './systems/journey-data';
import {campaignGrid,resolveGrid} from './systems/grid-campaign';
import {acceptsGrid} from './systems/grid-field';
import {runWeekly,weeklyState,orderWeekly} from './systems/east-weekly';
import {crossingBrief,crossingRoutes,crossingTarget,crossingFreight} from './systems/jiangdong-crossing';
import {selectPreparationTeam,plannedArmy,availableArmy,preparationStatus} from './systems/preparation';
import {roadDay,roadReceipt,roadResult,districts,lastOrder} from './systems/grain-road';
import {convoyRoute,convoySite,freight as basicFreight,returnedGrain} from './systems/convoy';
import {readSave,writeSave} from '../save/local-game';
import {clockNow} from '../save/clock';
import {beginBatch,inventory,resourceBuildings,storageBatches,supplyPeriod} from './systems/production';
import {starCosts,maxStars,shardsPerCopy,remainingShards} from './systems/stars';
import {shudaoSites,personalSlots,departureBlock} from './systems/shudao';
import officers from '../data/officers.json';
import {officerProfile} from './systems/officer-profile';
import {newRecruitment,accrue,refreshDay,roll,probabilities} from './systems/recruitment';
import {alliance} from './systems/formation';
import {frontierPlan,gateRequirements} from './systems/frontier';
import {firstMarch} from './systems/first-march';
import {orderedTarget} from './systems/veterans';
import {currentNews} from './systems/military-news';
import {siteBattlefield} from './systems/battle-strategy';
import {initBattle} from './battle';
import {scaled,commandRanks,townRanks,trainSpec,convertSave,assigned,casualties,recover,marchFood} from './systems/mobilization';
export function initGame(storage={read:readSave,write:writeSave}, publish=true, freshArmy=false) {
  const resources = {
    food: ['粮草', 'wheat'], wood: ['木材', 'wood'], stone: ['石料', 'stone'],
    orders: ['普通券', 'ticket'], elite: ['精英券', 'ticket'], troops: ['兵力', 'flag']
  };
  const buildings = {
    town: { name: '主城', icon: 'town', pos: [55, 48], desc: '统领各处设施。主城升级后，可扩建其他设施，并提高兵力上限。', costs: [{wood:75,stone:55},{food:125,wood:170,stone:125}] },
    farm: { name: '农田', icon: 'wheat', pos: [30, 70], desc: '农田自动耕作，成熟的粮草可手动收割。', costs: [{wood:45,stone:25},{wood:90,stone:55}], job: ['播种', '收割', '作物生长中', 'food', 75, 7] },
    forest: { name: '林场', icon: 'wood', pos: [27, 34], desc: '役夫自动伐木，手动收取木材后可用于扩建。', costs: [{food:45,stone:25},{food:85,stone:55}], job: ['派工伐木', '领取木材', '伐木中', 'wood', 60, 6] },
    quarry: { name: '采石场', icon: 'stone', pos: [80, 31], desc: '石匠自动采石，手动收取石料后可用于扩建。', costs: [{food:45,wood:35},{food:85,wood:65}], job: ['派工采石', '领取石料', '采石中', 'stone', 45, 6] },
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
  const heroes = officers;
  const tasks = [
    {name:'开垦屯田', description:'在农田完成一次收割', reward:'普通券 ×1', done:s=>s.harvests>=1},
    {name:'扩建青川', description:'将主城升至 2 级', reward:'精英券 ×1', done:s=>s.levels.town>=2},
    {name:'点兵成军', description:'军中累计入伍 16 名士兵', reward:'普通券 ×2', done:s=>s.recruited>=16},
    {name:'城池初成', description:'将主城升至 3 级', reward:'精英券 ×2', done:s=>s.levels.town>=3}
  ];
  const taskRewards = [['orders',1],['elite',1],['orders',2],['elite',2]];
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
  let combat = globalThis.SanguoBattle;
  let stored=null;
  const newGame = () => ({
    wallet: {food:150,wood:110,stone:80,orders:2,elite:0,troops:0},
    levels: Object.fromEntries(Object.keys(buildings).map(id=>[id,1])),
    economyVersion:0,recruit:newRecruitment(clockNow()), jobs: {}, owned: [], stations: {}, draws: 0, harvests: 0, task: 0,
    lastDraw: null, preparation:null, preparationSerial:0, crossing:null, mission: null, reports: [], recruited: 0, territory: {}, campaign: {},
    units:combat.spearRoster(0), heroProgress:{}, guideDone:false, recoveryHiddenFor:null,
    eliteVictories:{},frontRegion:null,frontCollapsed:false,roadDay:-1,waterDays:{},roadGrain:0,regionChoices:{}, expeditionClaims:{}, convoyTrips:0, bridge:'quiet',ridgeCavalry:false,
    newsResolved:{}, expeditionTeams:{}, wings:[],posts:[],loadouts:{},fieldSerial:0,
    log: '青川城已就绪。田林矿已自动开工，可先招将或征兵。'
  });
  let saveAvailable = true;
  function read() {
    try {
      const raw = storage.read();
      stored=raw;
      const data = raw && JSON.parse(raw);
      if (data?.wallet && data?.levels) return {...newGame(), ...data,
        wallet:data.recruit ? data.wallet : {...data.wallet,orders:0,elite:data.wallet.orders||0},
        ridgeCavalry:data.ridgeCavalry ?? cavalryHeavy(data.reports?.find(r=>r.convoy?.route==='ridge')),
        units:data.units ?? combat.spearRoster(data.wallet.troops), recruited:data.recruited ?? data.wallet.troops,
        guideDone:data.guideDone ?? Boolean(data.reports?.length || data.task>=3)};
    } catch { saveAvailable = false; }
    return newGame();
  }
  const state = read();
  if(!stored&&freshArmy&&saveAvailable)convertSave(state);
  const baseCosts=Object.values(buildings).map(b=>b.costs);
  const classicTask=tasks[2];
  const pactCosts=Object.values(regionalEvents).flatMap(r=>Object.values(r.choices).map(choice=>[choice,choice.cost]));
  let freight;
  function syncRules(){
    const large=state.armyVersion===2;
    freight=large?{...basicFreight,min:800,max:1600}:basicFreight;
    if(combat.large!==large)combat=initBattle(large);
    if(publish)globalThis.SanguoBattle=combat;
    Object.values(buildings).forEach((b,i)=>b.costs=large?baseCosts[i].map(scaled):baseCosts[i]);
    for(const [choice,cost] of pactCosts)choice.cost=large?scaled(cost):cost;
    tasks[2]=large?{...classicTask,description:'军中累计入伍 1600 名士兵',done:s=>s.recruited>=1600}:classicTask;
  }
  syncRules();
  function mobilize(){
    if(!convertSave(state))return '';
    syncRules();
    if(state.preparation){
      const d=state.preparation;
      d.army=combat.apportion(d.army,Math.min(combat.total(d.army),commandLimit(d.team)));
    }
    persist();
    return '军制已更新，武将按等级独立领兵';
  }
  function persist() {
    try { const raw=JSON.stringify(state);storage.write(raw);stored=raw;saveAvailable = true; }
    catch { saveAvailable = false; }
  }
  function restore() {
    try {
      if(storage.read()===stored)return false;
      const next=read();
      if(!combat.large&&state.mission && !state.mission.grid && next.mission?.start===state.mission.start)next.mission=state.mission;
      if(next.armyVersion!==state.armyVersion&&publish){location.reload();throw Error('军制已切换');}
      Object.assign(state,next);
      prepareProduction(Date.now());
      return true;
    }catch{return false;}
  }
  function prepareProduction(now){
    const legacy=state.economyVersion!==1;
    if(legacy){
      for(const [id,since] of Object.entries(state.territory)){
        const target=combat.targets[id];
        if(target?.yield && since<=now){
          const elapsed=Math.min(storageBatches,(now-since)/20000);
          state.territory[id]=now-Math.floor(elapsed*supplyPeriod(target.level));
        }
      }
    }
    for(const id of resourceBuildings){
      const job=state.jobs[id];
      if(!job)state.jobs[id]=beginBatch(jobSpec(id),now);
      else if(legacy && job.end<=now)state.jobs[id]={...beginBatch(jobSpec(id),now),batches:1,bank:job.amount};
    }
    state.economyVersion=1;
  }
  prepareProduction(Date.now());
  if(saveAvailable)persist();
  function troopCap(level = state.levels.town) { return combat.large?townRanks[level-1]:level * 24; }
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
    const bonus=stationed?.bonus||0;
    if(unit&&combat.large)return level===state.levels.camp?quote(unitId):trainSpec(level,unitId,bonus);
    const amount=unit?Math.floor(unit.batch*(1+(level-1)*.4)*(1+bonus/100))
      :Math.floor(base*(100+40*(level-1))*(100+bonus)/10000);
    const cost = unit ? {...unit.cost,food:unit.cost.food+10*(level-1),wood:unit.cost.wood+5*(level-1)} : {};
    if(combat.large)return {type,amount:amount*5,seconds:(seconds+2*(level-1))*3,cost};
    return {type, amount, seconds:unit?.seconds ?? seconds+2*(level-1), cost};
  }
  function complete(message) {
    const rewards = [];
    while (tasks[state.task]?.done(state)) {
      const [currency,count]=taskRewards[state.task++];
      state.wallet[currency]+=count;
      rewards.push(resources[currency][0]+' +'+count);
    }
    state.log = [message,...rewards].join(' · ');
    persist();
    return state.log;
  }
  function production(id,now=Date.now()){
    return inventory(state.jobs[id],jobSpec(id),now);
  }
  function checkpoint(id,now){
    if(resourceBuildings.includes(id))state.jobs[id]=production(id,now);
  }
  function work(id, now = Date.now(), unitId='spear') {
    if (!buildings[id]?.job) return '';
    const [start, collect] = buildings[id].job;
    if(resourceBuildings.includes(id)){
      const stock=production(id,now);
      if(!stock.batches)return '';
      const delivered=id==='farm'?state.roadGrain:0;
      state.wallet[stock.type]+=stock.bank+delivered;
      if(delivered)state.roadGrain=0;
      if(id==='farm')state.harvests+=stock.batches;
      dailyProgress('production',now,stock.batches);
      state.jobs[id]=stock.batches===storageBatches?beginBatch(jobSpec(id),now):{...stock,bank:0,batches:0};
      return complete(collect+' · '+stock.batches+' 批 · '+resources[stock.type][0]+' +'+stock.bank+(delivered?' · 汉中护粮 +'+delivered:''));
    }
    const job = state.jobs[id];
    if (job) {
      if (job.end > now) return '';
      const amount=Math.min(job.amount,troopCap()-state.wallet.troops);
      const unit=job.unit||'spear';
      state.wallet.troops+=amount;
      state.units[unit]+=amount;
      state.recruited+=amount;
      dailyProgress('trained',now);
      delete state.jobs[id];
      if(state.reserves?.length)state.jobs[id]=state.reserves.shift();
      return complete(collect + ' · ' + combat.unitTypes[unit].name + ' +' + amount);
    }
    if (!Object.hasOwn(combat.unitTypes,unitId)) return '';
    const spec = jobSpec(id,unitId);
    return startTraining(unitId,spec,now);
  }
  function queued(){return [state.jobs.camp,...(state.reserves||[])].filter(Boolean);}
  function freeBeds(){
    const ward=state.ward;
    const wounded=ward?combat.total(ward.heavy)+ward.light.reduce((n,j)=>n+combat.total(j.army),0):0;
    return Math.max(0,troopCap()-state.wallet.troops-wounded-queued().reduce((n,j)=>n+j.amount,0));
  }
  function quote(unit,n,level=state.levels.camp){
    if(!state.reports.length&&combat.large&&state.recruited<1000&&n===undefined&&level===state.levels.camp){
      const left=1000-state.recruited-queued().reduce((sum,j)=>sum+j.amount,0);
      if(left>0)n=Math.min(500,left);
    }
    const spec=trainSpec(level,unit,heroes[state.stations.camp]?.bonus||0,n);
    if(!state.reports.length&&state.recruited+queued().reduce((sum,j)=>sum+j.amount,0)+spec.amount<=1000)
      {spec.seconds=Math.min(8,spec.seconds);spec.accelerated=true;}
    return spec;
  }
  function enqueue(unit,n,now=clockNow()){
    if(!combat.large||!combat.unitIds.includes(unit)||!Number.isSafeInteger(n)||n<=0||n>freeBeds())return '';
    const spec=quote(unit,n),jobs=queued();
    if(n>spec.limit||jobs.length>=spec.slots||!canAfford(spec.cost))return '';
    pay(spec.cost);
    const end=Math.floor(Math.max(now,jobs.at(-1)?.end||0))+1000*spec.seconds;
    const job={type:'troops',unit,amount:n,seconds:spec.seconds,end};
    if(state.jobs.camp)state.reserves.push(job);else state.jobs.camp=job;
    return complete(combat.unitTypes[unit].name+' × '+n+' 已列入训练');
  }
  function restorePlan(){
    const goal=state.preparation?.army||state.lastArmy;
    if(!goal||!combat.large)return [];
    const pending=queued(),plan=[];
    for(const k of combat.unitIds){
      const rest=goal[k]-state.units[k]-state.ward.heavy[k]-
        state.ward.light.reduce((n,j)=>n+j.army[k],0)-pending.reduce((n,j)=>n+(j.unit===k?j.amount:0),0);
      if(rest>0)plan.push({unit:k,amount:rest});
    }
    return plan;
  }
  function refill(now=clockNow()){
    let added=0;
    for(const item of restorePlan()){
      while(item.amount>0){
        const n=Math.min(item.amount,freeBeds(),quote(item.unit).limit);
        if(!enqueue(item.unit,n,now))break;
        added+=n;item.amount-=n;
      }
    }
    return added?complete('按编队补征 '+added+' 人，已扣除在训与伤兵'):'';
  }
  function healCost(){
    const n=combat.total(state.ward.heavy);
    return {food:Math.ceil(n*.3),wood:Math.ceil(n*.1)};
  }
  function heal(){
    if(!combat.large||!combat.total(state.ward.heavy)||!canAfford(healCost()))return '';
    pay(healCost());
    const n=combat.total(state.ward.heavy);
    for(const k of combat.unitIds)state.units[k]+=state.ward.heavy[k];
    state.wallet.troops+=n;state.ward.heavy=combat.spearRoster(0);
    return complete('医馆治愈 '+n+' 人，已按原兵种归队');
  }
  function retrain(from,to,n){
    if(!combat.large||state.mission||state.hunt?.active||from===to||
       ![from,to].every(k=>combat.unitIds.includes(k))||!Number.isSafeInteger(n)||n<=0||n>game.field.available()[from])return '';
    const cost=quote(to,n).cost;
    if(!canAfford(cost))return '';
    pay(cost);state.units[from]-=n;state.units[to]+=n;
    return complete('改编 '+n+' 人为'+combat.unitTypes[to].name);
  }
  function startTraining(unitId,spec,now){
    if(combat.large)return enqueue(unitId,Math.min(spec.amount,freeBeds()),now);
    if(state.jobs.camp||!canAfford(spec.cost))return '';
    if (state.wallet.troops>=troopCap()) return '';
    pay(spec.cost);
    state.jobs.camp = {
      type:spec.type,
      amount:Math.min(spec.amount,troopCap()-state.wallet.troops),
      end:now+spec.seconds*1000, seconds:spec.seconds,
      unit:unitId
    };
    return complete(buildings.camp.job[0]+' · '+combat.unitTypes[unitId].name+'已开始作业');
  }
  function upgrade(id,now=Date.now()) {
    const level = state.levels[id];
    const cost = buildings[id]?.costs[level-1];
    if (!cost || !canAfford(cost) || (id!=='town' && level>=state.levels.town)) return '';
    pay(cost);
    checkpoint(id,now);
    state.levels[id]++;
    return complete(buildings[id].name + '升至 ' + (level+1) + ' 级');
  }
  function reconcile(now=clockNow()) {
    const gained=accrue(state.recruit,now);
    const changed=refreshDay(state.recruit,now);
    state.wallet.elite+=gained;
    const recalled=game.field.releasePosts(now);
    const defense=game.field.defense.advance(now);
    const healed=recover(state,now)||recalled||defense;
    if(gained||changed||healed)persist();
    return Boolean(gained||changed||healed);
  }
  function dailyProgress(kind,now,count=1){
    refreshDay(state.recruit,now);
    const day=state.recruit.daily;
    if(kind==='production')day.production+=count;
    else day[kind]=true;
    if(day.production>=2&&!day.paidProduction){day.paidProduction=true;state.wallet.orders+=2;}
    if(day.trained&&day.fought&&!day.paidTraining){day.paidTraining=true;state.wallet.elite++;}
  }
  function draw(pool='normal',count=1,random=Math.random) {
    reconcile();
    if(!['normal','elite'].includes(pool)||![1,10].includes(count))return '';
    const key=pool==='normal'?'orders':'elite';
    if(state.wallet[key]<count)return '';
    state.wallet[key]-=count;
    const results=[];
    for(let i=0;i<count;i++){
      const index=roll(state.recruit,pool,random);
      const duplicate=state.owned.includes(index);
      const result={index,duplicate};
      if(duplicate){
        const progress=heroRecord(index);
        result.shards=Math.min(shardsPerCopy,remainingShards(progress.stars,progress.shards));
        progress.shards+=result.shards;
        state.heroProgress[index]=progress;
        const cloth=({常备:1,精英:4,名将:12})[heroes[index].grade];
        result.cloth=cloth*(result.shards?1:2);
        state.wallet.food+=combat.large?450:45;
        state.recruit.cloth+=result.cloth;
      }else state.owned.push(index);
      results.push(result);
    }
    state.recruit.results=results;
    state.lastDraw=results.at(-1);
    state.draws+=count;
    return complete(results.length===1?heroes[state.lastDraw.index].name+(state.lastDraw.duplicate?' · 重复转化':'前来投效'):'十次招募完成');
  }
  function exchange(item,index,currency){
    const r=state.recruit, hero=heroes[index];
    if(!['credit','seals','cloth'].includes(currency))return '';
    if(item==='tickets'&&currency==='credit'&&r.credit>=6){
      r.credit-=6;state.wallet.elite+=6;
      return complete('试玩兑换 · 精英券 +6');
    }
    if(item==='officer'&&hero&&!state.owned.includes(index)){
      const cost=currency==='credit'?18:currency==='seals'?120:Infinity;
      if(r[currency]<cost)return '';
      r[currency]-=cost;state.owned.push(index);
      return complete(hero.name+'应邀入城');
    }
    if(item==='skin'&&hero&&state.owned.includes(index)){
      const id='skin-'+hero.asset;
      if(r.cosmetics.includes(id)){r.equipped[id]=r.equipped[id]?'':'active';return complete('已切换武将配色');}
      const cost=currency==='credit'?12:currency==='cloth'?90:Infinity;
      if(r[currency]<cost)return '';
      r[currency]-=cost;r.cosmetics.push(id);r.equipped[id]='active';
      return complete('已装备 · 金绶');
    }
    if(item==='flag'&&hero&&currency==='cloth'){
      const id='flag-'+hero.faction;
      if(!r.cosmetics.includes(id)){
        if(r.cloth<30)return '';
        r.cloth-=30;r.cosmetics.push(id);
      }
      r.equipped.banner=r.equipped.banner===hero.faction?'':hero.faction;
      return complete('已切换城池旗面');
    }
    return '';
  }
  const heroRecord = index => ({level:1,xp:0,skill:1,weapon:0,stars:1,shards:0,...state.heroProgress[index]});
  const expeditionSlots=5;
  function orderedOfficers(){
    return [...state.owned].sort((a,b)=>{
      const first=heroRecord(a),second=heroRecord(b);
      return second.level-first.level||second.stars-first.stars||second.xp-first.xp||a-b;
    });
  }
  function validExpeditionTeam(ids){
    return Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>Number.isInteger(id)&&state.owned.includes(id));
  }
  function expeditionTeams(){
    return Array.from({length:expeditionSlots},(_,slot)=>state.expeditionTeams?.[slot]).map(ids=>validExpeditionTeam(ids)?ids.slice():null);
  }
  function saveExpeditionTeam(slot,ids){
    if(!Number.isInteger(slot)||slot<0||slot>=expeditionSlots||!(Array.isArray(ids)&&(!ids.length||validExpeditionTeam(ids))))return '';
    if(combat.large&&game.field.unitsOut().some(m=>m.slot===slot))return '该队在外，归营后可改编';
    if(!state.expeditionTeams)state.expeditionTeams={};
    if(state.expeditionTeams[slot]?.join()!==ids.join())delete state.loadouts[slot];
    if(ids.length)state.expeditionTeams[slot]=ids.slice();
    else delete state.expeditionTeams[slot];
    persist();
    return '出征队伍 '+(slot+1)+(ids.length?'已保存':'已清空');
  }
  function seatCapacity(level,seat){if(combat.large)return commandRanks[level-1];return (seat?16:32)+(level-1)*(seat?5:8);}
  function officerGrowth(index){
    const record=heroRecord(index),level=record.level,hero=heroes[index];
    const nextSkill=hero.skills.find(skill=>skill.unlock>level);
    const current=seatCapacity(level,0),deputy=seatCapacity(level,1),step=development(index,'level');
    const threshold=step?level*20:0,missing=Math.max(0,threshold-record.xp);
    return {level,xp:record.xp,threshold,ready:!!step&&!step.requirement,
      progress:step?'战功 '+record.xp+' / '+threshold+' · '+(missing?'还差 '+missing+' 战功':'可晋级'):'已达 10 级',
      capacity:step?'晋级后主将可领 '+current+' → '+seatCapacity(level+1,0)+' 人，副将可领 '+deputy+' → '+seatCapacity(level+1,1)+' 人':'主将可领 '+current+' 人，副将可领 '+deputy+' 人',
      unlock:nextSkill?nextSkill.unlock+' 级习得「'+nextSkill.name+'」':'已习得全部等级技能'};
  }
  function commandGrowth(ids){
    return ids.map((id,seat)=>{
      const {level,xp}=heroRecord(id);
      if(level>=10)return heroes[id].name+'已满级';
      const gain=seatCapacity(level+1,seat)-seatCapacity(level,seat);
      return heroes[id].name+'升到 '+(level+1)+' 级可多领 '+gain+' 人（'+(xp>=level*20?'可晋级':'还差 '+(level*20-xp)+' 战功')+'）';
    }).join('；');
  }
  function commandLimit(ids){
    if(!ids.length)return combat.large?1000:16;
    return ids.reduce((n,id,seat)=>n+seatCapacity(heroRecord(id).level,seat),0);
  }
  function commandText(ids){
    return (ids.length?ids.map((id,i)=>heroes[id].name+' Lv.'+heroRecord(id).level+'（'+(i?'副':'主')+(combat.large?' '+seatCapacity(heroRecord(id).level,i):'')+'）').join('、'):'守备队')+' · 可领 '+commandLimit(ids)+' 人';
  }
  function addExperience(index,amount) {
    const progress = heroRecord(index);
    progress.xp += amount;
    state.heroProgress[index] = progress;
  }
  function development(index,action) {
    const {level,xp,skill,weapon,stars,shards} = heroRecord(index);
    if(action==='star'){
      if(stars>=maxStars)return null;
      const need=starCosts[stars-1];
      return {requirement:shards>=need?'':'还需 '+(need-shards)+' 枚专属碎片',cost:{},need};
    }
    if (action==='level') return level>=10 ? null : {requirement:xp>=level*20?'':'需要 '+level*20+' 战功',cost:{}};
    const price=combat.large?scaled:v=>v;
    if (action==='skill') return skill>=3 ? null : {requirement:level>=skill*2?'':'需要武将 '+skill*2+' 级',cost:price({wood:30*skill,stone:25*skill})};
    if (action==='forge') return weapon>=3 ? null : {requirement:level>=(weapon===0?1:weapon*2)?'':'需要武将 '+weapon*2+' 级',cost:price({wood:30+weapon*30,stone:25+weapon*25})};
    return null;
  }
  function develop(index,action) {
    if (!state.owned.includes(index)) return '';
    const step = development(index,action);
    if (!step || step.requirement || !canAfford(step.cost)) return '';
    pay(step.cost);
    const progress = heroRecord(index);
    const actions = {
      star:()=>{progress.shards-=step.need;return '升至 '+(++progress.stars)+' 星';},
      level:()=>{progress.xp-=progress.level*20; return '升至 '+(++progress.level)+' 级';},
      skill:()=>heroes[index].skills[0].name+'升至 '+(++progress.skill)+' 级',
      forge:()=>heroes[index].weapon+'锻造并装备至 '+(++progress.weapon)+' 阶'
    };
    const result=actions[action]();
    state.heroProgress[index]=progress;
    return complete(heroes[index].name+' · '+result);
  }
  function commandProfile(index) {
    if (!state.owned.includes(index)) return null;
    const progress = heroRecord(index);
    const profile=officerProfile(index,progress,Boolean(state.recruit.equipped['skin-'+heroes[index].asset]));
    const relic=worn(state,index);
    if(relic)profile.relic={...relic};
    return profile;
  }
  function station(index,now=Date.now()) {
    const hero = heroes[index];
    if (!hero || !state.owned.includes(index)) return '';
    checkpoint(hero.station,now);
    if (state.stations[hero.station]===index) {
      delete state.stations[hero.station];
      return complete(hero.name + '已离开' + buildings[hero.station].name);
    }
    state.stations[hero.station] = index;
    return complete(hero.name + '已派驻' + buildings[hero.station].name);
  }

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
  function journeySave(message){
    if(message){state.log=message;persist();}
    return message;
  }
  function startJourney(id,formation,army,team,now=clockNow()){
    return journeySave(challenge(game,combat,id,formation,army,team,now));
  }
  function journeyOrder(cmd,now=clockNow()){
    return journeySave(orderJourney(game,cmd,now));
  }
  function wearRelic(id,key){return journeySave(equipRelic(game,id,key));}
  function eastWeek(now=clockNow()){return weeklyState(state,now);}
  function weeklyFight(week,id,formation,army,team,now=clockNow(),grid=false){
    if(eastWeek(now).start!==week)return '本周战役已轮换，请重新选择关卡';
    return applyWeekly(runWeekly(game,combat,id,formation,army,team,now,grid));
  }
  function weeklyGrid(week,id,formation,army,team,now=clockNow()){
    return weeklyFight(week,id,formation,army,team,now,true);
  }
  function weeklyOrder(cmd,now=clockNow()){
    const result=orderWeekly(game,cmd,now);
    return result?applyWeekly(result):'军令过期，请核对本周战役进度';
  }
  function applyWeekly(round){
    if(round?.battle){persist();return '九宫 · '+round.battle.practice.name+' · 第 '+(round.battle.rounds.length+1)+' 回合';}
    if(!round)return '请核对关卡、统兵上限与 48 人编制';
    const reward=Object.entries(round.reward);
    for(const [type,amount] of reward)state.wallet[type]+=amount;
    const message='周战役 · '+combat.outcomes[round.report.outcome]+(reward.length?
      ' · 本周首胜 '+reward.map(([type,amount])=>resources[type][0]+' +'+amount).join('、'):'');
    state.log=message;persist();return message;
  }
  function expeditionGoals() {
    const lands=controlled();
    const pacts=Object.keys(state.regionChoices).length;
    const campaigns=Object.keys(state.campaign).length;
    const regions=Object.keys(combat.regions).filter(region=>controlled(region)>0).length;
    return [
      {id:'foothold',name:'站稳脚跟',steps:[['资源地',lands,3],['地方约定',pacts,1]],reward:{elite:1,wood:45}},
      {id:'three-routes',name:'三路进军',steps:[['有占领地的战区',regions,3],['战役告捷',campaigns,1]],reward:{elite:2,food:100}},
      {id:'victory',name:'三线告捷',steps:[['战役告捷',campaigns,3],['地方约定',pacts,3]],reward:{elite:3,stone:150}}
    ].map(goal=>({...goal,reward:combat.large?scaled(goal.reward):goal.reward,ready:goal.steps.every(([,count,need])=>count>=need),claimed:Boolean(state.expeditionClaims[goal.id])}));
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
  function frontPlan(now=Date.now()){return frontierPlan(game,combat,now);}
  function frontPreference(key){
    if(key==='hide'||key==='show')state.frontCollapsed=key==='hide';
    else if(Object.hasOwn(combat.regions,key))state.frontRegion=key;
    else return '';
    persist();return '进军面板已更新';
  }
  function crossingOrder(order){
    const step=crossingBrief(state).step;
    if(step==='scout'&&order==='scout')state.crossing={route:null,cleared:false};
    else if(step==='choose'&&Object.hasOwn(crossingRoutes,order))state.crossing.route=order;
    else return '';
    persist();return order==='scout'?'斥候回报已至':'江东军令已定';
  }
  function campaignTarget(id){
    return crossingTarget(state,id,combat.targets[id]);
  }
  function militaryNews(scope,now=clockNow()){
    const event=currentNews(state,scope,now);
    if(!combat.large||!event?.choices)return event;
    return {...event,choices:Object.fromEntries(Object.entries(event.choices).map(([id,a])=>[id,{...a,cost:scaled(a.cost),reward:scaled(a.reward)}]))};
  }
  function resolveNews(id,slot,choice,now=clockNow()){
    const event=militaryNews('town',now);
    if(!event||event.id!==id||event.slot!==slot)return '军情已轮换，请查看最新消息';
    if(event.resolved)return '本轮军情已处理';
    if(!Object.hasOwn(event.choices,choice))return '';
    const action=event.choices[choice];
    if(!canAfford(action.cost))return '仓库资源不足';
    pay(action.cost);
    for(const [key,amount] of Object.entries(action.reward))state.wallet[key]+=amount;
    state.newsResolved.town=slot;
    return complete(event.title+' · '+action.label+' · '+Object.entries(action.reward).map(([key,n])=>resources[key][0]+' +'+n).join('、'));
  }
  function campaignLock(id,now=clockNow()) {
    const target = combat.targets[id];
    if(target?.news){
      const event=militaryNews('field',now);
      if(event?.target!==id)return '该军情已结束，等待下次敌粮过境。';
      if(event.resolved)return '本轮截粮已出征。';
    }
    if(target?.road){
      const gate=districts[target.region].gate;
      if(!state.campaign[gate])return '先攻下'+combat.targets[gate].name+'，方可调度本区军情。';
      return lastOrder(state,target.region)>=roadDay(now)?'本区今日军令已用。':'';
    }
    if (!target?.campaign) return '';
    if (state.campaign[id]) return '该战役已告捷。';
    if (state.levels.town<gateRequirements.town || controlled(target.region)<gateRequirements.lands) return '需要 2 级主城，并占领本战区至少两块资源地。';
    return '';
  }
  function supply(now = Date.now(), claim=false) {
    const haul = {};
    for (const [id,since] of Object.entries(state.territory)) {
      const target = combat.targets[id];
      if (!target?.yield) continue;
      const period=supplyPeriod(target.level);
      const periods = Math.floor((now-since)/period);
      if (periods<1) continue;
      const quantity = Math.min(storageBatches,periods)*supplyYield(target);
      haul[target.land] = (haul[target.land] || 0) + quantity;
      if (claim) state.territory[id] = periods>=storageBatches?now:since+periods*period;
    }
    const freight=crossingFreight(state.crossing,now,claim);
    if(freight)haul.food=(haul.food||0)+freight;
    return haul;
  }
  function collectSupply(now = Date.now()) {
    const haul = Object.entries(supply(now,true));
    if (!haul.length) return '';
    for (const [id,quantity] of haul) state.wallet[id] += quantity;
    return complete('领取领地产出 · '+haul.map(([id,quantity])=>resources[id][0]+' +'+quantity).join(' · '));
  }
  function guideStep(now=Date.now()){return firstMarch(game,combat,now);}
  function guideAct(expected,now=Date.now(),random=Math.random){
    const step=guideStep(now);
    if(!step||step.waiting||expected!==step.code)return '';
    if(expected==='recruit')return draw('normal',1,random);
    if(expected==='dispatch')return deploy('bandits','wedge',step.total,now,random,step.army,step.team);
    const [action,id]=expected.split('-');
    if(action==='gather')return work(id,now);
    if(action==='train'||action==='collect')return work('camp',now,id);
    return '';
  }
  function finishGuide() {
    if (state.guideDone) return;
    state.guideDone = true;
    persist();
    return '首战指引已结束';
  }
  function showRecovery(visible) {
    const report = state.reports[0];
    state.recoveryHiddenFor = visible ? null : (report?.start ?? report?.end ?? 0);
    persist();
  }
  function cavalryHeavy(report){
    return Boolean(report?.count && report.army?.horse*2>=report.count);
  }
  function scoutRoute(id){
    const route=convoyRoute(id,state.bridge,state.ridgeCavalry);
    if(route&&combat.large){
      route.troops*=100;route.loot=scaled(route.loot);
      if(route.defenders)route.defenders=combat.apportion(route.defenders,route.troops);
    }
    return route?{...route,battlefield:siteBattlefield('convoy-'+id)}:null;
  }
  function convoyUnlocked(){
    return state.levels.town>=2 && Object.hasOwn(state.territory,convoySite);
  }
  function chooseBridge(choice){
    if(state.bridge!=='pending'||!['repair','detour'].includes(choice))return '';
    if(choice==='repair'){
      if(state.wallet.wood<25)return '';
      state.wallet.wood-=25;
    }
    state.bridge=choice;
    return complete(choice==='repair'?'木桥已修复 · 下次沿谷去程 12 秒':'山民领路 · 下次沿谷仅有 6 名守军');
  }
  function startConvoy(routeId,formation,count,now=Date.now(),random=Math.random,army=combat.spearRoster(count),commanderId=null){
    const route=scoutRoute(routeId);
    if(!route||!convoyUnlocked()||state.wallet.food<freight.deposit||count<freight.min||count>freight.max)return '';
    return dispatch(convoySite,formation,count,now,random,army,commanderId,route);
  }
  function deploy(targetId, formation, count, now = Date.now(), random = Math.random, army=combat.spearRoster(count), commanderId=null,order=null) {
    return dispatch(targetId,formation,count,now,random,army,commanderId,null,order);
  }
  function savePreparation(formation,weights,preferred){
    if(!Object.hasOwn(combat.formations,formation)||!weights||!Array.isArray(preferred)||preferred.length>3||
      combat.unitIds.some(k=>!Number.isSafeInteger(weights[k])||weights[k]<0||weights[k]>15000)||!combat.total(weights))return '';
    const team=selectPreparationTeam(game,preferred),count=Math.min(commandLimit(team),troopCap());
    state.preparation={id:++state.preparationSerial,target:'huochuan',weights:Object.fromEntries(combat.unitIds.map(k=>[k,weights[k]])),formation,team,army:plannedArmy(combat,weights,count)};
    persist();return '横江备战草案已保存';
  }
  function choosePreparationTeam(id,slot){
    const d=state.preparation,team=expeditionTeams()[slot];
    if(!d||d.id!==id||!team)return '';
    const count=Math.min(combat.total(d.army),commandLimit(team),troopCap());
    d.team=team;d.expeditionSlot=slot;
    if(count!==combat.total(d.army))d.army=plannedArmy(combat,d.weights,count);
    d.id=++state.preparationSerial;persist();
    return '横江备战已改用队伍 '+(slot+1);
  }
  function assignedPreparationTeam(){
    const d=state.preparation,saved=expeditionTeams()[d?.expeditionSlot];
    return Boolean(saved&&d.team.every((id,i)=>id===saved[i])&&d.team.length===3);
  }
  function adjustPreparation(id,action){
    const d=state.preparation;if(!d||d.id!==id)return '';
    if(action==='discard'){state.preparation=null;persist();return '已撤下横江草案';}
    if(action!=='stock')return '';
    const next=availableArmy(combat,d,game.field.available());
    if(!next)return '现兵不足以组成该打法的队伍';
    d.army=next;d.id=++state.preparationSerial;persist();return '已按现兵重配，请核对后出征';
  }
  function preparationBatch(unit){
    const d=state.preparation;if(!d||!Object.hasOwn(combat.unitTypes,unit))return null;
    const spec=jobSpec('camp',unit);
    const amount=Math.min(spec.amount,d.army[unit]-game.field.available()[unit],freeBeds());
    if(amount<=0)return null;
    if(combat.large)return quote(unit,amount);
    const portion=amount/spec.amount;
    return {...spec,amount,seconds:Math.max(1,Math.ceil(spec.seconds*portion)),cost:Object.fromEntries(Object.entries(spec.cost).map(([k,v])=>[k,Math.ceil(v*portion)]))};
  }
  function trainPreparation(id,unit,now=Date.now()){
    if(state.preparation?.id!==id||state.jobs.camp)return '';
    const spec=preparationBatch(unit);return spec?startTraining(unit,spec,now):'';
  }
  function collectPreparation(id,end,now=Date.now()){
    const job=state.jobs.camp;
    if(!state.preparation||state.preparation.id!==id||!job||job.end!==end||job.end>now)return '';
    return work('camp',now,job.unit);
  }
  function confirmPreparation(id,now=Date.now(),random=Math.random){
    const d=state.preparation;if(!d||d.id!==id||!preparationStatus(game,combat).ready)return '';
    return dispatch(d.target,d.formation,combat.total(d.army),now,random,d.army,d.team,null,null,id);
  }
  function marchGrid(targetId,formation,army,ids,order,now=clockNow()){
    if(!Object.hasOwn(combat.targets,targetId)||!acceptsGrid(combat.targets[targetId])||!army||
      !validExpeditionTeam(ids)||!expeditionTeams().some(t=>t&&t.every((id,i)=>id===ids[i])))return '';
    return dispatch(targetId,formation,combat.total(army),now,null,army,ids,null,order,null,true);
  }
  function issueGrid(command,now=clockNow()){
    const m=game.field.attacks().find(order=>order.start===command?.start);
    if(!resolveGrid(m,command,now))return '';
    persist();
    return m.outcome?'战局已定，等待归营':'第 '+m.rounds.length+' 回合已记录';
  }
  function dispatch(targetId,formation,count,now,random,army,commanderId,route,order=null,preparedId=null,grid=false){
    if (!Object.hasOwn(combat.targets,targetId) || combat.targets[targetId].archived || campaignLock(targetId,now) || !Object.hasOwn(combat.formations,formation) ||
        !Number.isInteger(count) || count<combat.MIN_TROOPS || count>state.wallet.troops) return '';
    if (combat.total(army)!==count || combat.unitIds.some(id=>!Number.isInteger(army[id]) || army[id]<0 || army[id]>state.units[id])) return '';
    const ids=Array.isArray(commanderId)?commanderId:commanderId===null?[]:[commanderId];
    if(ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>!state.owned.includes(id)))return '';
    const block=game.field.orderBlock(targetId,ids,army);
    if(block)return combat.large?block:'';
    if(combat.large)now=Math.max(Math.floor(now),...game.field.attacks().map(m=>m.start+1));
    if(Object.hasOwn(shudaoSites,targetId)){
      const blocked=departureBlock(targetId,personalSlots(state),now,shudaoSites[targetId].march);
      if(blocked)return blocked;
    }
    const site=campaignTarget(targetId);
    if(site.road==='relief'&&!ids.length)return '';
    if(count>commandLimit(ids))return '';
    const team=ids.map(commandProfile);
    const commander=team[0];
    const guards=game.field.coverage(targetId,now);
    const bonus=Object.keys(state.campaign).length*.05+guards.percent/100,pact=regionalPact(site.region),target=route||orderedTarget(site,order);
    const ration=combat.large&&!route?marchFood(count,site):0;
    if(state.wallet.food<ration)return '行粮不足，需 '+ration+' 粮草，请先收割农田';
    const next=grid?campaignGrid(combat,targetId,target,formation,army,team,now,bonus,pact):
      combat.create(count,formation,targetId,now,random,bonus,army,team,pact,target);
    if(state.mission)state.wings.push(state.mission);
    state.mission=next;
    game.field.register(next,ids,target,bonus,guards,route);
    if(combat.large&&!route){
      state.wallet.food-=ration;
      state.mission.ration=ration;
      state.mission.strength=assigned(team,count);
      state.lastArmy={...army};
    }
    if(site.news){
      const event=militaryNews('field',now);
      state.mission.news={id:event.id,slot:event.slot};
      state.newsResolved.field=event.slot;
    }
    const chapter=crossingBrief(state);
    if(chapter.target===targetId)state.mission.crossing={route:state.crossing.route,stage:chapter.step};
    if(preparedId!==null&&state.preparation?.id===preparedId)state.preparation=null;
    if(site.veteran==='sanying')state.mission.order=orderedTarget(site,order).order;
    if(site.road){
      if(site.region==='west')state.roadDay=roadDay(now);
      else state.waterDays[site.region]=roadDay(now);
      state.mission.road=roadReceipt(site,army,state.mission.outcome==='win',formation);
    }
    if(route){
      const mission=state.mission;
      state.wallet.food-=freight.deposit;
      const refund=returnedGrain(mission.outcome);
      mission.convoy={id:'shudao-'+(++state.convoyTrips),route:route.id,name:route.name,effect:route.effect,deposit:freight.deposit,refund};
      mission.loot.food=refund;
      if(route.effect)state.bridge='spent';
      return complete(route.name+' · 押粮 '+freight.deposit+'，护卫 '+count+' 人已出发');
    }
    return complete((commander?.name||'青川城')+'率 '+count+' 名士兵，正前往'+combat.targets[targetId].name);
  }
  function settleBattle(now = Date.now()) {
    const orders=game.field.attacks();
    let auto=false;
    for(const m of orders){
      if(m.grid&&!m.outcome&&now>=m.battleEnd&&resolveGrid(m,null,now,true))auto=true;
    }
    const due=orders.filter(m=>m.outcome&&now>=m.end).sort((a,b)=>a.end-b.end||a.start-b.start);
    if(!due.length){
      if(auto)persist();
      return '';
    }
    const pending=orders.filter(m=>!due.includes(m));
    state.mission=pending.shift()||null;
    state.wings=pending;
    return complete(due.map(m=>settleOne(m,now)).join(' ／ '));
  }
  function settleOne(mission,now) {
    delete mission.supportPlan;
    const forces=[mission,...[mission.aid,mission.flank].filter(r=>r?.joinedRound)];
    const losses=forces.reduce((n,r)=>n+r.count-r.player,0);
    if (mission.army) {
      for (const id of combat.unitIds) {
        for(const r of forces)state.units[id]-=r.army[id]-r.playerUnits[id];
      }
    } else state.units.spear -= losses;
    const target = combat.targets[mission.targetId];
    let conquest = '';
    if (!mission.defense && !mission.convoy && mission.outcome==='win' && target.yield && !Object.hasOwn(state.territory,mission.targetId)) {
      state.territory[mission.targetId] = mission.end;
      mission.conquest = '已占领';
      conquest = ' · 资源地已占领';
    }
    if (!mission.convoy && mission.outcome==='win' && target.campaign) {
      state.campaign[mission.targetId] = true;
      mission.conquest = '战区告捷';
      conquest = ' · 全军攻击 +5%';
    }
    if(target.firstTickets&&mission.outcome==='win'&&!state.eliteVictories[mission.targetId]){
      state.eliteVictories[mission.targetId]=true;
      mission.loot.elite=(mission.loot.elite||0)+target.firstTickets;
      mission.conquest=target.veteran==='sanying'?'首胜 · 濡须破阵':'精英首胜';
      conquest+=' · '+mission.conquest;
    }
    if(mission.crossing?.stage==='final'&&mission.outcome==='win'&&state.crossing?.route===mission.crossing.route&&!state.crossing.cleared){
      state.crossing.cleared=true;state.crossing.collected=mission.end;
      conquest+=' · 横江粮船恢复通航';
    }
    state.wallet.troops -= losses;
    const kind=mission.targetId==='rival'?'pk':target.campaign?'siege':target.elite||mission.targetId==='shu-pass'?'elite':
      mission.targetId==='bandits'||target.level===1?'newbie':'ordinary';
    for(const r of forces)casualties(state,r,kind,mission.end);
    if(mission.road){
      state.roadGrain+=mission.road.grain;
      conquest+=' · '+roadResult(mission);
    }
    if (mission.commander) {
      const base=(mission.outcome==='win'?22:10)+(target.level||0)*3+(target.campaign?10:0)+(mission.pact?.xp||0);
      const team=mission.team?.length?mission.team:[mission.commander];
      // One XP pool: split half equally, half by actual casualties inflicted.
      const kills=forces.reduce((n,r)=>n+(r.kills||0),0);
      let remaining=base;
      const credit=(force,list,points)=>{
        force.awards=list.map((h,i)=>({index:h.index,name:h.name,xp:(i?Math.floor(points/2):points)+(mission.road?.merit||0)}));
        force.xp=force.awards[0].xp;
        for(const h of force.awards)addExperience(h.index,h.xp);
      };
      for(const r of forces.slice(1)){
        const points=Math.round(base*(.5/forces.length+.5*(kills?r.kills/kills:1/forces.length)));
        credit(r,r.team,points);
        remaining-=points;
      }
      credit(mission,team,remaining);
    }
    if(mission.defense)conquest=' · '+game.field.defense.restore(mission,now);
    for (const [id,amount] of Object.entries(mission.loot)) state.wallet[id] += amount;
    if(mission.convoy?.route==='ridge')state.ridgeCavalry=cavalryHeavy(mission);
    if(mission.convoy && mission.outcome==='win' && state.bridge==='quiet'){
      state.bridge='pending';
      conquest+=' · 山雨断栈，请至汉中驿站议事';
    }
    dailyProgress('fought',now);
    state.reports = [mission,...state.reports].slice(0,12);
    if(mission.defense)return target.name+conquest+' · '+forces.map(r=>'队伍 '+(r.slot+1)+' 损 '+(r.count-r.player)+' 人').join(' ／ ')+' · 战报已存档';
    const relief=forces[1];
    return (mission.slot>=0?'队伍 '+(mission.slot+1)+' · ':'')+(mission.convoy?.name||target.name)+' · '+combat.outcomes[mission.outcome]+
      ' · '+(relief?'主力归营 '+mission.player+' · 援军归营 '+relief.player+' 人':mission.player?'归营 '+mission.player+' 人':'队伍已全军覆没')+conquest+
      (mission.commander?' · '+mission.commander.name+'战功 +'+mission.xp:'')+(relief?' · '+relief.team[0].name+'战功 +'+relief.xp:'')+' · 战报已存档';
  }
  const game = {get freight(){return freight;},syncRules,mobilize,freeBeds,quote,enqueue,heal,healCost,refill,retrain,restorePlan,marchFood,startJourney,journeyOrder,wearRelic,marchGrid,issueGrid,weeklyGrid,weeklyOrder,orderedOfficers,expeditionTeams,saveExpeditionTeam,choosePreparationTeam,assignedPreparationTeam,militaryNews,resolveNews,eastWeek,weeklyFight,officerGrowth,commandGrowth,campaignTarget,crossingOrder,collectPreparation,savePreparation,adjustPreparation,confirmPreparation,trainPreparation,preparationBatch,commandLimit,commandText,production,supplyPeriod,scoutRoute,convoyUnlocked,startConvoy,chooseBridge,restore,clockNow,exchange,reconcile,probabilities,alliance,resources,buildings,maxBuildingLevel,heroes,tasks,state,canAfford,jobSpec,troopCap,work,upgrade,draw,station,heroRecord,development,develop,commandProfile,guideStep,guideAct,finishGuide,showRecovery,deploy,settleBattle,controlled,regionalEvents,regionalPact,chooseRegionPact,frontPreference,frontPlan,expeditionGoals,claimExpedition,campaignLock,supplyYield,supply,collectSupply,get saveAvailable(){return saveAvailable;}};
  game.field=fieldCommand(game,()=>combat,complete);
  for(const op of ['issueField','defendPost','recallPost','saveLoadout'])game[op]=game.field[op];
  if(publish)globalThis.Sanguo=game;
  return game;
}
