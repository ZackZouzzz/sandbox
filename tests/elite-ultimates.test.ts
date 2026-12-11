import {it,expect} from 'vitest'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {resolveRound} from '../src/core/systems/formation'

it('七项专属的等级、增益、一次性施放和战报标识来自同一条规则',()=>{
  initBattle()
  const game=initGame({read:()=>null,write:()=>{}},false)
  const battle=(globalThis as any).SanguoBattle
  const army={spear:12,horse:10,bow:10,engineer:8}
  const enemy={spear:21,horse:10,bow:11,engineer:8}
  const keys=new Set()
  for(const [i,hero] of game.heroes.entries()){
    const move=hero.skills[2]
    if(hero.grade==='常备')expect(move.ultimate).toBeUndefined()
    if(hero.grade!=='精英')continue
    keys.add(move.ultimate)
    game.state.owned=[i]
    game.state.heroProgress[i]={level:4,stars:1,skill:1,weapon:1,xp:0}
    expect(game.commandProfile(i).skills.some((s:any)=>s.ultimate)).toBe(false)
    game.state.heroProgress[i].level=5
    const h=game.commandProfile(i),used=new Set<string>()
    const c={army,enemy,formation:'wedge',siege:false,start:40,edge:false,countered:false,turn:1}
    const isolated={...h,skills:[h.skills[2]]}
    for(const turn of [1,2]){
      const result=resolveRound([isolated],{...c,turn},used)
      if(!result.events.length)continue
      expect(result.events[0]).toMatchObject({ultimate:hero.asset,caster:hero.name,name:move.name})
      const baseline=resolveRound([{...h,skills:[]}],{...c,turn},new Set())
      for(const target of move.targets)expect(result.bonuses[target]-baseline.bonuses[target]).toBeCloseTo(h.skills[2].amount/100)
    }
    expect(used.has(move.name)).toBe(true)
    expect(resolveRound([isolated],{...c,turn:2},used).events).toEqual([])
    const target={...battle.targets.bandits,troops:50,defenders:enemy}
    const report=battle.create(40,'wedge','bandits',100,()=>.65,0,army,[h],null,target)
    const replay=(r:any)=>battle.battleTimeline(r).filter((f:any)=>f.ultimate)
    expect(replay(report).map((f:any)=>f.ultimate)).toEqual([hero.asset])
    const old=JSON.parse(JSON.stringify(report))
    expect(replay(old)).toEqual(replay(report))
    for(const round of old.rounds)for(const effect of round.effects)delete effect.ultimate
    expect(replay(old)).toEqual([])
  }
  expect(keys.size).toBe(7)
})

