import {expect,it} from 'vitest'
import {openGame,command} from '../src/core/server-game'
import {interceptOrders,orderedTarget,roundFormation,veteranMove,veteranSites,veteranReviewLines} from '../src/core/systems/veterans'
import {createLineupComparison} from '../src/core/systems/lineup-comparison'

const roll=()=>.47,now=12345
const army=(spear:number,horse=0,engineer=0,bow=0)=>({spear,horse,engineer,bow})
it('统兵随将位、等级增长，实战经验可晋级，超限与重复结算不改兵力经验',()=>{
  const g=openGame(null),s=g.state
  s.owned=[1,2,3];s.units=army(4000);s.wallet.troops=4000;g.saveExpeditionTeam(0,s.owned)
  expect([[],[1],[1,2],[1,2,3]].map(ids=>g.commandLimit(ids))).toEqual([1000,1000,2000,3000])
  expect(g.develop(1,'drill')).toBe('');expect(g.develop(1,'level')).toBe('')
  expect(g.marchGrid('bandits','wedge',army(3001),s.owned,null,now)).toBe('')
  expect(g.marchGrid('rival','crane',army(3000),s.owned,null,now)).toBeTruthy()
  const end=s.mission.end
  expect(g.heroRecord(1).xp).toBe(0);g.settleBattle(end)
  expect(g.heroRecord(1).xp).toBe(22);expect(g.heroRecord(2).xp).toBe(11)
  const again=openGame(JSON.parse(JSON.stringify(s)));expect(again.settleBattle(end+1)).toBe('')
  again.state.wallet.food=0;expect(again.develop(1,'level')).toContain('2 级')
  expect(again.commandLimit([1,2])).toBe(2500);expect(again.commandLimit([2,1])).toBe(2500)
  expect(again.heroRecord(1).xp).toBe(2)
})
it('14 支守军的兵数与等级一致，高阶军令按实际回合、余兵及所选截令触发',()=>{
  openGame(null);const b=(globalThis as any).SanguoBattle
  for(let l=4;l<=10;l++){
    const pair=Object.values(veteranSites).filter(t=>t.level===l)
    expect(pair).toHaveLength(2);expect(pair.filter(t=>t.elite)).toHaveLength(1)
    for(const t of pair)expect(b.total(t.defenders)).toBe(t.troops)
  }
  const a=army(30,20,20,30),fight=(id:string,unit=a)=>b.create(b.total(unit),'square',id,now,roll,0,unit,[],null,veteranSites[id])
  expect(veteranMove(veteranSites.chiying,2,a,army(4,8)).percent).toBe(0)
  expect(veteranMove(veteranSites.chiying,2,a,army(3,8)).percent).toBe(40)
  for(const [v,expected] of [[army(25,15,16,28),0],[army(25,10,25,24),20],[army(35,20,10,19),40]] as const)
    expect(fight('huochuan',v).rounds[1].water.percent).toBe(expected)
  expect(roundFormation(veteranSites.lunzhen,2)).toBe('square')
  const r=fight('poxiao',army(160));expect(r.rounds.flatMap((x:any)=>x.effects).filter((e:any)=>e.side==='enemy'&&e.name==='八百破晓')).toHaveLength(1)
  expect(fight('poxiao',army(80)).rounds[0].effects.some((e:any)=>e.name==='八百破晓')).toBe(false)
  for(const [i,k] of Object.keys(interceptOrders).entries()){
    const t=orderedTarget(veteranSites.sanying,k),a=army(50,50,50,50)
    const r=b.create(200,'square','sanying',now,roll,0,a,[],null,t)
    expect(r.rounds.slice(0,3).map((x:any)=>x.water.met)).toEqual([0,1,2].map(j=>j===i))
    expect(veteranReviewLines(r,b).join('')).toContain(interceptOrders[k])
  }
})
it('精英首胜只发一次；试打不发奖励，常规高级地可占领并产资源',()=>{
  const g=openGame(null),s=g.state,b=(globalThis as any).SanguoBattle
  s.owned=[1,2,3];s.levels.town=10;for(const i of s.owned)s.heroProgress[i]={level:10,xp:0}
  s.units=army(50000);s.wallet.troops=50000;s.wallet.food=20000;g.saveExpeditionTeam(0,s.owned)
  const id='chiying',c=createLineupComparison(b),d={army:army(12000),team:s.owned,formation:'square'}
  c.begin(id,d);const before=s.wallet.elite
  expect(c.review(g,{id,target:b.targets[id],bonus:0,pact:null},d).rows[0].report.outcome).toBe('win')
  expect(s.wallet.elite).toBe(before);expect(s.eliteVictories).toEqual({})
  for(const target of [id,id,'liangdao']){
    expect(g.marchGrid(target,d.formation,d.army,d.team,null,now)).toBeTruthy()
    g.issueGrid({start:s.mission.start,round:1,finish:true},s.mission.arrive)
    expect(s.mission.outcome).toBe('win');g.settleBattle(s.mission.end)
  }
  expect(s.wallet.elite).toBe(before+1);expect(s.territory.liangdao).toBeGreaterThan(now)
  expect(g.supply(s.territory.liangdao+g.supplyPeriod(4)).food).toBeGreaterThan(0)
})

