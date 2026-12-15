import {expect,it} from 'vitest'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {createLineupComparison} from '../src/core/systems/lineup-comparison'
import {freight,convoySite} from '../src/core/systems/convoy'

initBattle()
const b=initBattle(true)
const fixture=()=>{
  const g=initGame({read:()=>null,write:()=>{}},false)
  Object.assign(g.state.units,{spear:1800,horse:600,engineer:1000,bow:1400})
  g.state.wallet.troops=4800;g.state.owned=[1,2,4];g.state.campaign.hefei=true
  return g
}
const draft={army:{spear:1800,horse:400,engineer:0,bow:0},formation:'wedge',team:[1,2,4]}
it('九宫托管与真实出征共用伤亡、战法、武将和逐击记录',()=>{
  const g=fixture(),c=createLineupComparison(b),id='river-skiffs'
  const e={id,target:b.targets[id],bonus:.05,pact:g.regionalPact('east')}
  c.begin(id,draft)
  const snapshot=JSON.stringify(g.state)
  const first=c.review(g,e,draft)
  expect(first.rows[0].middle).toBe(first.rows[1].middle)
  const other=c.choose(1,draft);other.army={spear:1000,horse:0,engineer:0,bow:1200};other.formation='crane';other.team=[2,4,1]
  const {rows,verdict}=c.review(g,e,other)
  expect(rows[1].report.grid.frames.length).toBeGreaterThan(1)
  expect(rows[0].report.rounds[0].water.met).toBe(false);expect(rows[1].report.rounds[0].water.met).toBe(true)
  expect(verdict).toContain('预计损兵')
  expect(c.choose(0,other)).toEqual(draft);expect(c.choose(1,draft)).toEqual(other)
  c.fold();expect(c.key).toBeNull();c.begin(id,other);expect(c.slot).toBe(1);expect(c.choose(0,other)).toEqual(draft)
  expect(JSON.stringify(g.state)).toBe(snapshot)
  g.saveExpeditionTeam(0,other.team)
  g.marchGrid(id,other.formation,other.army,other.team,null,Date.now())
  const m=g.state.mission
  g.issueGrid({start:m.start,round:1,finish:true},m.arrive)
  expect(g.state.mission.rounds).toEqual(rows[1].report.rounds)
  expect(g.state.mission.outcome).toBe(rows[1].report.outcome)
  expect(m.grid.frames).toEqual(rows[1].report.grid.frames)
})
it('护运使用所选路线与兵数限制，库存变化会重新校验',()=>{
  const g=fixture(),c=createLineupComparison(b)
  const e={id:convoySite,target:g.scoutRoute('ridge'),bonus:.05,pact:null,min:g.freight.min,max:g.freight.max}
  c.begin('ridge',draft)
  expect(c.review(g,e,draft).rows[0].error).toContain('护运')
  const valid={...draft,army:{spear:800,horse:400,engineer:0,bow:0}}
  const trial=c.review(g,e,valid).rows[0].report
  expect(b.reportTarget(trial).name).toBe(e.target.name);expect(trial.opponent.name).toBe(e.target.enemy)
  g.state.units.spear=7
  expect(c.review(g,e,valid).rows[0].error).toContain('库存')
})

