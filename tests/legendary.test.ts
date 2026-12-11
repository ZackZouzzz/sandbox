import {describe,expect,it} from 'vitest'
import officers from '../src/data/officers.json'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {resolveRound} from '../src/core/systems/formation'

initBattle()
const b=(globalThis as any).SanguoBattle
const mixed={horse:55,spear:25,bow:10,engineer:10}
function officer(key:string){
  const h=officers.find(h=>h.asset===key)!
  return {...h,skills:[h.skills[2]]}
}
function fight(allies:string[],foes:string[],formation='wedge',enemyFormation='crane',roll=.36){
  const target={...b.targets.bandits,formation:enemyFormation,troops:100,defenders:mixed,opposition:foes.map(officer)}
  return b.create(100,formation,'bandits',1000,()=>roll,0,mixed,allies.map(officer),null,target)
}
describe('名将战法',()=>{
  it('五级解锁，已有武将、抽卡名册和技能位沿用原数据',()=>{
    const g=initGame({read:()=>null,write:()=>{}},false)
    const legendaries=officers.filter(h=>h.grade==='名将')
    expect(legendaries).toHaveLength(5)
    for(const h of legendaries){
      const id=officers.indexOf(h)
      g.state.owned=[id];g.state.heroProgress[id]={level:4,stars:1,weapon:1,skill:1,xp:0}
      expect(g.commandProfile(id).skills).toHaveLength(2)
      g.state.heroProgress[id].level=5
      expect(g.commandProfile(id).skills[2]).toMatchObject({name:h.skills[2].name,ultimate:h.asset})
    }
  })
  it('八阵应变在敌方或己方生效，只取消触发回合的敌方克阵加成',()=>{
    const plain=fight([],[],'wedge','square')
    const withZhuge=fight(['zhuge-liang'],[],'wedge','square')
    const round=withZhuge.rounds[0]
    expect(round.playersLost).toBeLessThan(plain.rounds[0].playersLost)
    // Same enemy army with a neutral formation incurs no 1.35x advantage.
    const neutral=fight([],[],'wedge','wedge')
    expect(round.playersLost).toBeCloseTo(neutral.rounds[0].playersLost*.84,0)
    expect(round.effects[0].detail).toContain('抵消')
    expect(withZhuge.rounds.flatMap((r:any)=>r.effects).filter((e:any)=>e.ultimate)).toHaveLength(1)
    expect(fight(['zhuge-liang'],[]).rounds[0].effects).toHaveLength(0)
    const defender=fight([],['zhuge-liang'])
    expect(defender.rounds[0].enemiesLost).toBeLessThan(fight([],[]).rounds[0].enemiesLost)
    expect(defender.rounds[0].effects[0].side).toBe('enemy')
  })
  it('吕布进入真实暴击判定；白马斩将优先封住对手的暴击',()=>{
    const allyCrit=(r:any)=>r.rounds[0].hits.find((h:any)=>h.side==='ally').critical
    expect(allyCrit(fight([],[]))).toBe(false)
    expect(allyCrit(fight(['lu-bu'],[]))).toBe(true)
    expect(allyCrit(fight(['lu-bu'],[],'wedge','crane',.50))).toBe(false)
    expect(allyCrit(fight(['lu-bu'],['guan-yu'],'wedge','square'))).toBe(false)
    expect(fight(['guan-yu'],[],'wedge','crane',0).rounds[0].hits[1].critical).toBe(false)
  })
  it('断粮和余火在下一回合发生，各有独立战报；工兵灭尽后余火失效',()=>{
    for(const [id,follow] of [['cao-cao','粮道已断'],['zhou-yu','余火蔓营']]){
      const report=fight([id],[])
      const all=report.rounds.flatMap((r:any)=>r.effects)
      expect(all.filter((e:any)=>e.ultimate===id)).toHaveLength(1)
      expect(all.filter((e:any)=>e.name===follow)).toHaveLength(1)
      expect(report.rounds[1].effects.find((e:any)=>e.name===follow)?.ultimate).toBeUndefined()
      expect(b.battleTimeline(JSON.parse(JSON.stringify(report)))).toEqual(b.battleTimeline(report))
      const previous=report.rounds[0].effects
      const c={turn:2,army:{...mixed,engineer:0},enemy:mixed,start:100,formation:'wedge',siege:false,edge:true,countered:false}
      const followRound=resolveRound([officer(id)],c,new Set([officer(id).skills[0].name]),0,previous)
      if(id==='zhou-yu')expect(followRound.events).toEqual([])
      else expect(followRound.bonuses.guard).toBe(.18)
    }
  })
})

