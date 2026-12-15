import {initBattle} from '../src/core/battle'
import {it,expect} from 'vitest'
import {openGame,command} from '../src/core/server-game'
import {gridAdvice,weeklyStart,weeklyEvidence,weeklyDelta,weeklyTactic} from '../src/core/systems/east-weekly'

const now=Date.parse('2026-12-05T12:00:00Z'),week=weeklyStart(now)
const baseline={spear:18,horse:10,engineer:10,bow:10},team=[0,1,2]
const fire={spear:14,horse:12,engineer:6,bow:16}
const cables={spear:17,horse:6,engineer:17,bow:8}
const landing={spear:27,horse:5,engineer:6,bow:10}
const loss=(r:any)=>r.count-r.player

it('合肥后依次开放三关，真实减伤、同敌复战、每周奖励不重发',()=>{
  let g=openGame(null)
  g.state.owned=[0,1,2,3,4,5,6,7]
  const play=(id:string,formation:string,army:object,t=now,start=week,squad=team)=>{
    const result=g.weeklyGrid(start,id,formation,army,squad,t)
    const m=g.eastWeek(t).battle
    return m?g.weeklyOrder({start:t,round:1,finish:true},t):result
  }
  expect(play('weekly-fire','wedge',fire)).toContain('核对')
  g.state.campaign.hefei=true
  expect(play('weekly-cables','crane',cables)).toContain('核对')
  expect(play('weekly-fire','wedge',fire,now,week,[0])).toContain('核对')
  const {elite,wood,troops}=g.state.wallet
  play('weekly-fire','square',baseline)
  let row=g.eastWeek(now).stages['weekly-fire']
  expect(weeklyEvidence(row.first).join('')).toContain('敌军增伤')
  for(const option of Array.from(gridAdvice(g,initBattle(true),g.eastWeek(now).entries[0],row.first)).filter((o:any)=>o?.saved)){
    play('weekly-fire',option.formation,option.army,now,week,option.team)
    row=g.eastWeek(now).stages['weekly-fire']
    expect(loss(row.first)-loss(row.last)).toBe(option.saved)
    expect(weeklyDelta(row)).toContain('少损 '+option.saved)
  }
  play('weekly-fire','wedge',fire)
  row=g.eastWeek(now).stages['weekly-fire']
  expect(row.last.outcome).toBe('win')
  expect(weeklyEvidence(row.last).join('')).toContain('已反制')
  expect(row.last.enemyArmy).toEqual(row.first.enemyArmy)
  expect(loss(row.last)).toBeLessThan(loss(row.first))
  play('weekly-cables','crane',cables);play('weekly-landing','square',landing)
  let result=g.eastWeek(now)
  expect(result.cleared).toBe(3)
  expect(weeklyEvidence(result.stages['weekly-cables'].last).join('')).toContain('存活工兵')
  expect(weeklyEvidence(result.stages['weekly-landing'].last)).toHaveLength(2)
  expect(g.state.wallet).toMatchObject({elite:elite+5,wood:wood+180,troops})
  g=openGame(g.state)
  play('weekly-landing','square',landing)
  expect(g.state.wallet.elite).toBe(elite+5)
  expect(g.eastWeek(now).stages['weekly-landing'].attempts).toBe(2)
  expect(g.eastWeek(result.ends-1).cleared).toBe(3)
  expect(g.eastWeek(result.ends).cleared).toBe(0)
  expect(play('weekly-fire','wedge',fire,result.ends)).toContain('轮换')
  expect(play('weekly-fire','wedge',fire,result.ends,result.ends)).toContain('精英券 +1')
  expect(g.state.wallet.elite).toBe(elite+6)
})
it('火船使用出发数、断缆使用存活数、抢滩同时检查阵型和前排',()=>{
  expect(weeklyTactic('weekly-fire',2,fire,baseline,'wedge')?.met).toBe(true)
  expect(weeklyTactic('weekly-cables',2,cables,{...cables,engineer:7},'crane')?.met).toBe(false)
  expect(weeklyTactic('weekly-landing',1,landing,landing,'crane')?.met).toBe(false)
  expect(weeklyTactic('weekly-landing',2,landing,{...landing,spear:11},'square')?.met).toBe(false)
})

