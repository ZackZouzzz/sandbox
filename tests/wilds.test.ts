import {describe,expect,it} from 'vitest'
import {openGame} from '../src/core/server-game'
import {advance,worldCommand,newWorld,worldView,deliver} from '../src/server/wilds/world'
import {pointPool} from '../src/server/wilds/spawn'
import {rarityRate} from '../src/server/wilds/rewards'

const base=86400000,roll=()=>.51
const troops=(spear=0,horse=0,bow=0,engineer=0)=>({spear:spear*100,horse:horse*100,bow:bow*100,engineer:engineer*100})
function setup(){
 const world=newWorld(base,roll)
 function account(){
   const g=openGame(null);g.state.units=troops(450,120,40,40);g.state.wallet.troops=65000;g.state.wallet.food=1200;g.state.owned=[1,2,3];g.saveExpeditionTeam(0,g.state.owned);g.state.levels.town=10;g.state.wallet.food=20000;for(const id of g.state.owned)g.state.heroProgress[id]={level:10}
   return g
 }
 const a=account(),b=account()
 function march(who:string,g:any,node:any,army=troops(12),intent='attack',at=base,opponent:string|null=null){
   return worldCommand(world,who,g,'wildDispatch',[node.id,node.generation,army,'wedge',g.state.owned,intent,opponent],at)
 }
 return {world,a,b,march}
}
describe('天下讨寇',()=>{
 it('分区、侦察、预告与按代次校验，普通营地由快队先到',()=>{
  const {world,a,b,march}=setup(),n=world.nodes[0]
  expect(['west','central','east'].map(z=>pointPool(z).length)).toEqual([80,80,80])
  const scout=(t:number)=>worldView(world,'a',a,t,troops(8),null)
  expect(scout(base).nodes).toHaveLength(3);expect(scout(base).news).toContain('300 秒')
  expect(worldCommand(world,'a',a,'wildScout',['east'],base)).toContain('5 秒')
  expect(scout(base+4999).nodes).toHaveLength(3);expect(scout(base+5000).nodes).toHaveLength(6)
  march('a',a,n,troops(8));march('b',b,n,troops(0,12),'attack',base+200)
  const ma=world.marches[a.state.hunt.active],mb=world.marches[b.state.hunt.active]
  expect(mb.arrive).toBeLessThan(ma.arrive);advance(world,mb.arrive,roll)
  expect(n.owner).toBe(mb.id);expect(n.status).toBe('locked')
  advance(world,ma.arrive,roll);expect(ma.phase).toBe('return')
  expect(a.marchGrid('bandits','wedge',troops(8),[],null,base)).toBe('')
  advance(world,base+70000,roll);expect(deliver(world,'a',a)).toBe(true);expect(a.state.wallet.troops).toBe(65000)
  deliver(world,'b',b);expect(b.state.reports).toHaveLength(1);expect(n.status).toBe('cooldown')
  expect(deliver(world,'b',b)).toBe(false);const previous=n.generation
  advance(world,n.due,roll);expect(n.generation).toBe(previous+1)
  const old=worldCommand(world,'a',a,'wildDispatch',[n.id,previous,troops(8),'wedge',a.state.owned,'attack',null],base+1000000)
  expect(old).toContain('军情已变')
 })
 it.each(['march','prepare','fight'])('精锐在 %s 阶段可截击，双方真实减员且回营只结算一次',(phase)=>{
  const {world,a,b,march}=setup(),n=world.nodes.find((v:any)=>v.kind==='rebel')
  march('a',a,n,troops(6));const ma=world.marches[a.state.hunt.active]
  const at=base+(phase==='march'?100:phase==='prepare'?1500:4500)
  advance(world,at,roll)
  const roster=phase==='march'?troops(0,35):troops(35)
  march('b',b,n,roster,'intercept',at,ma.id)
  const mb=world.marches[b.state.hunt.active];expect(mb).toBeDefined()
  advance(world,mb.arrive-1,roll);expect(ma.phase).toBe(phase)
  advance(world,mb.arrive,roll);expect(ma.phase).toBe('return')
  expect(mb.reports[0].opponent.troops).toBe(600)
  advance(world,base+180000,roll);deliver(world,'a',a);deliver(world,'b',b)
  expect(a.state.wallet.troops).toBe(64400+Object.values(ma.army).reduce((x:any,y:any)=>x+y,0))
  for(const g of [a,b]){expect(g.heroRecord(1).xp).toBeGreaterThanOrEqual(12);expect(g.state.hunt.active).toBeNull();expect(g.state.wallet.troops).toBe(Object.values(g.state.units).reduce((x:any,y:any)=>x+y,0))}
  const attacker=b.state.reports.find((r:any)=>r.wild.name.startsWith('截击'))
  const defender=a.state.reports.find((r:any)=>r.wild.name.startsWith('迎击'))
  expect(defender.rounds.map((r:any)=>r.player)).toEqual(attacker.rounds.map((r:any)=>r.enemy))
  expect(defender.grid.frames.map(f=>f.rows.slice(0,7))).toEqual(attacker.grid.frames.map(f=>f.rows.slice(7)))
  expect(defender.enemy).toBe(attacker.player)
 })
 it('协攻同一精锐时保留双方贡献，先回城的队伍也能领到锻铁',()=>{
  const {world,a,b,march}=setup(),n=world.nodes.find((v:any)=>v.kind==='rebel')
  march('a',a,n,troops(6));march('b',b,n,troops(110),'assist',base+1000)
  advance(world,base+90000,roll);for(const [who,g] of [['a',a],['b',b]] as const){deliver(world,who,g);expect(g.state.hunt.iron).toBeGreaterThan(0)}
  expect(n.status).toBe('cooldown')
 })
 it('首领按实际伤害分摊、尾刀加奖、阵亡补给、日衰减，重启后战果一致',()=>{
  const {world,a,b,march}=setup(),boss=world.nodes.find((v:any)=>v.kind==='chief')
  let at=boss.due;advance(world,at,roll)
  for(const [who,g] of [['a',a],['b',b]] as const)worldCommand(world,who,g,'wildScout',['east'],at)
  at+=6000
  for(let wave=0;wave<3;wave++){
    march('a',a,boss,troops(145),'attack',at);march('b',b,boss,troops(145),'attack',at+200)
    const saved=JSON.parse(JSON.stringify(world))
    at+=90000;advance(world,at,roll);advance(saved,at,roll)
    expect(saved).toEqual(world)
    deliver(world,'a',a);deliver(world,'b',b)
  }
  expect(boss.status).toBe('cooldown');expect(boss.hp).toBe(0)
  const winner=[a,b].find(g=>g.state.hunt.history.some((l:any)=>l.text.includes('尾刀')))
  expect(winner).toBeDefined()
  expect(Math.min(a.state.hunt.tokens,b.state.hunt.tokens)).toBeGreaterThan(0)
  expect(deliver(world,'a',a)).toBe(false)
  expect([1,2,3,4].map(()=>rarityRate(world,'fresh',at))).toEqual([1,1,1,.25])
  expect(rarityRate(world,'fresh',at+86400000)).toBe(1)
 })
})

