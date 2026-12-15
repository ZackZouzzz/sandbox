import {expect,it} from 'vitest'
import {openGame,command} from '../src/core/server-game'
import {preparationStatus,preparationMode} from '../src/core/systems/preparation'

const weights={spear:26,horse:24,engineer:16,bow:34}
const b=(globalThis as any).SanguoBattle

it('使用现有武将、阵型、真实库存，并在补齐入伍后单次确认',()=>{
  let g=openGame(null)
  g.state.owned=[1,2,3];g.saveExpeditionTeam(0,g.state.owned);g.state.levels.town=3
  g.savePreparation('square',weights,[4,5])
  const d=g.state.preparation
  expect(d).toMatchObject({team:[1,2,3],formation:'square',target:'huochuan',army:{spear:780,horse:720,engineer:480,bow:1020}})
  g.state.units={...d.army,bow:1018};Object.assign(g.state.wallet,{troops:2998,food:2000,wood:2000})
  const now=Date.now(),call=(op:string,args:any[],t=now)=>command(g,op,args,()=>.3,t)
  expect(call('confirmPreparation',[d.id])).toBe('')
  expect(call('trainPreparation',[d.id,'bow'])).toBeTruthy()
  expect(call('trainPreparation',[d.id,'bow'])).toBe('')
  const end=g.state.jobs.camp.end
  expect(g.state.jobs.camp.amount).toBe(2)
  g=openGame(g.state)
  expect(g.state.preparation).toEqual(d)
  expect(call('collectPreparation',[d.id,end],end-1)).toBe('')
  expect(call('collectPreparation',[d.id,end],end)).toBeTruthy()
  expect(call('collectPreparation',[d.id,end],end)).toBe('')
  expect(g.state.mission).toBeNull();expect(g.state.jobs.camp).toBeUndefined()
  expect(call('confirmPreparation',[d.id],end)).toBeTruthy()
  expect(call('confirmPreparation',[d.id],end)).toBe('')
  expect(g.state.mission).toMatchObject({targetId:'huochuan',count:3000,army:d.army,formation:'square'})
  g.settleBattle(g.state.mission.end+1);g.settleBattle(end+999999)
  expect(g.state.reports).toHaveLength(1)
})
it('驻军上限、无将守备、战报武将优先及高等级补位',()=>{
  const g=openGame(null)
  g.savePreparation('wedge',weights,[])
  expect(b.total(g.state.preparation.army)).toBe(1000)
  g.state.owned=[1,2,3,4];g.state.heroProgress[2]={level:6};g.state.heroProgress[4]={level:4}
  g.savePreparation('wedge',weights,[3,15,3]);const d=g.state.preparation
  expect(d.team).toEqual([3,2,4]);expect(b.total(d.army)).toBe(g.troopCap())
  expect(b.total(d.army)).toBeLessThan(g.commandLimit(d.team))
})
it('重配必须保住断缆门槛，旧草案不能派兵，已有部队时保留草案',()=>{
  const g=openGame(null)
  g.state.owned=[1,2,3];g.saveExpeditionTeam(0,g.state.owned)
  g.savePreparation('wedge',{spear:32,bow:26,engineer:25,horse:17},[])
  const d=g.state.preparation,id=d.id
  g.state.units={spear:900,engineer:400,horse:0,bow:300};g.state.wallet.troops=1600
  g.adjustPreparation(id,'stock')
  expect(d.army).toEqual(g.state.units);expect(preparationMode(b,d.army)).toBe('cable')
  expect(g.confirmPreparation(id)).toBe('')
  g.state.hunt={active:{}};expect(preparationStatus(g,b).ready).toBe(false)
  expect(g.confirmPreparation(d.id)).toBe('');expect(g.state.preparation).toBe(d)
  g.state.hunt.active=null;g.state.units.engineer=0
  const previous=JSON.stringify(d)
  g.adjustPreparation(d.id,'stock');expect(JSON.stringify(d)).toBe(previous)
})
