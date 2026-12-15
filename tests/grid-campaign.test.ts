import {initBattle} from '../src/core/battle'
import {it,expect,vi} from 'vitest'
import {createRequire} from 'node:module'
import {mkdtempSync,readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {openGame} from '../src/core/server-game'
import {weeklyStart} from '../src/core/systems/east-weekly'
import {campaignState,campaignTrace} from '../src/core/systems/grid-campaign'
import {fieldArmy,fieldRound} from '../src/core/systems/grid-field'
import {Formation as G} from '../src/core/systems/grid'

const team=[9,1,12],army={spear:2800,bow:1600,engineer:1400,horse:1400}
const now=1777777777000
function seed(state){
  Object.assign(state,{guideDone:true,owned:team.slice(),expeditionTeams:{0:team.slice()},units:{...army},
    heroProgress:{9:{level:5},1:{level:5},12:{level:5}}})
  state.wallet.troops=7200
  state.levels.town=6
  return state
}
function game(){
  const g=openGame(null)
  seed(g.state)
  return g
}
const command=m=>{
  const s=campaignState(m.grid)
  const o=G.order(s,0)
  return {start:m.start,round:s.round,id:o.id,aim:o.aim,ultimate:!!o.ultimate,slots:s.units.slice(0,7).map(u=>u.slot)}
}
const finish=m=>({start:m.start,round:m.rounds.length+1,finish:true})
it('实际三将、阵位、兵数及行军约束由战斗端校验',()=>{
  const g=game(),s=g.state
  for(const ids of [[],[1,1,1],[1,9,12],[1,9,4]])expect(g.marchGrid('bandits','wedge',army,ids,null,now)).toBe('')
  for(const id of ['jiange','news-convoy','ford-farm'])expect(g.marchGrid(id,'wedge',army,team,null,now)).toBe('')
  expect(g.marchGrid('bandits','wedge',{...army,bow:1601},team,null,now)).toBe('')
  const mini={spear:300,bow:100,horse:100,engineer:100}
  g.marchGrid('chiying','wedge',mini,team,null,now)
  const m=s.mission,q=command(m)
  expect(fieldArmy(m.grid.opening,0)).toEqual(mini)
  expect(fieldArmy(m.grid.opening,1)).toEqual(m.enemyArmy)
  expect(g.issueGrid(q,m.arrive-1)).toBe('')
  expect(g.issueGrid({...q,slots:[0,0,0,0,0,0,0]},m.arrive)).toBe('')
  expect(g.issueGrid({...q,ultimate:true},m.arrive)).toBe('')
  expect(g.issueGrid({...q,id:7},m.arrive)).toBe('')
  expect(g.marchGrid('bandits','wedge',mini,team,null,now)).toContain('在外')
  expect(g.issueGrid(finish(m),m.arrive)).toBeTruthy()
  expect(m.outcome).toBe('loss')
  expect(g.settleBattle(m.end)).toBeTruthy()
  expect(s.wallet.troops).toBe(6600+m.player)
  expect(m.loot).toEqual({})
})
it('刷新后续战，重复军令和多次换位无效，战报与各兵种归营守恒',()=>{
  const g=game()
  g.marchGrid('chiying','wedge',army,team,null,now)
  const first=g.state.mission,cmd=command(first)
  expect(g.issueGrid(cmd,first.arrive)).toBeTruthy()
  const h=openGame(g.state),m=h.state.mission
  expect(h.issueGrid(cmd,m.arrive)).toBe('')
  const q=command(m)
  expect(h.issueGrid({...q,slots:q.slots.slice(1).concat(q.slots[0])},m.arrive)).toBe('')
  expect(h.issueGrid(finish(m),m.arrive+1)).toBeTruthy()
  expect(m.outcome).toBe('win')
  expect(m.rounds[1].water).toMatchObject({label:'回马再袭',met:true})
  expect(h.settleBattle(m.end-1)).toBe('')
  h.settleBattle(m.end)
  const saved=JSON.stringify(h.state)
  expect(h.settleBattle(m.end+10000)).toBe('')
  expect(JSON.stringify(h.state)).toBe(saved)
  const log=campaignTrace(JSON.parse(saved).reports[0].grid)
  for(const side of [0,1]){
    const loss=log.flatMap(f=>f.fx).filter(x=>Math.floor(x.t/7)===side).reduce((n,x)=>n+x.loss,0)
    expect(loss+G.total(log.at(-1).snap,side)).toBe(side?m.opponent.troops:m.count)
  }
  expect(fieldArmy(log.at(-1).snap,0)).toEqual(h.state.units)
  expect(m.loot.elite).toEqual(1)
  expect(m.awards.map(a=>a.xp)).toEqual([34,17,17])
  h.state.units={...army};h.state.wallet.troops=7200
  h.marchGrid('chiying','wedge',army,team,null,m.end+1)
  const retry=h.state.mission
  h.settleBattle(retry.end+1)
  expect(retry.outcome).toBe('win')
  expect(retry.loot.elite).toBeUndefined()
})
it('精英第 2 轮骑袭、火攻与半伤按实际兵力判定，地形与截令生效',()=>{
  const plan=(id,roster,turn,order=null)=>{
    const g=game()
    g.marchGrid(id,'wedge',roster,team,order,now)
    const s=g.state.mission.grid.opening;s.round=turn
    return fieldRound(s)
  }
  const few={spear:100,bow:100,horse:900,engineer:900}
  expect(plan('chiying',few,1).event).toBeUndefined()
  expect(plan('chiying',few,2).event.percent).toBe(40)
  expect(plan('huochuan',few,2).event.percent).toBe(20)
  expect(plan('huochuan',{...few,engineer:0},2).event.percent).toBe(40)
  expect(plan('huochuan',{...few,bow:1000},2).event.percent).toBe(0)
  expect(plan('sanying',few,3,'wall').event.met).toBe(true)
  expect(plan('qishan-quarry',few,1).multipliers[0].horse.tags.join()).toContain('栈道·骑兵-25%')
})
it('超时托管、据点占领、战役解锁与旧战报共存',()=>{
  const g=game(),s=g.state
  s.reports.push(initBattle(false).create(8,'wedge','bandits',now,()=>.5))
  const old=JSON.stringify(s.reports[0])
  for(const [i,id] of ['chengdu-fields','hanzhong-woods','jiange'].entries()){
    s.units={...army};s.wallet.troops=7200
    g.marchGrid(id,'crane',army,team,null,now+(i+1)*400000)
    const m=s.mission
    expect(g.settleBattle(m.battleEnd)).toBe('')
    expect(m.grid.timeout).toBe(true)
    expect(g.settleBattle(m.end)).toBeTruthy()
    expect(s.mission).toBeNull()
  }
  expect(s.campaign.jiange).toBe(true)
  expect(s.territory['chengdu-fields']).toBeTruthy()
  expect(JSON.stringify(s.reports[3])).toEqual(old)
})
it('本地启动云端 API，跨请求恢复回合，重试不会重复发奖',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sg-grid-trial-'))
  const old=process.env.SANGUO_TRIAL_DIR
  process.env.SANGUO_TRIAL_DIR=dir
  const require=createRequire(import.meta.url),api=require.resolve('../deploy/trial.cjs')
  delete require.cache[api]
  const server=createServer(require(api).trial)
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  let cookie='',revision=0,time=now
  const clock=vi.spyOn(Date,'now').mockImplementation(()=>time)
  const send=async(op,args=[],id=randomUUID())=>{
    const res=await fetch('http://127.0.0.1:'+(server.address() as any).port,{method:'POST',headers:{cookie,'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify({op,args,id,revision})})
    cookie=res.headers.get('set-cookie')?.split(';')[0]||cookie
    expect(res.status).toBe(200)
    const data=await res.json();revision=data.revision;return data.state
  }
  try{
    await send('start')
    const file=join(dir,readdirSync(dir).find(k=>k.endsWith('.json'))!)
    const record=JSON.parse(readFileSync(file,'utf8'));seed(record.state);record.state.campaign.hefei=true;writeFileSync(file,JSON.stringify(record))
    const m=(await send('marchGrid',['chiying','wedge',army,team,null])).mission
    const cmd=command(m),id=randomUUID()
    expect((await send('issueGrid',[cmd])).mission.rounds).toHaveLength(0)
    time=m.arrive
    await send('issueGrid',[cmd],id)
    const saved=(await send('issueGrid',[cmd],id)).mission
    expect(saved.rounds).toHaveLength(1)
    expect((await send('start')).mission.grid).toEqual(saved.grid)
    const end=(await send('issueGrid',[finish(saved)])).mission.end
    time=end+1
    const final=await send('sync')
    expect(final.reports).toHaveLength(1)
    expect(final.reports[0].awards).toHaveLength(3)
    expect((await send('sync')).wallet).toEqual(final.wallet)
    const stage='weekly-fire'
    const started=await send('weeklyGrid',[weeklyStart(time),stage,'wedge',{spear:14,horse:12,engineer:6,bow:16},team])
    const weekly=started.eastWeekly.battle
    const turnId=randomUUID(),turn=command(weekly)
    await send('weeklyOrder',[turn],turnId)
    await send('weeklyOrder',[turn],turnId)
    const live=(await send('start')).eastWeekly.battle
    expect(live.rounds).toHaveLength(1)
    const endId=randomUUID()
    await send('weeklyOrder',[finish(live)],endId)
    const scored=await send('weeklyOrder',[finish(live)],endId)
    expect(scored.eastWeekly.stages[stage].attempts).toBe(1)
    expect(scored.eastWeekly.stages[stage].last.grid.frames.length).toBeGreaterThan(1)
    expect(scored.wallet.elite).toBe(final.wallet.elite+1)
    expect(scored.wallet.troops).toBe(final.wallet.troops)
    expect(scored.reports).toEqual(final.reports)
    const entry=['bell','square',{spear:22,horse:6,engineer:8,bow:12},team]
    const active=(await send('startJourney',entry)).journey.active
    const act={...command(active),serial:active.journey.serial}
    await send('journeyOrder',[act])
    const rejoined=(await send('start')).journey.active
    expect(rejoined.rounds).toHaveLength(1)
    const idempotent=randomUUID(),complete={...finish(rejoined),serial:rejoined.journey.serial}
    await send('journeyOrder',[complete],idempotent)
    await send('journeyOrder',[complete],idempotent)
    const claimed=await send('journeyOrder',[complete])
    expect(claimed.wallet.elite).toBe(scored.wallet.elite+1)
    expect(claimed.heroProgress[9].xp).toBe(scored.heroProgress[9].xp+20)
    expect(claimed.wallet.troops).toBe(scored.wallet.troops)
    expect(claimed.eastWeekly).toEqual(scored.eastWeekly)
    await send('wearRelic',[9,'bell'])
    await send('wearRelic',[1,'peak'])
    expect((await send('start')).journey.wear).toEqual({9:'bell'})
    const replay=(await send('startJourney',entry)).journey.active
    expect(replay.grid.opening.units[0].relic.name).toBe('铜雀铃')
    expect((await send('journeyOrder',[complete])).journey.active.rounds).toHaveLength(0)
  }finally{
    clock.mockRestore()
    await new Promise<void>(resolve=>server.close(()=>resolve()))
    rmSync(dir,{recursive:true,force:true})
    if(old===undefined)delete process.env.SANGUO_TRIAL_DIR;else process.env.SANGUO_TRIAL_DIR=old
  }
})
