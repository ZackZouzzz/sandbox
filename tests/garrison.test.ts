import {describe,it,expect} from 'vitest'
import {initBattle} from '../src/core/battle.js'
import {initGame} from '../src/core/game.js'
import {tacticFor,tacticAt} from '../src/core/systems/garrison'
initBattle()
const b=(globalThis as any).SanguoBattle
const units=(spear=0,horse=0,engineer=0,bow=0)=>({spear,horse,engineer,bow})
const roll=()=>0.52
describe('守军情报和回放',()=>{
  it('九处资源地和两座蜀道营寨的敌编与预告一致，守军效果可逐击对照，旧回放只用原伤亡',()=>{
    const sites=Object.entries(b.targets).filter(([,t]:any)=>t.terrain)
    expect(sites.filter(([,t]:any)=>t.yield)).toHaveLength(9)
    expect(sites).toHaveLength(11)
    for(const [id,target] of sites as [string,any][]){
      const tactic=tacticFor(target.terrain)!
      const t=b.defendingArmy(target)
      expect(b.total(t)).toBe(target.troops)
      for(const blocked of [true,false]){
        const army={...units(),[blocked?tactic.counter:'bow']:18}
        const fight=(terrain:any)=>b.create(18,'crane',id,10,roll,0,army,[],null,{...target,terrain,defenders:t})
        const report=fight(target.terrain),base=fight(undefined)
        const first=report.rounds[0],effect=first.tactic
        expect(effect.blocked).toBe(blocked)
        const loss=tactic.side==='ally'?'enemiesLost':'playersLost'
        expect(first[loss]-base.rounds[0][loss]).toBe(effect.difference)
        expect(report.enemyArmy).toEqual(t)
        for(const [i,round] of report.rounds.entries()){
          if(i>=tactic.turns)expect(round.tactic).toBeUndefined()
          else expect(round.tactic.total).toBe(i?report.rounds[i-1].player:18)
        }
        expect(b.battleTimeline(JSON.parse(JSON.stringify(report)))).toEqual(b.battleTimeline(report))
        expect(b.battleTimeline(base).some((f:any)=>f.tactic)).toBe(false)
      }
    }
    expect(tacticAt('wood',2,units(8,4))?.blocked).toBe(true)
    expect(tacticAt('wood',2,units(9,3))?.blocked).toBe(false)
  })
  it.each([7,8])('短岭 %i 骑 / 16 人只在回营后触发相应部署，刷新与其他战斗不改变它',(horse)=>{
    let raw:string|null=null
    const io={read:()=>raw,write:(v:string)=>{raw=v}}
    const g=initGame(io,false),s=g.state
    s.levels.town=2;s.territory['hanzhong-woods']=1;s.wallet.food=200;s.units=units(4000,4000);s.wallet.troops=8000;s.owned=[1,2,3];g.saveExpeditionTeam(0,s.owned)
    g.startConvoy('ridge','wedge',1600,1,roll,units(1600-horse*100,horse*100),s.owned)
    const m=s.mission
    expect(g.scoutRoute('ridge').formation).toBe('wedge')
    const loaded=initGame(io,false);loaded.settleBattle(m.end)
    const formation=horse===8?'square':'wedge'
    expect(loaded.scoutRoute('ridge').formation).toBe(formation)
    const snapshot=JSON.stringify(loaded.state.reports[0])
    loaded.marchGrid('chengdu-fields','wedge',units(800),s.owned,null,m.end+1)
    loaded.settleBattle(loaded.state.mission.end)
    expect(loaded.scoutRoute('ridge').formation).toBe(formation)
    loaded.startConvoy('ridge','crane',1600,m.end+500000,roll,units(1600),s.owned)
    const next=loaded.state.mission
    if(horse===8)expect(next.enemyArmy).toEqual(units(700,100,200,200))
    expect(b.reportTarget(next).formation).toBe(formation)
    expect(JSON.stringify(loaded.state.reports[1])).toBe(snapshot)
    loaded.settleBattle(next.end)
    expect(loaded.scoutRoute('ridge').formation).toBe('wedge')
    const old=JSON.parse(raw!);delete old.ridgeCavalry;old.reports=[m]
    const migrated=initGame({read:()=>JSON.stringify(old),write:()=>{}},false)
    expect(migrated.scoutRoute('ridge').formation).toBe(formation)
  })
})
