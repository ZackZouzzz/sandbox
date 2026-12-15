import {it,expect} from 'vitest'
import {openGame,command} from '../src/core/server-game'
import {crossingBrief,crossingReport,crossingFreight} from '../src/core/systems/jiangdong-crossing'
import {createRematch} from '../src/core/systems/rematch'
const b=(globalThis as any).SanguoBattle
for(const [route,site,enemy] of [['landing','chaisang-woods',9250],['stores','wujun-fields',11000]] as const){
  it(route+' 从侦察、实战夺地、战报备战到粮船通航',()=>{
    let g=openGame(null),at=Date.now()
    g.state.owned=[1,2,3];g.state.levels.town=10
    for(const id of g.state.owned)g.state.heroProgress[id]={level:10}
    g.state.units={spear:5000,horse:5000,engineer:4500,bow:9500};g.state.wallet.troops=24000;g.state.wallet.food=20000;g.saveExpeditionTeam(0,g.state.owned)
    const act=(op:string,args:any[])=>command(g,op,args,()=>.3,at)
    expect(act('crossingOrder',[route])).toBe('')
    act('crossingOrder',['scout']);act('crossingOrder',[route])
    expect(act('crossingOrder',[route==='landing'?'stores':'landing'])).toBe('')
    expect(crossingBrief(g.state).target).toBe(site)
    expect(g.campaignTarget('huochuan').troops).toBe(11000)
    act('marchGrid',[site,'square',{spear:1000,bow:2000,horse:500,engineer:500},g.state.owned,null])
    expect(g.state.mission.crossing.stage).toBe('advance')
    at=g.state.mission.end;g.settleBattle(at)
    expect(g.state.reports[0].outcome).toBe('win')
    g=openGame(g.state)
    expect(crossingBrief(g.state).target).toBe('huochuan')
    expect(g.campaignTarget('huochuan').troops).toBe(enemy)
    // Send an undersized patrol first. Losing retains the route; no boat income starts.
    act('marchGrid',['huochuan','square',{spear:800,horse:0,bow:0,engineer:0},g.state.owned,null])
    at=g.state.mission.end;g.settleBattle(at)
    const loss=g.state.reports[0]
    expect(loss.outcome).not.toBe('win');expect(crossingFreight(g.state.crossing,at+60000,false)).toBe(0)
    expect(crossingReport(loss)).toContain('援助仍在')
    act('savePreparation',['square',{spear:26,horse:24,engineer:16,bow:34},[1,2,3]])
    act('adjustPreparation',[g.state.preparation.id,'stock'])
    act('confirmPreparation',[g.state.preparation.id])
    let m=g.state.mission
    expect(m.opponent.troops).toBe(enemy)
    expect(m.grid.opening.field.bonus).toBe(route==='stores'?.18:0)
    g.issueGrid({start:m.start,round:1,finish:true},m.arrive)
    expect(m.grid.frames.length).toBeGreaterThan(1)
    at=m.end;g.settleBattle(at);m=g.state.reports[0]
    expect(m.outcome).toBe('win');expect(crossingBrief(g.state).step).toBe('clear')
    expect(crossingReport(m)).toContain('恢复通行')
    g=openGame(g.state);g.settleBattle(at);const start=g.state.wallet.food
    g.collectSupply(at+600000);expect(g.state.wallet.food-start).toBe(60+(route==='stores'?5*g.supplyYield(g.campaignTarget(site)):0))
    const paid=g.state.wallet.food;g.collectSupply(at+600000);expect(g.state.wallet.food).toBe(paid)
    expect(g.campaignTarget('huochuan').troops).toBe(11000)
  })
}
it('旧领地可直接用，旧首胜不冒领通航奖励',()=>{
  const g=openGame(null)
  g.state.territory['wujun-fields']=1;g.state.eliteVictories.huochuan=true
  g.crossingOrder('scout');g.crossingOrder('stores')
  expect(crossingBrief(g.state).step).toBe('final')
  expect(g.state.crossing.cleared).toBe(false)
  const army={spear:24,bow:20,horse:10,engineer:10}
  const fight=(target:any)=>b.create(64,'square','huochuan',0,()=>.3,0,army,[],null,target)
  expect(fight(g.campaignTarget('huochuan')).rounds[0].enemiesLost).toBeGreaterThan(fight(b.targets.huochuan).rounds[0].enemiesLost)
})
