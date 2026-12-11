import {expect,it} from 'vitest'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {createPractice,practiceReview,practiceAnalysis,trialOfficers} from '../src/core/systems/practice'

initBattle()
const battle=(globalThis as any).SanguoBattle
it('空档借将三人，连续调兵换阵与回看均不触碰真实进度',()=>{
  let saved=''
  const game=initGame({read:()=>saved||null,write:(v:string)=>{saved=v}},false)
  const frozen=JSON.stringify(game.state),disk=saved
  const p=createPractice(battle),a=p.fight()!
  expect(game.state.owned).toHaveLength(0)
  expect(a.team.map((h:any)=>h.level)).toEqual([5,5,5])
  expect(practiceReview(battle,a).every((x:any)=>x.index>0)).toBe(true)
  expect(practiceReview(battle,a)[2].detail).toContain('余火蔓营')
  expect(p.fight()!.rounds).toEqual(a.rounds)
  p.change('slot',0);p.change('officer','zhou-yu')
  expect(p.draft.team).toEqual(['zhou-yu','lu-su','guan-yu'])
  p.change('officer','lu-bu');p.change('formation','square');p.change('side','enemy');p.change('formation','wedge');p.change('side','ally')
  p.change('preset','mounted');p.change('arm','horse',5)
  expect(battle.total(p.draft.army)).toBe(100)
  p.change('arm','horse',-5);p.change('arm','engineer',5)
  const alternate=p.fight()!
  expect(alternate.army.horse).toBe(55)
  expect(alternate.commander.asset).toBe('lu-bu')
  expect(practiceReview(battle,alternate)[0]).toMatchObject({index:-1})
  expect(practiceReview(battle,alternate)[0].detail).toContain('锋矢阵')
  expect(a.army).toEqual({spear:30,bow:25,horse:25,engineer:20})
  expect(battle.battleTimeline(a).filter((f:any)=>f.side==='ally').map((f:any)=>f.ultimate).filter(Boolean)).toHaveLength(3)
  expect(saved).toBe(disk);expect(JSON.stringify(game.state)).toBe(frozen)
})
it('每个名将都有可实测配置，兵力不足时拒绝开战并保留上一场',()=>{
  const p=createPractice(battle)
  p.change('officer','zhuge-liang');p.change('side','enemy');p.change('formation','square');p.change('side','ally')
  const z=p.fight()!
  expect(practiceReview(battle,z)[0].detail).toContain('抵消敌军')
  p.change('officer','lu-bu');p.change('preset','mounted')
  const l=p.fight()!
  expect(practiceReview(battle,l)[0].index).toBeGreaterThan(0)
  for(const k of battle.unitIds)for(let i=0;i<20;i++)p.change('arm',k,-5)
  expect(battle.total(p.draft.army)).toBe(0)
  expect(p.fight()).toBeNull();expect(p.last).toBe(l)
})


it('双方独立选将、配兵、克阵和军团协同；同名施放与续效严格区分敌我',()=>{
  const p=createPractice(battle)
  expect(trialOfficers.filter(h=>h.grade==='精英')).toHaveLength(7)
  const a=p.fight()!
  expect(a.opponent.team.map((h:any)=>h.name)).toEqual(['曹操','张辽','徐晃'])
  expect(a.alliance).toMatchObject({faction:'吴',count:2})
  expect(a.opponent.alliance).toMatchObject({faction:'魏',count:3})
  expect(practiceAnalysis(battle,a,'ally').rounds[0].detail).toContain('协射 · 弓兵攻击 +8%')
  expect(practiceAnalysis(battle,a,'enemy').rounds[0].detail).toContain('军纪 · 全军减伤 +9%')
  p.change('side','enemy');p.change('officer','zhou-yu')
  const mirror=p.fight()!,frames=battle.battleTimeline(mirror)
  for(const side of ['ally','enemy']){
    const line=practiceReview(battle,mirror,side).find((x:any)=>x.title.includes('赤壁纵火'))!
    expect(frames[line.index]).toMatchObject({side,ultimate:'zhou-yu'})
    expect(line.detail).toContain('余火蔓营')
  }
  for(let i=0;i<6;i++)p.change('arm','engineer',-5)
  const partial=p.fight()!
  expect(partial.opponent.troops).toBe(70)
  expect(practiceReview(battle,partial,'enemy')[0].index).toBe(-1)
  expect(practiceReview(battle,partial,'ally')[2].index).toBeGreaterThan(0)
  for(const k of battle.unitIds)for(let i=0;i<20;i++)p.change('arm',k,-5)
  p.change('side','ally');expect(p.ready()).toBe(false)
  expect(p.fight()).toBeNull();expect(p.last).toBe(partial)
})
it('同一次命中分别扣除克阵和兵种增伤，记录真实边际伤亡',()=>{
  const army={horse:0,spear:100,bow:0,engineer:0}
  const foe={spear:0,horse:100,bow:0,engineer:0}
  const target={...battle.targets.bandits,troops:100,formation:'crane',defenders:foe,practice:true}
  const r=battle.create(100,'wedge','practice',0,()=>.5,0,army,[],null,target)
  expect(r.rounds[0].hits[0]).toMatchObject({loss:47,matchup:{edge:true,negated:false,unitExtra:16,formationExtra:12,pairs:[{from:'spear',to:'horse',percent:52}]}})
  expect(r.rounds[0].hits[1].matchup).toMatchObject({edge:false,unitExtra:0,formationExtra:0,pairs:[]})
  const p=createPractice(battle);p.change('side','enemy');p.change('officer','zhuge-liang')
  const counter=p.fight()!
  expect(counter.rounds[0].hits[0].matchup).toMatchObject({negated:true,edge:false,formationExtra:0})
  expect(practiceAnalysis(battle,counter,'ally').rounds[0].detail).toContain('八阵应变抵消')
})
