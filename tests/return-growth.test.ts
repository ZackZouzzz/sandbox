import {expect,it} from 'vitest'
import {openGame} from '../src/core/server-game'
import {returnBrief} from '../src/core/systems/return-brief'
import {latestOfficerBattle,officerAwards} from '../src/core/systems/officer-ledger'

it('换设备按真实军情优先继续，回营后回到已有战报',()=>{
  const g=openGame(null),s=g.state,b=(globalThis as any).SanguoBattle,now=1700000000000
  const m={targetId:'chaisang-woods',arrive:now+1000,battleEnd:now+2000,outcome:'win'}
  expect(returnBrief(s,b,now)).toBeNull()
  s.reports=[m];expect(returnBrief(s,b,now)).toMatchObject({kind:'report',detail:'柴桑林地 · 胜利'})
  s.jobs.camp={unit:'spear',amount:8,end:now}
  expect(returnBrief(s,b,now)).toMatchObject({kind:'camp',detail:'长矛兵 × 8 · 征毕待入伍'})
  s.preparation={id:1};expect(returnBrief(s,b,now)?.kind).toBe('preparation')
  s.hunt={active:{id:'m1'}};expect(returnBrief(s,b,now)?.kind).toBe('hunt')
  s.mission=m
  expect(returnBrief(s,b,now)?.detail).toContain('行军中')
  expect(returnBrief(s,b,m.arrive)?.detail).toContain('交战中')
  expect(returnBrief(s,b,m.battleEnd)?.detail).toContain('回营中')
})
it('战报战功和实际技能只归给我方参战者，晋级后按新等级显示主副将容量',()=>{
  const g=openGame(null),id=1,h=g.heroes[id]
  g.state.owned=[id];g.state.heroProgress[id]={level:1,xp:25}
  const cast={name:'实录技能',caster:h.name,asset:h.asset}
  const m={awards:[{index:id,name:h.name,xp:25}],rounds:[{effects:[{...cast,name:'敌将同名技',side:'enemy'}]},{effects:[cast]}]}
  expect(latestOfficerBattle([m],id,h)).toMatchObject({xp:25,skills:[{round:2,name:'实录技能'}]})
  expect(officerAwards({commander:{index:id,name:h.name},xp:5})).toEqual([{index:id,name:h.name,xp:5}])
  expect(officerAwards({commander:{name:h.name}})).toEqual([])
  expect(g.officerGrowth(id)).toMatchObject({ready:true,threshold:20,xp:25})
  expect(g.develop(id,'level')).toContain('2 级')
  expect(g.officerGrowth(id)).toMatchObject({ready:false,threshold:40,xp:5})
  expect(g.commandLimit([id])).toBe(1500)
  expect(g.officerGrowth(id).capacity).toContain('1500 → 2000')
  g.state.heroProgress[id].level=10
  expect(g.officerGrowth(id)).toMatchObject({ready:false,threshold:0,unlock:'已习得全部等级技能'})
})
