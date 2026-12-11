const stages=[
  {id:'weekly-fire',name:'火船迫岸',enemy:'横江火船队',formation:'crane',defenders:{spear:8,horse:4,engineer:14,bow:10},
    hint:'第二回合火船撞阵。出发时带足 16 弓兵可截火，锋矢阵可克守军雁行阵。'},
  {id:'weekly-cables',name:'断缆夺津',enemy:'江口铁索营',formation:'square',defenders:{spear:16,horse:4,engineer:13,bow:7},
    hint:'第二回合开头，仍有 8 工兵和 8 长矛兵才可断缆。给两个兵种都留出伤亡余量，雁行阵可克守军方圆阵。'},
  {id:'weekly-landing',name:'芦湾抢滩',enemy:'芦湾突骑',formation:'wedge',defenders:{spear:8,horse:22,engineer:4,bow:10},
    hint:'夺滩时前两回合均受突骑冲击。用方圆阵，并让每回合开头仍有 12 长矛兵，配护军类武将再减伤。'}
];
export const weeklyTroops=48;
const dayMs=86400000;
export function weeklyStart(now){
  const localDay=Math.floor((now+8*3600000)/dayMs);
  return (localDay-((localDay+3)%7))*dayMs-8*3600000;
}
export function weeklyState(state,now){
  const start=weeklyStart(now);
  const run=state.eastWeekly?.start===start?state.eastWeekly:{start,stages:{}};
  let next=0;
  const available=Boolean(state.campaign?.hefei);
  const entries=stages.map(stage=>{
    const record=run.stages[stage.id];
    const open=available&&next===0;
    if(!record?.won)next++;
    return {...stage,record,open};
  });
  return {...run,ends:start+7*dayMs,available,entries,cleared:entries.filter(s=>s.record?.won).length};
}
export function weeklyTactic(id,turn,opening,live,formation){
  let met,crew,label,percent;
  if(id==='weekly-fire'&&turn===2){
    met=opening.bow>=16;crew='出发弓兵 '+opening.bow+' / 16';label='火船撞阵';percent=55;
  }else if(id==='weekly-cables'&&turn===2){
    met=live.engineer>=8&&live.spear>=8;crew='存活工兵 '+live.engineer+' / 8 · 长矛兵 '+live.spear+' / 8';label='铁索封江';percent=65;
  }else if(id==='weekly-landing'&&turn<=2){
    met=formation==='square'&&live.spear>=12;crew=(formation==='square'?'方圆阵已列阵':'需方圆阵')+' · 存活长矛兵 '+live.spear+' / 12';label='突骑反扑';percent=50;
  }else return null;
  return {met,crew,label,side:'enemy',percent:met?0:percent,weekly:true,fullPercent:percent};
}
const loss=r=>r.count-r.player;
function dice(seed){
  return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
}
function fight(b,stage,start,army,formation,officers){
  const seed=Math.floor(start/dayMs)*101+stages.findIndex(row=>row.id===stage.id)*37+581;
  const target={id:stage.id,name:stage.name,enemy:stage.enemy,formation:stage.formation,region:'east',march:0,
    weekly:stage.id,defenders:stage.defenders,troops:b.total(stage.defenders),loot:{},practice:true};
  const report=b.create(weeklyTroops,formation,stage.id,start,dice(seed),0,army,officers,null,target);
  return {...report,practice:{...target,kind:'江东周战役'},weekly:stage.id};
}
function advice(g,b,stage,start,report){
  const {army,formation,team}=report;
  const options={武将:[],兵种:[],阵型:[]};
  for(const id of g.state.owned){
    if(team.some(h=>h.index===id))continue;
    const h=g.commandProfile(id);
    for(let seat=0;seat<=Math.min(team.length,2);seat++){
      const changed=team.slice();const prior=changed[seat];changed[seat]=h;
      if(g.commandLimit(changed.map(row=>row.index))<weeklyTroops)continue;
      options.武将.push({army,formation,team:changed,label:prior?prior.name+'换为'+h.name:'增派'+h.name});
    }
  }
  for(const from of b.unitIds)for(const to of b.unitIds){
    if(from===to||!army[from])continue;
    for(const n of new Set([Math.min(8,army[from]),Math.min(16,army[from])])){
      options.兵种.push({army:{...army,[from]:army[from]-n,[to]:army[to]+n},formation,team,
        label:'将 '+n+' 名'+b.unitTypes[from].name+'换为'+b.unitTypes[to].name});
    }
  }
  for(const form of Object.keys(b.formations))if(form!==formation)options.阵型.push({army,formation:form,team,label:'改用'+b.formations[form].name});
  const rank={loss:0,draw:1,win:2};
  return Object.entries(options).map(([kind,candidates])=>{
    let best=null;
    for(const option of candidates){
      const trial=fight(b,stage,start,option.army,option.formation,option.team);
      const saved=loss(report)-loss(trial);
      if(saved>0&&rank[trial.outcome]>=rank[report.outcome]&&(!best||saved>best.saved)){
        const change=trial.rounds.find(r=>r.water?.met&&!report.rounds[trial.rounds.indexOf(r)]?.water?.met);
        const cast=trial.rounds.flatMap(r=>r.effects).find(e=>option.label.includes(e.caster)&&e.side!=='enemy');
        best={kind,label:option.label,saved,outcome:trial.outcome,army:option.army,formation:option.formation,team:option.team.map(h=>h.index),
          evidence:change?'成功反制「'+change.water.label+'」':cast?'实战施放「'+cast.name+'」':null};
      }
    }
    return best||{kind,label:candidates.length?'本次试算未找到更低战损':'当前没有可替换选项'};
  });
}
export function runWeekly(g,b,id,formation,army,team,now){
  const week=weeklyState(g.state,now),stage=week.entries.find(s=>s.id===id);
  if(!stage?.open||!Object.hasOwn(b.formations,formation)||!Array.isArray(team)||team.length<1||team.length>3||
    new Set(team).size!==team.length||team.some(h=>!g.state.owned.includes(h))||g.commandLimit(team)<weeklyTroops||
    !army||!b.unitIds.every(k=>Number.isInteger(army[k])&&army[k]>=0)||b.total(army)!==weeklyTroops)return null;
  const report=fight(b,stage,week.start,army,formation,team.map(g.commandProfile));
  report.advice=advice(g,b,stage,week.start,report);
  const old=stage.record,firstWin=report.outcome==='win'&&!old?.won;
  const reward=firstWin?{elite:week.cleared===2?3:1,wood:60}:{};
  report.weeklyReward=reward;
  const record={first:old?.first||report,last:report,won:!!old?.won||firstWin,attempts:(old?.attempts||0)+1,
    best:report.outcome==='win'?Math.min(old?.best??weeklyTroops,loss(report)):old?.best??null};
  g.state.eastWeekly={start:week.start,stages:{...week.stages,[id]:record}};
  return {report,reward};
}
export function weeklyDraft(g,b,record){
  if(record)return {formation:record.last.formation,army:{...record.last.army},team:record.last.team.map(h=>h.index)};
  const team=g.state.owned.slice(0,3),army={spear:18,horse:10,engineer:10,bow:10};
  return {formation:'wedge',army,team};
}
export function weeklySummary(b,r){
  return b.outcomes[r.outcome]+' · 损兵 '+loss(r)+' 人 · 敌军剩 '+r.enemy+' 人';
}
export function weeklyEvidence(report){
  const counters=report.rounds.flatMap((r,i)=>r.water?.weekly?['第 '+(i+1)+' 回合 · '+r.water.label+' · '+r.water.crew+' · '+
    (r.water.met?'已反制 · 同一掷骰少损 '+r.water.prevented+' 人':'未反制 · 本击损兵 '+r.playersLost+' 人')]:[]);
  return counters.length?counters:['交锋提前结束，守军未发动军令。'];
}
export function weeklyDelta(record){
  const n=loss(record.first)-loss(record.last);
  return n>0?'B 比 A 少损 '+n+' 人':n<0?'B 比 A 多损 '+(-n)+' 人':'A、B 总战损相同';
}

