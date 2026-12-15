import {afterEach,expect,it,vi} from 'vitest'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {skillPower} from '../src/core/systems/stars'
initBattle()
afterEach(()=>vi.useRealTimers())
function setup(){
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-02T06:00:00Z'))
  let raw:string|null=null
  const boot=()=>initGame({read:()=>raw,write:(s:string)=>{raw=s}},false)
  return {g:boot(),boot,replace:(s:object)=>{raw=JSON.stringify(s)}}
}
it('离线积存五批，重复收获无收益；升级时锁定已开工的一批',()=>{
  const {g,boot}=setup(),s=g.state,t=Date.now()
  expect(Object.keys(s.jobs).sort()).toEqual(['farm','forest','quarry'])
  expect(g.work('farm',t+6999)).toBe('')
  s.levels.town=10
  for(const id of ['farm','forest','quarry']){
    for(let level=2;level<=10;level++){
      const a=g.jobSpec(id,'spear',level-1),b=g.jobSpec(id,'spear',level)
      expect(b.amount).toBeGreaterThan(a.amount);expect(b.seconds).toBeGreaterThan(a.seconds)
    }
  }
  g.upgrade('farm',t+24000)
  expect(g.production('farm',t+42000)).toMatchObject({batches:2,bank:750,amount:525,seconds:27})
  g.work('farm',t+45000)
  expect(s.jobs.farm.end).toBe(t+69000)
  expect(s.wallet.food).toBe(2250);expect(g.work('farm',t+45000)).toBe('')
  vi.setSystemTime(t+86400000)
  const offline=boot();expect(offline.state.wallet.food).toBe(2250)
  expect(offline.production('farm')).toMatchObject({batches:5,bank:2625})
  offline.work('farm');expect(offline.state.wallet.food).toBe(4875)
  expect(boot().work('farm')).toBe('')
})
it('旧手动作业和旧领地产出可兑现，直到手动收取才发材料',()=>{
  const {g,boot,replace}=setup(),s=g.state,t=Date.now()
  delete s.economyVersion
  s.jobs={farm:{type:'food',amount:120,seconds:7,end:t-800000},camp:{type:'troops',unit:'spear',end:t+25,amount:8,seconds:8},forest:{type:'wood',amount:95,end:t+1000,seconds:6}}
  s.territory={'qishan-quarry':t-50000}
  replace(s);const loaded=boot()
  expect(loaded.state.jobs.camp).toEqual(s.jobs.camp)
  expect(loaded.production('farm')).toMatchObject({batches:1,bank:120})
  expect(loaded.production('forest',t+1000).bank).toBe(95)
  expect(loaded.supply(t)).toEqual({stone:360})
  loaded.collectSupply(t);expect(loaded.supply(t+19999)).toEqual({});expect(loaded.supply(t+20000)).toEqual({stone:180})
  loaded.work('farm');expect(boot().state.wallet.food).toBe(1620)
})
it('普通与精英共享专属碎片，十连、满星与战报技能快照保持一致',()=>{
  const {g,boot}=setup(),s=g.state
  s.wallet.orders=20;s.wallet.elite=10
  g.draw('normal',1,()=>0);const i=s.owned[0]
  expect(g.develop(i,'star')).toBe('');expect(g.heroRecord(i).stars).toBe(1)
  g.draw('elite',10,()=>0)
  expect(s.owned).toEqual([i]);expect(g.heroRecord(i).shards).toBe(100)
  s.units.spear=s.wallet.troops=1800;g.guideAct('officers');g.saveExpeditionTeam(0,s.owned);g.marchGrid('bandits','wedge',s.units,s.owned,null,Date.now())
  const old=JSON.stringify(s.mission.team)
  expect(g.develop(i,'star')).toBeTruthy()
  let h=g.commandProfile(i);expect(h.attack).toBe(.05)
  expect(h.skills[0].amount).toBe(skillPower(g.heroes[i].skills[0],1,2))
  expect(JSON.stringify(s.mission.team)).toBe(old)
  g.develop(i,'star');g.develop(i,'star');expect(g.develop(i,'star')).toBe('')
  g.draw('normal',1,()=>0);g.draw('normal',1,()=>0)
  expect(s.lastDraw).toMatchObject({duplicate:true,shards:0,cloth:24})
  expect(g.develop(i,'star')).toBeTruthy();expect(g.develop(i,'star')).toBe('')
  const reload=boot();expect(reload.heroRecord(i)).toMatchObject({stars:5,shards:0})
  reload.state.heroProgress[i].level=5;h=reload.commandProfile(i)
  expect(h.skills.map((s:any)=>s.amount)).toEqual(g.heroes[i].skills.map((s:any)=>s.amount+12))
  expect(JSON.stringify(reload.state.mission.team)).toBe(old)
})
