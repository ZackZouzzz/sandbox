import {expect,it} from 'vitest'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {createLineupComparison} from '../src/core/systems/lineup-comparison'
import {freight,convoySite} from '../src/core/systems/convoy'

initBattle()
const b=(globalThis as any).SanguoBattle
const fixture=()=>{
  const g=initGame({read:()=>null,write:()=>{}},false)
  Object.assign(g.state.units,{spear:18,horse:6,engineer:10,bow:14})
  g.state.wallet.troops=48;g.state.owned=[1,2,4];g.state.campaign.hefei=true
  return g
}
const draft={army:{spear:18,horse:4,engineer:0,bow:0},formation:'wedge',team:[1]}
it('同组随机数与真实出征共用伤亡、战法、武将和逐击记录',()=>{
  const g=fixture(),c=createLineupComparison(b),id='river-skiffs'
  const e={id,target:b.targets[id],bonus:.05,pact:g.regionalPact('east')}
  c.begin(id,draft)
  const snapshot=JSON.stringify(g.state)
  const first=c.review(g,e,draft)
  expect(first.rows[0].middle).toBe(first.rows[1].middle)
  const other=c.choose(1,draft);other.army={spear:10,horse:0,engineer:0,bow:12};other.formation='crane';other.team=[2,4]
  const {rows,verdict}=c.review(g,e,other)
  expect(rows[1].wins+rows[1].draws).toBeLessThanOrEqual(7)
  expect(rows[1].min).toBeLessThanOrEqual(rows[1].middle);expect(rows[1].max).toBeGreaterThanOrEqual(rows[1].middle)
  expect(rows[0].report.rounds[0].water.met).toBe(false);expect(rows[1].report.rounds[0].water.met).toBe(true)
  expect(verdict).toContain('损兵中位数')
  expect(c.choose(0,other)).toEqual(draft);expect(c.choose(1,draft)).toEqual(other)
  c.fold();expect(c.key).toBeNull();c.begin(id,other);expect(c.slot).toBe(1);expect(c.choose(0,other)).toEqual(draft)
  expect(JSON.stringify(g.state)).toBe(snapshot)
  let seed=937
  const random=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296
  g.deploy(id,other.formation,22,Date.now(),random,other.army,other.team)
  expect(g.state.mission.rounds).toEqual(rows[1].report.rounds)
  expect(g.state.mission.outcome).toBe(rows[1].report.outcome)
  expect(b.battleTimeline(g.state.mission)).toEqual(b.battleTimeline(rows[1].report))
})
it('护运使用所选路线与兵数限制，库存变化会重新校验',()=>{
  const g=fixture(),c=createLineupComparison(b)
  const e={id:convoySite,target:g.scoutRoute('ridge'),bonus:.05,pact:null,min:freight.min,max:freight.max}
  c.begin('ridge',draft)
  expect(c.review(g,e,draft).rows[0].error).toContain('护运')
  const valid={...draft,army:{spear:8,horse:4,engineer:0,bow:0}}
  const trial=c.review(g,e,valid).rows[0].report
  expect(b.reportTarget(trial).name).toBe(e.target.name);expect(trial.opponent.name).toBe(e.target.enemy)
  g.state.units.spear=7
  expect(c.review(g,e,valid).rows[0].error).toContain('库存')
})

