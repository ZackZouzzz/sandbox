import {expect,it} from 'vitest'
import {openGame,command} from '../src/core/server-game'
import {roadBrief,roadResult} from '../src/core/systems/grain-road'

const now=Date.UTC(2026,11,2,15,59,59)
function campaign(){
  const g=openGame(null),s=g.state
  s.levels.town=2;s.guideDone=true;s.owned=[1,2]
  s.units={spear:26,horse:6,bow:8,engineer:8};s.wallet.troops=48
  return g
}
const march=(g:any,id:string,at:number,team=[1,2])=>command(g,'deploy',[id,'wedge',g.state.wallet.troops,{...g.state.units},team],()=>.42,at)

it('旧档破关解锁，骑兵护粮随实际收获一次入账，跨日行军仍独占部队',()=>{
  let g=campaign()
  expect(roadBrief(g.state,now)).toBeNull();expect(march(g,'road-escort',now)).toBe('')
  g.state.campaign.jiange=true
  const old=JSON.parse(JSON.stringify(g.state));delete old.roadDay;delete old.roadGrain;g=openGame(old)
  expect(roadBrief(g.state,now)?.open).toBe(true)
  march(g,'road-escort',now);expect(g.state.mission.outcome).toBe('win')
  expect(g.state.mission.enemyArmy.bow).toBe(11)
  expect(march(g,'road-relief',now+2000)).toBe('')
  g=openGame(JSON.parse(JSON.stringify(g.state)))
  const end=g.state.mission.end
  g.settleBattle(end);expect(g.state.roadGrain).toBe(60);expect(roadResult(g.state.reports[0])).toContain('骑兵接应')
  expect(g.settleBattle(end)).toBe('');expect(roadBrief(g.state,end)?.open).toBe(true)
  const mature=Math.max(end,g.state.jobs.farm.end),bank=g.production('farm',mature).bank,food=g.state.wallet.food
  g.work('farm',mature);expect(g.state.wallet.food).toBe(food+bank+60);expect(g.state.roadGrain).toBe(0)
  g=openGame(JSON.parse(JSON.stringify(g.state)));expect(g.work('farm',mature)).toBe('')
})

it('迎击援军要求选将，战功计入每位参战者，每日只能执行其一',()=>{
  const g=campaign(),t=now-120000
  g.state.campaign.jiange=true
  expect(march(g,'road-relief',t,[])).toBe('');expect(g.state.roadDay).toBe(-1)
  march(g,'road-relief',t);const m=g.state.mission;expect(m.outcome).toBe('win')
  const before=m.team.map((h:any)=>g.heroRecord(h.index).xp)
  g.settleBattle(m.end);expect(m.awards.map((v:any)=>v.xp)).toEqual([38,27])
  for(const [i,a] of m.awards.entries())expect(g.heroRecord(a.index).xp).toBe(before[i]+a.xp)
  expect(g.state.roadGrain).toBe(0);expect(march(g,'road-escort',m.end+1)).toBe('')
})
it('无骑护粮与败退各有真实结果',()=>{
  const g=campaign(),s=g.state;s.campaign.jiange=true;s.units={spear:48,horse:0,bow:0,engineer:0}
  march(g,'road-escort',now);g.settleBattle(s.mission.end);expect(s.roadGrain).toBe(40)
  s.units.spear=s.wallet.troops=6;march(g,'road-relief',now+86400000);const m=s.mission
  expect(m.outcome).not.toBe('win');g.settleBattle(m.end);expect(m.road.merit).toBe(0);expect(s.roadGrain).toBe(40)
})

