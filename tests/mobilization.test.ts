import {expect,test} from 'vitest'
import {openGame,command,newWorld,advance,worldCommand,deliver} from '../src/core/server-game'
import {initBattle} from '../src/core/battle'
import {createPractice} from '../src/core/systems/practice'
import {createRematch} from '../src/core/systems/rematch'

const t=Date.now(),roll=()=>.42,ids=[1,2,3]
const sum=(o:Record<string,number>)=>Object.values(o).reduce((a,b)=>a+b,0)
function game(level=1){
  const g:any=openGame(null,true),s=g.state
  s.owned=ids.slice();g.saveExpeditionTeam(0,ids)
  s.heroProgress=Object.fromEntries(ids.map(id=>[id,{level}]))
  return g
}
test('三将共用统兵曲线，万人野战与小队演武独立',()=>{
  const b:any=initBattle(true)
  for(const [i,n] of [1000,1500,2000,2500,3000,3400,3800,4200,4600,5000].entries()){
    const g=game(i+1)
    expect(g.commandLimit(ids)).toBe(n*3)
    expect(g.commandLimit([2])).toBe(n)
  }
  for(const target of Object.values(b.targets) as any[]){
    expect(sum(b.defendingArmy(target))).toBe(target.troops)
  }
  expect(b.targets.sanying.troops).toBe(20000)
  expect(b.targets.lianying.troops).toBe(15000)
  expect(b.targets.huochuan.troops).toBe(11000)
  expect(createPractice(b).ready()).toBe(true)
  expect(createRematch(b,null,'huochuan').a.count).toBe(12100)
  expect((openGame(null) as any).commandLimit(ids)).toBe(3000)
})
test('精确扣费，串行离线训练、容量预留、改编，无负数或超额',()=>{
  let g=game()
  Object.assign(g.state.levels,{town:3,camp:3})
  g.state.recruited=1000 // Regular training after the tutorial allotment.
  Object.assign(g.state.wallet,{food:5000,wood:5000})
  for(const n of [0,-1,.5,1201])expect(g.enqueue('spear',n,t)).toBe('')
  expect(g.enqueue('spear',317,t)).toBeTruthy()
  expect(g.enqueue('engineer',500,t)).toBeTruthy()
  expect(g.enqueue('spear',1,t)).toBe('')
  expect(g.state.wallet).toMatchObject({food:4083,wood:4504,stone:600})
  const end=g.state.reserves[0].end
  expect(end).toBe(g.state.jobs.camp.end+78000)
  g=openGame(g.state)
  expect(g.freeBeds()).toBe(12000-817)
  g.work('camp',end);g.work('camp',end)
  expect(g.state.wallet.troops).toBe(817)
  expect(g.retrain('spear','bow',318)).toBe('')
  expect(g.retrain('spear','bow',317)).toBeTruthy()
  expect(g.state.units).toEqual({spear:0,bow:317,horse:0,engineer:500})
})
test('全新角色完成速训首战与伤兵回营，无重复发奖',()=>{
  const g:any=openGame(null,true),s=g.state
  let now=t
  for(let i=0;i<15&&!s.reports.length;i++){
    const step=g.guideStep(now)
    if(step.waiting||step.code==='resume'){now=s.mission?.end||s.jobs.camp.end;g.settleBattle(now)}
    else expect(g.guideAct(step.code,now,roll)).toBeTruthy()
  }
  const r=s.reports[0]
  expect(r).toMatchObject({count:1000,outcome:'win',ration:25,casualties:{dead:0}})
  expect(r.casualties.light+r.casualties.heavy+r.player).toBe(1000)
  expect(g.heal()).toBeTruthy();expect(g.heal()).toBe('')
  g.reconcile(now+60000);g.reconcile(now+60000)
  expect(g.settleBattle(now+61000)).toBe('')
  expect(sum(s.units)).toBe(1000)
  expect(s.wallet.troops).toBe(1000)
})
test('新档只开放万人军制和九宫军令，旧指令不能扣兵或创建任务',()=>{
  const g:any=openGame(null),before=JSON.stringify(g.state)
  expect(g.state.armyVersion).toBe(2)
  for(const op of ['mobilize','deploy','weeklyFight']){
    expect(g[op]).toBeUndefined()
    expect(()=>command(g,op,[],roll,t)).toThrow('未知指令')
  }
  expect(g.marchGrid('bandits','square',{spear:8,horse:0,bow:0,engineer:0},[],null,t)).toBe('')
  expect(JSON.stringify(g.state)).toBe(before)
})
test('旧军制行军先归营，历史数据保留，在训与存量只换算一次',()=>{
  const s:any=openGame(null).state
  Object.assign(s,{armyVersion:1,owned:ids,units:{spear:12,bow:0,horse:0,engineer:0},territory:{'chengdu-fields':t}})
  s.wallet.troops=12
  s.jobs.camp={unit:'bow',amount:6,end:t+50000}
  s.mission=initBattle(false).create(12,'wedge','bandits',t,roll,0,s.units)
  const old:any=openGame(s)
  expect(old.state.armyVersion).toBe(1)
  old.settleBattle(s.mission.end)
  const archived=structuredClone(old.state.reports),before=archived[0].player
  const g:any=openGame(old.state)
  expect(g.state.armyVersion).toBe(2)
  expect(g.state.reports).toEqual(archived)
  expect(g.state.owned).toEqual(ids)
  expect(g.state.territory).toEqual({'chengdu-fields':t})
  expect(g.state.wallet.troops).toBe(before*100)
  expect(g.state.jobs.camp.amount).toBe(600)
  expect(g.commandLimit(ids)).toBe(3000)
})
test('满编三将九宫，领兵和亲卫逐将守恒，行粮及重伤补征只结算一次',()=>{
  let g=game(10)
  const s=g.state
  s.levels.town=10;s.levels.camp=10
  s.units={spear:4800,horse:4300,bow:3600,engineer:2300}
  Object.assign(s.wallet,{troops:15000,food:0,wood:50000,stone:50000})
  const args=['sanying','crane',s.units,ids,'wall']
  expect(command(g,'marchGrid',args,roll,t)).toContain('行粮不足')
  expect(s.mission).toBeNull()
  s.wallet.food=50000
  expect(command(g,'marchGrid',args,roll,t)).toBeTruthy()
  const m=s.mission,army=m.grid.opening.units.slice(0,7)
  expect(army.reduce((n:number,v:any)=>n+v.max,0)).toBe(15000)
  for(const u of army.slice(0,3))expect(sum(u.command.line)+u.max).toBe(5000)
  expect(g.retrain('horse','bow',300)).toBe('')
  g=openGame(s)
  const cmd={start:t,round:1,finish:true}
  expect(g.issueGrid(cmd,m.arrive)).toBeTruthy()
  const now=g.state.mission.end
  expect(g.settleBattle(now)).toBeTruthy()
  expect(g.settleBattle(now)).toBe('')
  const r=g.state.reports[0],c=r.casualties
  expect(r.player+c.light+c.heavy+c.dead).toBe(15000)
  expect(g.freeBeds()).toBe(100000-15000+c.dead)
  expect(g.refill(now)).toBeTruthy()
  expect(g.refill(now)).toBe('')
  expect(g.freeBeds()).toBe(85000)
  g.heal();g.reconcile(now+60000)
  while(g.state.jobs.camp)g.work('camp',g.state.jobs.camp.end)
  expect(g.state.units).toEqual(s.units)
})
test('多人世界统一军制，归营扣兵与伤兵守恒',()=>{
  const w:any=newWorld(t,roll,2),g=game(),s=g.state
  expect(w.nodes.map((n:any)=>n.hp)).toEqual([800,2000,5500,800,5500,12000,2000,12000,40000])
  expect((newWorld(t,roll) as any).nodes[0].hp).toBe(800)
  s.units={spear:700,bow:400,horse:700,engineer:200};s.wallet.troops=2000
  const n=w.nodes[0]
  expect(worldCommand(w,'a',g,'wildDispatch',[n.id,n.generation,s.units,'wedge',ids,'attack',null,'grid'],t,roll)).toContain('出发')
  advance(w,t+100000,roll)
  expect(deliver(w,'a',g)).toBe(true)
  expect(deliver(w,'a',g)).toBe(false)
  expect(s.reports[0].casualties).toBeTruthy()
  expect(s.wallet.troops).toBe(sum(s.units))
  expect(g.freeBeds()).toBe(4000-2000+s.reports[0].casualties.dead-s.hunt.history[0].reward.recruits)
})
test('两支三将队合击精锐，战报、医馆、补兵草案分别记入各自角色',()=>{
  const w:any=newWorld(t,roll,2),a=game(3),b=game(3),node=w.nodes[2]
  const army={spear:1100,horse:900,engineer:800,bow:1200}
  for(const g of [a,b]){
    g.state.units={...army};g.state.wallet.troops=4000
  }
  const args=[node.id,node.generation,army,'crane',ids]
  worldCommand(w,'a',a,'wildInvite',[...args,'grid'],t,roll)
  const code=w.marches[a.state.hunt.active].code
  worldCommand(w,'b',b,'wildLocate',[code],t,roll)
  expect(worldCommand(w,'b',b,'wildJoin',[...args,code,'grid'],t,roll)).toContain('双军已出发')
  advance(w,t+100000,roll)
  deliver(w,'a',a);deliver(w,'b',b)
  for(const g of [a,b]){
    const r=g.state.reports[0],c=r.casualties
    expect(g.state.lastArmy).toEqual(army)
    expect(r.joint.rows).toEqual(a.state.reports[0].joint.rows)
    expect(r.player+c.heavy+c.light+c.dead).toBe(4000)
    expect(g.restorePlan().reduce((n:number,p:any)=>n+p.amount,0)).toBe(c.dead)
  }
})
