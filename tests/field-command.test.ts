import {test,expect} from 'vitest'
import {openGame,command,newWorld,worldCommand,advance,deliver} from '../src/core/server-game'

const t=Date.now(),dice=()=>.36
const army={spear:800,horse:400,bow:500,engineer:100}
const slot=(n:number)=>[n*3,n*3+1,n*3+2]
const total=(a:Record<string,number>)=>Object.values(a).reduce((s,n)=>s+n,0)
function start(){
  const g:any=openGame(null,true),s=g.state
  s.owned=Array.from({length:15},(_,i)=>i)
  s.territory['chengdu-fields']=t-100000
  s.levels.town=5;s.wallet.food=16000
  s.units={spear:4200,horse:2000,bow:2700,engineer:1100};s.wallet.troops=10000
  for(let i=0;i<5;i++)g.saveExpeditionTeam(i,slot(i))
  return g
}
const attack=(g:any,i:number,id:string,now=t)=>command(g,'marchGrid',[id,'square',army,slot(i),null],dice,now)
const finish=(g:any,m:any,now:number)=>g.issueGrid({start:m.start,round:1,finish:true},now)
test('五队独立调度，锁兵锁将，跨刷新指挥第二支队伍，回营顺序与出征无关',()=>{
  let g=start()
  const targets=['bandits','hanzhong-woods','qishan-quarry','chaisang-woods','jiangling-fields']
  for(let i=0;i<5;i++){
    expect(attack(g,i,targets[i])).toContain('前往')
    expect(g.state.mission.slot).toBe(i)
  }
  expect(new Set(g.field.attacks().map((m:any)=>m.start)).size).toBe(5)
  expect(g.field.available()).toEqual({spear:200,horse:0,bow:200,engineer:600})
  g=openGame(g.state)
  const which=g.state.wings[1],time=t+13000
  expect(finish(g,which,time)).toBeTruthy()
  expect(finish(g,which,time)).toBe('')
  expect(g.state.mission.rounds).toHaveLength(0)
  g.settleBattle(time+3600)
  expect(g.state.reports[0].slot).toBe(1)
  expect(g.field.attacks()).toHaveLength(4)
  expect(g.field.busy(slot(1))).toBe('')
  expect(g.field.busy(slot(2))).toBeTruthy()
  g=openGame(g.state)
  g.settleBattle(t+500000)
  expect(g.field.attacks()).toHaveLength(0)
  expect(g.state.reports).toHaveLength(5)
  expect(g.settleBattle(t+600000)).toBe('')
  const loss=g.state.reports.reduce((n:number,r:any)=>n+r.count-r.player,0)
  expect(total(g.state.units)).toBe(10000-loss)
  expect(g.state.wallet.troops).toBe(total(g.state.units))
})
test('锁定已派将领和兵种数量，拒绝重复攻击及绕过编制',()=>{
  const g=start(),s=g.state
  g.saveExpeditionTeam(3,[0,10,12])
  attack(g,0,'bandits')
  const food=s.wallet.food
  expect(attack(g,1,'bandits')).toContain('已有部队')
  expect(g.marchGrid('liangdao','square',army,[0,10,12],null,t)).toContain('在外')
  expect(g.marchGrid('liangdao','square',{...army,engineer:1010},slot(1),null,t)).toContain('占用')
  expect(g.saveExpeditionTeam(0,[])).toContain('归营')
  expect(g.deploy('rival','wedge',800,t,dice)).toContain('三人编队')
  expect(g.field.attacks()).toHaveLength(1)
  expect(s.wallet.food).toBe(food)
})
test('驻防抵达后同战区受益，撤防途中仍占用，回营后可调动',()=>{
  let g=start()
  const post=(id:string)=>command(g,'issueField',['post',id,0,'crane',army,0],dice,t)
  expect(post('hanzhong-woods')).toContain('只能')
  expect(post('chengdu-fields')).toContain('驻防')
  g=openGame(g.state)
  const p=g.state.posts[0]
  expect(g.field.coverage('liangdao',p.arrive-1).percent).toBe(0)
  expect(g.field.coverage('liangdao',p.arrive).percent).toBe(7)
  expect(g.field.coverage('huochuan',p.arrive).percent).toBe(0)
  attack(g,1,'liangdao',p.arrive)
  expect(g.state.mission.grid.opening.field.bonus).toBeCloseTo(.07)
  expect(g.recallPost(p.serial,p.arrive+1000)).toContain('撤防')
  expect(g.recallPost(p.serial,p.arrive+1000)).toBe('')
  expect(g.field.coverage('liangdao',p.arrive+1000).percent).toBe(0)
  g.reconcile(p.end-1);expect(g.field.busy(slot(0))).toBeTruthy()
  g.reconcile(p.end);expect(g.field.busy(slot(0))).toBe('')
  expect(g.state.loadouts[0]).toEqual({formation:'crane',army})
})
test('首轮前增援，抵达前不能下令，支援只计一次并随主力归营',()=>{
  let g=start()
  attack(g,0,'hanzhong-woods')
  const lead=g.state.mission
  const send=()=>command(g,'issueField',['aid','hanzhong-woods',1,'square',army,lead.start],dice,lead.arrive+500)
  expect(send()).toContain('增援')
  expect(lead.grid.opening.field.bonus).toBeCloseTo(.30)
  const food=g.state.wallet.food
  send();expect(g.state.wallet.food).toBe(food)
  expect(finish(g,lead,lead.arrive-1)).toBe('')
  g=openGame(g.state)
  finish(g,lead,lead.arrive)
  g.settleBattle(lead.arrive+4000)
  expect(g.state.reports).toHaveLength(1)
  const r=g.state.reports[0]
  expect(r.aid.slot).toBe(1)
  expect(total(g.field.available())).toBe(10000-r.count+r.player)
  expect(g.field.busy(slot(1))).toBe('')
})
test('自动交战增援沿用随机序列，战斗已开始不改写结果',()=>{
  const g=start()
  g.deploy('hanzhong-woods','square',1800,t,dice,army,slot(0))
  const m=g.state.mission,old=m.player
  expect(g.issueField('aid',m.targetId,1,'square',army,m.start,m.arrive,dice)).toContain('关闭')
  expect(g.issueField('aid',m.targetId,1,'square',army,m.start,t+1,dice)).toContain('增援')
  expect(m.player).toBeGreaterThan(old)
  expect(m.aid.percent).toBe(30)
  g.settleBattle(m.end)
  expect(g.state.reports[0].supportPlan).toBeUndefined()
})
test('天下讨寇可同时进攻两处，与主地图共享可用兵将和回营结算',()=>{
  const g=start(),s=g.state,w:any=newWorld(t,dice,2)
  const hunt=(node:number,team:number)=>worldCommand(w,'player',g,'wildDispatch',[w.nodes[node].id,1,army,'wedge',slot(team),'attack',null,'grid'],t,dice)
  attack(g,0,'liangdao')
  expect(hunt(0,0)).toContain('在外')
  expect(hunt(0,1)).toContain('出发')
  expect(hunt(1,2)).toContain('出发')
  expect(total(g.field.available())).toBe(4600)
  expect(attack(g,2,'bandits')).toContain('在外')
  advance(w,t+90000,dice);deliver(w,'player',g)
  expect(s.reports).toHaveLength(2)
  expect(s.hunt.active).toBeNull()
  expect(total(g.field.available())).toBe(s.wallet.troops-1800)
  expect(g.field.busy(slot(1))).toBe('')
  expect(g.field.busy(slot(0))).toBeTruthy()
})
