import {expect,it} from 'vitest'
import {openGame} from '../src/core/server-game'
import {createRematch,chargeFrame,chargeResult} from '../src/core/systems/rematch'
import {redCharge} from '../src/battlefield/red-charge'

it('以同一守军与原始掷骰复打，换编制只改变试算',()=>{
  openGame(null);const b=(globalThis as any).SanguoBattle
  const demo=createRematch(b,null)
  const a=demo.a
  expect(demo.fight().rounds).toEqual(a.rounds)
  demo.change('donor','bow');demo.change('transfer','spear');demo.change('transfer','spear')
  const alt=demo.fight()
  for(const r of [a,alt]){
    const e=b.battleTimeline(r)[chargeFrame(b,r)]
    expect(redCharge(r,e).cast.some((u:any)=>u.type==='horse')).toBe(true)
    console.log(r.formation,r.count-r.player,chargeResult(r))
  }
  expect(alt.enemyArmy).toEqual(a.enemyArmy)
  expect(alt.rounds[1].water.met).toBe(true);expect(a.rounds[1].water.met).toBe(false)
  expect(alt.count).toBe(a.count);expect(alt.count-alt.player).toBeLessThan(a.count-a.player)
  const historical=b.create(a.count,'wedge','chiying',120,()=>.123,.22,a.army,[],{guard:.1},b.targets.chiying)
  const frozen=JSON.stringify(historical)
  const lab=createRematch(b,JSON.parse(frozen));expect(lab.fight().rounds).toEqual(historical.rounds)
  lab.change('formation','square');expect(lab.fight().formation).toBe('square')
  expect(JSON.stringify(historical)).toBe(frozen)
  const old={...historical};delete old.retry
  expect(createRematch(b,old).note).toContain('复算')
  const quick=b.create(600,'square','chiying',0,()=>.2,0,b.spearRoster(600))
  expect(chargeFrame(b,quick)).toBe(-1)
})
