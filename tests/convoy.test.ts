import {describe,expect,it} from 'vitest'
import {initGame} from '../src/core/game.js'
import {initBattle} from '../src/core/battle.js'
initBattle()
function seeded(seed:number){
  return ()=>{let t=seed+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
}
function fixture(){
  let raw:string|null=null
  const io={read:()=>raw,write:(s:string)=>{raw=s}}
  const reload=()=>initGame(io,false)
  const game=reload()
  Object.assign(game.state.wallet,{troops:32,food:100,wood:25,stone:10})
  game.state.units.spear=32;game.state.levels.town=2;game.state.territory['hanzhong-woods']=1
  return {game,reload}
}
describe('蜀道运粮',()=>{
 it('出发门槛与普通任务共用出征槽，拒绝时不扣粮、不消耗事件',()=>{
   const {game:g}=fixture(),s=g.state;s.bridge='detour'
   for(const n of [7,17])expect(g.startConvoy('valley','wedge',n)).toBe('')
   s.levels.town=1;expect(g.startConvoy('valley','wedge',8)).toBe('');s.levels.town=2
   delete s.territory['hanzhong-woods'];expect(g.startConvoy('valley','wedge',8)).toBe('');s.territory['hanzhong-woods']=1
   s.wallet.food=39;expect(g.startConvoy('valley','wedge',8)).toBe('');s.wallet.food=40
   expect(g.startConvoy('other','wedge',8)).toBe('')
   expect(g.deploy('bandits','wedge',8)).toBeTruthy();expect(g.startConvoy('valley','wedge',8)).toBe('')
   expect(s.wallet.food).toBe(40);expect(s.convoyTrips).toBe(0);expect(s.bridge).toBe('detour')
 })
 it.each([[1,'loss',20],[2,'draw',30],[3,'win',40]] as const)('短岭种子 %i 的 %s 返粮、伤亡及读档结算', (seed,outcome,refund)=>{
   const {game:g,reload}=fixture();g.startConvoy('ridge','wedge',12,1000,seeded(seed))
   const m=g.state.mission;expect(m.outcome).toBe(outcome);expect(g.state.wallet.food).toBe(60)
   const resumed=reload();expect(resumed.startConvoy('valley','wedge',8)).toBe('')
   expect(resumed.settleBattle(m.end-1)).toBe('');resumed.settleBattle(m.end)
   const s=resumed.state;expect(s.wallet).toMatchObject({food:60+refund,wood:25+(outcome==='win'?30:0),stone:10+(outcome==='win'?20:0),troops:32-12+m.player})
   expect(s.bridge).toBe(outcome==='win'?'pending':'quiet')
   expect(s.campaign).toEqual({});expect(s.territory).toEqual({'hanzhong-woods':1})
   expect(reload().settleBattle(m.end+1)).toBe('');expect(reload().state.reports).toHaveLength(1)
 })
 it.each([['repair',12000,8],['detour',22000,6]] as const)('山雨断栈 %s 分支只改变下一趟有效沿谷任务',(choice,march,troops)=>{
   const {game:g,reload}=fixture();g.state.bridge='pending';g.state.wallet.wood=0
   expect(g.chooseBridge('repair')).toBe('');if(choice==='repair')g.state.wallet.wood=25
   expect(g.chooseBridge(choice)).toBeTruthy();expect(g.state.wallet.wood).toBe(0);expect(g.chooseBridge(choice)).toBe('')
   const saved=reload();saved.state.regionChoices.west='roads'
   saved.startConvoy('ridge','wedge',16,1000,seeded(3));saved.settleBattle(saved.state.mission.end)
   expect(saved.state.bridge).toBe(choice);saved.startConvoy('valley','wedge',8,50000,seeded(3))
   const m=saved.state.mission;expect(m.arrive-m.start).toBe(Math.round(march*.7));expect(m.opponent.troops).toBe(troops);expect(m.convoy.id).toBe('shudao-2')
   expect(reload().state.bridge).toBe('spent');saved.settleBattle(m.end)
   saved.startConvoy('valley','wedge',8,90000,seeded(3));expect(saved.state.mission.arrive-90000).toBe(12600);expect(saved.state.mission.opponent.troops).toBe(8)
 })
})
