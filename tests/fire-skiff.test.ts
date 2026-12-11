import {expect,it} from 'vitest'
import {openGame} from '../src/core/server-game'
import {createRematch,chargeFrame,specialRound,redLosses} from '../src/core/systems/rematch'
import {fireSkiffScene,sampleTrack} from '../src/battlefield/fire-skiff'

it('同一横江守军、掷骰和投入复打三条火船轨迹',()=>{
  openGame(null);const b=(globalThis as any).SanguoBattle
  const lab=createRematch(b,null,'huochuan'),a=lab.a
  expect(lab.fight().rounds).toEqual(a.rounds)
  for(const [preset,bonus] of [['none',40],['cable',20],['volley',0]] as const){
    if(preset!=='none')lab.change('preset',preset)
    const r=lab.fight(),round=specialRound(r),frame=b.battleTimeline(r)[chargeFrame(b,r)],s=fireSkiffScene(r,frame)
    expect(round.water.percent).toBe(bonus)
    expect([r.count,r.enemyArmy,r.opponent,r.team,r.retry.rolls.slice(0,8)]).toEqual([a.count,a.enemyArmy,a.opponent,a.team,a.retry.rolls.slice(0,8)])
    expect(s.loss).toBe(round.playersLost)
    const hull=s.tracks.find((t:any)=>t.art==='fire-skiff')
    expect(sampleTrack(hull.keys,0)[1]).toBeLessThan(sampleTrack(hull.keys,.5)[1])
    if(preset==='volley')expect(s.tracks.some((t:any)=>t.art==='ally-bow-poses')).toBe(true)
    if(preset==='cable')expect(s.tracks.filter((t:any)=>t.color==='#e4ba78'&&t.from===.5)).toHaveLength(2)
    console.log(preset,r.army,redLosses(a,r))
  }
  expect(lab.samples).toHaveLength(3)
  const old={...a};delete old.retry
  const legacy=createRematch(b,old)
  expect(legacy.note).toContain('复算');expect(legacy.fight().rounds).toEqual(legacy.a.rounds)
  const quick=b.create(800,'square','huochuan',100,()=>.4,0,b.spearRoster(800))
  expect(chargeFrame(b,quick)).toBe(-1)
})
