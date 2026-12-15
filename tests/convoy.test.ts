import {describe,expect,it} from 'vitest'
import {initGame} from '../src/core/game.js'
import {initBattle} from '../src/core/battle.js'
initBattle()
const team=[1,2,3]
const spear=(spear:number)=>({spear,horse:0,bow:0,engineer:0})
const launch=(g:any,route:string,n:number,now=1000)=>g.startConvoy(route,'wedge',n,now,null,spear(n),team)
function fixture(){
  let raw:string|null=null
  const io={read:()=>raw,write:(s:string)=>{raw=s}}
  const reload=()=>initGame(io,false)
  const game=reload()
  Object.assign(game.state.wallet,{troops:6000,food:100,wood:25,stone:10})
  game.state.owned=team;game.saveExpeditionTeam(0,team);game.state.units.spear=6000;game.state.levels.town=2;game.state.territory['hanzhong-woods']=1
  return {game,reload}
}
describe('蜀道运粮',()=>{
 it('出发门槛与普通任务共用出征槽，拒绝时不扣粮、不消耗事件',()=>{
   const {game:g}=fixture(),s=g.state;s.bridge='detour'
   for(const n of [799,1601])expect(launch(g,'valley',n)).toBe('')
   s.levels.town=1;expect(launch(g,'valley',800)).toBe('');s.levels.town=2
   delete s.territory['hanzhong-woods'];expect(launch(g,'valley',800)).toBe('');s.territory['hanzhong-woods']=1
   s.wallet.food=39;expect(launch(g,'valley',800)).toBe('');s.wallet.food=40
   expect(launch(g,'other',800)).toBe('')
   expect(g.marchGrid('bandits','wedge',spear(800),team,null,1)).toBeTruthy();expect(launch(g,'valley',800)).toBe('')
   expect(s.wallet.food).toBe(20);expect(s.convoyTrips).toBe(0);expect(s.bridge).toBe('detour')
 })
 it.each([[800,'loss',20],[1200,'loss',20],[1600,'win',40]] as const)('短岭 %i 人的 %s 返粮、伤亡及读档结算', (n,outcome,refund)=>{
   const {game:g,reload}=fixture();launch(g,'ridge',n)
   const m=g.state.mission
   expect(m.convoy.refund).toBeUndefined()
   g.issueGrid({start:m.start,round:1,finish:true},m.arrive)
   expect(m.outcome).toBe(outcome);expect(g.state.wallet.food).toBe(60)
   const resumed=reload();expect(resumed.startConvoy('valley','wedge',8)).toBe('')
   expect(resumed.settleBattle(m.end-1)).toBe('');resumed.settleBattle(m.end)
   const s=resumed.state;expect(s.wallet).toMatchObject({food:60+refund,wood:25+(outcome==='win'?300:0),stone:10+(outcome==='win'?200:0),troops:6000-n+m.player})
   expect(s.bridge).toBe(outcome==='win'?'pending':'quiet')
   expect(s.campaign).toEqual({});expect(s.territory).toEqual({'hanzhong-woods':1})
   expect(reload().settleBattle(m.end+1)).toBe('');expect(reload().state.reports).toHaveLength(1)
 })
 it.each([['repair',12000,8],['detour',22000,6]] as const)('山雨断栈 %s 分支只改变下一趟有效沿谷任务',(choice,march,troops)=>{
   const {game:g,reload}=fixture();g.state.bridge='pending';g.state.wallet.wood=0
   expect(g.chooseBridge('repair')).toBe('');if(choice==='repair')g.state.wallet.wood=25
   expect(g.chooseBridge(choice)).toBeTruthy();expect(g.state.wallet.wood).toBe(0);expect(g.chooseBridge(choice)).toBe('')
   const saved=reload();saved.state.regionChoices.west='roads'
   launch(saved,'ridge',1600,1000);saved.settleBattle(saved.state.mission.end)
   expect(saved.state.bridge).toBe(choice);launch(saved,'valley',800,50000)
   const m=saved.state.mission;expect(m.arrive-m.start).toBe(Math.round(march*.7));expect(m.opponent.troops).toBe(troops*100);expect(m.convoy.id).toBe('shudao-2')
   expect(reload().state.bridge).toBe('spent');saved.settleBattle(m.end)
   launch(saved,'valley',800,90000);expect(saved.state.mission.arrive-90000).toBe(12600);expect(saved.state.mission.opponent.troops).toBe(800)
 })
})
