import {expect,it} from 'vitest'
import {command,openGame} from '../src/core/server-game'
import {roadBrief,roadPreview,roadResult} from '../src/core/systems/grain-road'
import {waterSites} from '../src/core/systems/waterfront'

const clock=Date.UTC(2026,11,3,3)
const army=(spear:number,horse:number,engineer:number,bow:number)=>({spear,horse,engineer,bow})
const troops=(v:any)=>Object.values(v).reduce<number>((n,x)=>n+Number(x),0)
function run(id:string,v:any,formation='square',target:any=waterSites[id]){
  const b=(globalThis as any).SanguoBattle
  return b.create(troops(v),formation,id,clock,()=>.4,0,v,[],null,target)
}
it('汉水按同一次命中核对架桥与涉水的实际差额，枪垒逐回合重新清点',()=>{
  for(const v of [army(14,0,4,5),army(15,0,3,5)]){
    const site=waterSites['ford-bridge'],r=run('ford-bridge',v),plain=run('ford-bridge',v,'square',{...site,road:null})
    const event=r.rounds[0].water
    expect(event.met).toBe(v.engineer>=4)
    expect(event.delta).toBe(r.rounds[0].enemiesLost-plain.rounds[0].enemiesLost)
    expect(Math.sign(event.delta)).toBe(v.engineer>=4?1:-1)
  }
  const v=army(8,0,6,8),r=run('ford-hold',v)
  expect(r.rounds[0].water).toMatchObject({met:true,percent:-35})
  expect(r.rounds[0].water.delta).toBeLessThan(0)
  expect(r.rounds[1].water.met).toBe(false)
  expect(run('ford-hold',v,'wedge').rounds[0].water.percent).toBe(0)
})
it('江东轻舟限载和弓手双门槛，接舷在第二回合结算',()=>{
  const r=run('river-skiffs',army(16,0,0,6))
  expect(r.arrive-clock).toBe(5000)
  for(const heavy of [army(17,0,0,6),army(16,0,0,5)]){
    const n=run('river-skiffs',heavy);expect(n.arrive-clock).toBe(10000);expect(n.rounds[0].water.delta).toBe(0)
  }
  const id='river-cargo',v=army(20,5,8,10),site=waterSites[id],a=run(id,v),base=run(id,v,'square',{...site,road:null})
  expect(a.rounds[0].water).toBeUndefined()
  expect(a.rounds[1].water.delta).toBe(a.rounds[1].enemiesLost-base.rounds[1].enemiesLost)
  expect(a.loot.wood).toBe(65);expect(run(id,army(26,5,2,10)).loot.wood).toBe(35)
  expect(roadPreview(site,v,[],'square')).toContain('额外收回 30 木')
})
it('旧剑阁军令不占新战区，破关与每日双路线互斥，刷新只结算一次',()=>{
  const g=openGame(null),s=g.state,v=army(2000,500,800,1000);s.owned=[1,2,3];g.saveExpeditionTeam(0,s.owned);for(const i of s.owned)s.heroProgress[i]={level:5};s.units=v;s.wallet.troops=4300;s.levels.town=2
  const send=(game:any,id:string,t:number)=>game.marchGrid(id,'square',{...game.state.units},s.owned,null,t)
  s.campaign.jiange=true;s.roadDay=Math.floor((clock+28800000)/86400000);delete s.waterDays
  const migrated=openGame(JSON.parse(JSON.stringify(s)))
  expect(send(migrated,'ford-bridge',clock)).toBe('');expect(send(migrated,'river-cargo',clock)).toBe('')
  migrated.state.campaign.xiangyang=true;migrated.state.campaign.hefei=true
  send(migrated,'ford-bridge',clock);expect(send(migrated,'river-cargo',clock)).toContain('在外')
  const restored=openGame(JSON.parse(JSON.stringify(migrated.state))),end=restored.state.mission.end
  restored.settleBattle(end);expect(roadResult(restored.state.reports[0])).toContain('架桥突击')
  expect(send(restored,'ford-hold',end)).toBe('')
  const before=restored.state.wallet.wood
  send(restored,'river-cargo',end);restored.settleBattle(restored.state.mission.end)
  const m=restored.state.reports[0];expect(restored.state.wallet.wood).toBe(before+m.loot.wood)
  expect(roadResult(m)).toContain('接舷合击');expect(restored.settleBattle(m.end)).toBe('')
  expect(roadBrief(restored.state,end+86400000,'east')?.open).toBe(true)
})

