import {it,expect} from 'vitest'
import {openGame} from '../src/core/server-game'
import {journeyRoster,recommended} from '../src/core/systems/journey'
import {chapters,tower,story,towerOrder} from '../src/core/systems/journey-data'
import {campaignState,campaignTrace} from '../src/core/systems/grid-campaign'
import {Formation as G} from '../src/core/systems/grid'
const now=1800000000000
const heroes=[9,1,12]
const finish=(m:any)=>({serial:m.journey.serial,start:m.start,round:m.rounds.length+1,finish:true})
function seed(level=5){
  const g=openGame(null)
  g.state.owned=heroes.slice()
  for(const i of heroes)g.state.heroProgress[i]={level}
  return g
}
function challenge(g:any,c:any,ids=journeyRoster(g).slice(0,3),apply=true){
  const {formation,army}=recommended(g,(globalThis as any).SanguoBattle,c,ids)
  expect(g.startJourney(c.id,formation,army,ids,now)).toContain(c.name)
  const m=g.state.journey.active
  if(apply)expect(g.journeyOrder(finish(m),now)).toBeTruthy()
  return m
}
it('援将填空，未拥有的武将不入册、不发经验，借兵和旧战报互不影响',()=>{
  const g=openGame(null),s=g.state
  const old=JSON.stringify([s.owned,s.heroProgress,s.reports,s.units,s.territory,s.levels,s.expeditionTeams])
  const ids=journeyRoster(g),a=recommended(g,(globalThis as any).SanguoBattle,story[0],ids)
  for(const invalid of [[1,2,3],[ids[0],ids[0],ids[2]],[],heroes]){
    expect(g.startJourney('bell',a.formation,a.army,invalid,now)).toBe('')
  }
  expect(g.startJourney('peak',a.formation,a.army,ids,now)).toBe('')
  expect(g.startJourney('bell',a.formation,{...a.army,bow:999},ids,now)).toBe('')
  expect(g.wearRelic(ids[0],'bell')).toBe('')
  const m=challenge(g,story[0])
  expect(m.awards).toEqual([])
  expect(s.wallet.elite).toBe(1)
  expect(JSON.stringify([s.owned,s.heroProgress,s.reports,s.units,s.territory,s.levels,s.expeditionTeams])).toBe(old)
  expect(g.journeyOrder(finish(m),now)).toBe('')
  const again=challenge(g,story[0],ids,false)
  expect(g.journeyOrder({serial:1,start:now,round:1,finish:true},now)).toBe('')
  expect(g.journeyOrder(finish(again),now)).toBeTruthy()
  expect(s.wallet.elite).toBe(1)
  expect(again.journey.first).toBe(false)
})
it('三回主线、九层试炼逐关开放，满塔 12 件宝物和唯一首胜奖励，跨存档保持',()=>{
  let g=seed()
  for(const c of chapters){
    const m=challenge(g,c)
    expect(m.outcome,c.name).toBe('win')
    expect(m.journey.loot.name).toBe(c.loot.name)
    const trace=campaignTrace(m.grid)
    expect(G.total(trace.at(-1).snap,0)).toBe(m.player)
    if(c.foes)expect(m.grid.opening.units.slice(7,10).map((v:any)=>v.key)).toEqual(c.foes)
    if(c.floor)expect(m.rounds[1].water.tower).toBe(true)
    g=openGame(g.state)
  }
  const s=g.state
  expect(s.wallet.elite).toBe(15)
  expect(Object.keys(s.journey.won)).toHaveLength(12)
  const xp=g.heroRecord(9).xp
  challenge(g,tower[8])
  expect(s.wallet.elite).toBe(15)
  expect(g.heroRecord(9).xp).toBe(xp)
  expect(s.reports).toHaveLength(0)
})
it('装备唯一，换人和卸下不改变开战快照，真实伤害与怒气生效',()=>{
  const g=seed(),s=g.state
  expect(g.wearRelic(9,'bell')).toBe('')
  challenge(g,story[0])
  g.wearRelic(9,'bell')
  const m=challenge(g,story[1],heroes,false)
  g.wearRelic(1,'bell')
  expect(g.commandProfile(9).relic).toBeUndefined()
  expect(g.commandProfile(1).relic.name).toBe('铜雀铃')
  expect(m.grid.opening.units[0].relic.name).toBe('铜雀铃')
  const a=campaignState(m.grid),b=structuredClone(a)
  delete b.units[0].relic
  const fire=(state:any)=>G.play(state,{id:0,aim:0,ultimate:false})[1].fx.filter((h:any)=>h.a===0)
  expect(fire(a)[0].reason).toContain('铜雀铃')
  const sum=(state:any)=>fire(state).reduce((n:number,h:any)=>n+h.loss,0)
  expect(sum(a)).toBeGreaterThan(sum(b))
  g.journeyOrder(finish(m),now)
  g.wearRelic(1,null)
  expect(g.commandProfile(1).relic).toBeUndefined()
  expect(g.wearRelic(8,'bridge')).toBe('')
  expect(g.wearRelic(1,'not-an-item')).toBe('')
  s.journey.won.ember=1
  g.wearRelic(9,'ember')
  expect(challenge(g,story[0],heroes).grid.opening.units[0].rage).toBe(100)
  expect(g.heroRecord(9).weapon).toBe(0)
})
it('低战落败可重打，第二轮军令按当时存活部队判定',()=>{
  const g=seed(1)
  const m=challenge(g,story[0])
  const turn=campaignState(m.grid)
  turn.over=false;turn.round=2;turn.field.site.seal='shelter'
  turn.units[0].hp=0
  expect(towerOrder(turn).percent).toBe(40)
  turn.units[0].hp=1
  expect(towerOrder(turn).percent).toBe(0)
  g.state.journey.won.gate=0
  const elite=g.state.wallet.elite
  const failed=challenge(g,tower[8])
  expect(failed.outcome).toBe('loss')
  expect(g.state.journey.won.peak).toBeUndefined()
  expect(g.state.wallet.elite).toBe(elite)
  expect(g.state.journey.active).toBeUndefined()
  challenge(g,tower[8])
})
