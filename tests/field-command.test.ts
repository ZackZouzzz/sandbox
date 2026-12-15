import {campaignState,campaignTrace} from '../src/core/systems/grid-campaign'
import {Formation as G} from '../src/core/systems/grid'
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
function orders(m:any,now:number){
  const s=campaignState(m.grid,now)
  const one=(force:number)=>{
    const o=G.order(s,0,force)
    return {...o,ultimate:!!o.ultimate,slots:s.units.slice(force*7,force*7+7).map((u:any)=>u.slot)}
  }
  return {start:m.start,round:s.round,...one(0),...(s.joinedRound?{aid:one(2)}:{})}
}
test('两队独立下令、换位和战损结算，敌军只行动一次，拒绝冒用主将或跳过援军',()=>{
  let g=start()
  attack(g,0,'hanzhong-woods')
  const lead=g.state.mission
  const send=()=>command(g,'issueField',['aid',lead.targetId,1,'crane',army,lead.start],dice,lead.arrive+500)
  expect(send()).toContain('增援')
  expect(lead.grid.opening.field.bonus).toBe(0)
  const food=g.state.wallet.food
  send();expect(g.state.wallet.food).toBe(food)
  const time=lead.aid.arrive,cmd:any=orders(lead,time)
  expect(g.issueGrid(cmd,time-1)).toBe('')
  expect(g.issueGrid({...cmd,aid:undefined},time)).toBe('')
  expect(g.issueGrid({...cmd,aid:{...cmd.aid,id:cmd.id}},time)).toBe('')
  expect(g.issueGrid({...cmd,aid:{...cmd.aid,slots:Array(7).fill(0)}},time)).toBe('')
  expect(lead.rounds).toHaveLength(0)
  for(const o of [cmd,cmd.aid])[o.slots[3],o.slots[5]]=[o.slots[5],o.slots[3]]
  expect(g.issueGrid(cmd,time)).toBeTruthy()
  expect(g.issueGrid(cmd,time)).toBe('')
  const trace=campaignTrace(lead.grid)
  expect(trace[0].snap.units[17].slot).toBe(cmd.aid.slots[3])
  expect(trace[0].snap.units[3].slot).toBe(cmd.slots[3])
  expect(trace[1].casts.map((c:any)=>c.id)).toEqual([cmd.id,expect.any(Number),cmd.aid.id])
  expect(lead.aid.player).toBeLessThan(lead.aid.count)
  g=openGame(JSON.parse(JSON.stringify(g.state)))
  const m=g.state.mission
  expect(JSON.stringify(campaignTrace(m.grid))).toBe(JSON.stringify(trace))
  const turn=campaignState(m.grid,time+1)
  expect(G.front(turn)).toBe(0)
  expect(turn.rest[2]).toBe(cmd.aid.id-14)
  expect(g.issueGrid({start:m.start,round:2,finish:true},time+2)).toBeTruthy()
  g.settleBattle(m.end)
  const r=g.state.reports[0]
  expect(r.aid.slot).toBe(1)
  expect(r.kills+r.aid.kills).toBe(r.opponent.troops-r.enemy)
  for(const squad of [r,r.aid]){
    expect(squad.kills).toBeGreaterThan(0)
    expect(squad.awards).toHaveLength(3)
    const c=squad.casualties
    expect(c.light+c.heavy+c.dead).toBe(squad.count-squad.player)
    expect(total(squad.playerUnits)).toBe(squad.player)
  }
  expect(total(g.field.available())).toBe(10000-r.count+r.player-r.aid.count+r.aid.player)
  expect(g.state.wallet.troops).toBe(total(g.state.units))
  expect(g.field.busy(slot(1))).toBe('')
  const saved=JSON.stringify(g.state)
  expect(g.settleBattle(m.end+1000)).toBe('')
  expect(JSON.stringify(g.state)).toBe(saved)
})
test('中途增援，抵达前的轮次原样回放，跨刷新托管时加入',()=>{
  const g=start()
  attack(g,0,'qishan-quarry')
  const m=g.state.mission
  expect(g.issueGrid(orders(m,m.arrive),m.arrive)).toBeTruthy()
  const before=JSON.stringify(m.grid.frames)
  expect(g.issueField('aid',m.targetId,1,'square',army,m.start,m.arrive+1)).toContain('增援')
  expect(campaignState(m.grid,m.aid.arrive-1).units).toHaveLength(14)
  expect(campaignState(m.grid,m.aid.arrive).units).toHaveLength(21)
  const h=openGame(g.state)
  h.settleBattle(m.end+1)
  const r=h.state.reports[0],frames=campaignTrace(r.grid)
  expect(JSON.stringify(r.grid.frames.filter((f:any)=>f.round===1))).toBe(before)
  expect(frames.every((f:any)=>f.snap.units.length===(f.round===1?14:21))).toBe(true)
  expect(r.aid.joinedRound).toBe(2)
  expect(r.grid.timeout).toBe(true)
})
test('援军未到先结战，无援军战功或兵损',()=>{
  const g=start()
  attack(g,0,'bandits')
  const m=g.state.mission
  g.issueField('aid',m.targetId,1,'square',army,m.start,m.arrive)
  finish(g,m,m.arrive+1)
  g.settleBattle(m.end)
  expect(m.aid.awards).toBeUndefined()
  expect(m.aid.casualties).toBeUndefined()
  expect(campaignState(m.grid,m.end+20000).units).toHaveLength(14)
  expect(g.state.wallet.troops).toBe(10000-m.count+m.player)
})
test('自动行军增援转为九宫，已开战不改写结果',()=>{
  const g=start()
  g.deploy('hanzhong-woods','square',1800,t,dice,army,slot(0))
  const m=g.state.mission
  expect(g.issueField('aid',m.targetId,1,'square',army,m.start,m.arrive)).toContain('关闭')
  expect(g.issueField('aid',m.targetId,1,'square',army,m.start,t+1)).toContain('增援')
  expect(m.outcome).toBeUndefined()
  expect(m.grid.relief.units).toHaveLength(7)
  g.settleBattle(m.end)
  expect(g.state.reports[0].supportPlan).toBeUndefined()
  expect(g.state.reports[0].aid.awards).toHaveLength(3)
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

test('旧版掩护存档保留原战果，不给未上阵的援军追记军功和伤亡',()=>{
  const g=start()
  attack(g,0,'bandits')
  const m=g.state.mission
  m.aid={kind:'aid',slot:1,team:slot(1).map(g.commandProfile),army,count:1800,percent:30,arrive:m.arrive}
  m.grid.opening.field.bonus=.30
  delete m.supportPlan
  const h=openGame(JSON.parse(JSON.stringify(g.state)))
  h.settleBattle(m.end+1)
  const r=h.state.reports[0]
  expect(r.grid.opening.field.bonus).toBeCloseTo(.30)
  expect(r.aid.awards).toBeUndefined()
  expect(r.aid.casualties).toBeUndefined()
  expect(h.state.wallet.troops).toBe(10000-r.count+r.player)
  expect(campaignTrace(r.grid).every((f:any)=>f.snap.units.length===14)).toBe(true)
})

test('主力溃败时援军可独立指挥，敌军转向援军',()=>{
  const g=start()
  attack(g,0,'qishan-quarry')
  const m=g.state.mission
  g.issueField('aid',m.targetId,1,'square',army,m.start,t+1)
  const s=campaignState(m.grid,m.arrive+10000)
  s.round=2
  for(const u of s.units.slice(0,7))u.hp=0
  expect(G.front(s)).toBe(2)
  const frames=G.play(s,{id:null,aim:0,aid:G.autoOrder(s,true,2)})
  expect(frames.length).toBeGreaterThan(1)
  expect(frames.flatMap((f:any)=>f.fx).some((x:any)=>x.t>=14)).toBe(true)
  expect(frames.flatMap((f:any)=>f.fx).some((x:any)=>x.t<7||x.a<7)).toBe(false)
})

const site='chengdu-fields'
const postAt=(g:any,i:number,id=site,units=army)=>command(g,'issueField',['post',id,i,'square',units,0],dice,t)

test('烽火预警、提前迎敌与撤防互斥，旧驻军首次上线补发预警',()=>{
  const g=start()
  postAt(g,0)
  const p=g.state.posts[0]
  expect(p.raidAt-p.arrive).toBe(60000)
  expect(g.defendPost(p.serial,p.arrive-1)).toBe('')
  delete p.raidAt
  const h=openGame(g.state),now=t+86400000
  h.reconcile(now)
  expect(h.state.posts[0].raidAt).toBe(now+60000)
  expect(h.state.mission).toBeNull()
  expect(command(h,'defendPost',[p.serial],dice,now)).toContain('来袭')
  expect(h.recallPost(p.serial,now)).toBe('')
  expect(h.defendPost(p.serial,now)).toBe('')
  expect(h.field.coverage(site,now).percent).toBe(0)
  expect(h.issueField('post',site,2,'square',army,0,now)).toContain('交战')
  expect(h.field.unitsOut()).toHaveLength(1)
  expect(g.recallPost(p.serial,p.arrive)).toBeTruthy()
  g.reconcile(now)
  expect(g.state.mission).toBeNull()
  expect(g.state.posts).toHaveLength(0)
})

test('两支驻军交战中再调一队，分阵、兵力、击退和战功守恒，回放不重算',()=>{
  let g=start()
  g.state.territory['qishan-quarry']=t-10000
  const id='qishan-quarry'
  postAt(g,0,id);postAt(g,1,id)
  const due=g.state.posts[0].raidAt
  attack(g,4,'bandits',due-1)
  const original=g.state.mission
  g.reconcile(due-1)
  expect(g.state.wings).toHaveLength(0)
  g.reconcile(due)
  const m=g.state.wings[0]
  expect(g.state.mission).toBe(original)
  expect(g.field.unitsOut()).toHaveLength(3)
  expect(m.opponent.name).toBe('破垒重营')
  expect(m.grid.opening.field.wall).toBe(true)
  expect(g.issueGrid(orders(m,due),due)).toBeTruthy()
  expect(m.rounds[0].field).toContain('城墙减伤')
  expect(campaignTrace(m.grid).some((f:any)=>f.fx.some((v:any)=>v.reason.includes('城墙减伤')))).toBe(true)
  const previous=JSON.stringify(m.grid.frames)
  expect(g.issueField('aid',id,2,'crane',army,m.start,due+1)).toContain('增援')
  expect(g.issueField('aid',id,3,'wedge',army,m.start,due+2)).toContain('关闭')
  const now=m.flank.arrive,s=campaignState(m.grid,now)
  expect(s.units).toHaveLength(28)
  expect(G.front(s)).toBe(3)
  expect(s.round).toBe(2)
  const cmd:any=orders(m,now)
  cmd.flank={...G.order(s,0,3),slots:s.units.slice(21).map((u:any)=>u.slot),ultimate:false}
  expect(g.issueGrid(cmd,now-1)).toBe('')
  expect(g.issueGrid({...cmd,flank:cmd.aid},now)).toBe('')
  expect(g.issueGrid({...cmd,flank:undefined},now)).toBe('')
  expect(g.issueGrid(cmd,now)).toBeTruthy()
  expect(g.issueGrid(cmd,now)).toBe('')
  expect(JSON.stringify(m.grid.frames.filter((f:any)=>f.round===1))).toBe(previous)
  expect(m.rounds[1].flank).toBeTruthy()
  g=openGame(g.state)
  const live=g.state.wings[0]
  if(!live.outcome)g.issueGrid({start:live.start,round:3,finish:true},now+1)
  expect(live.outcome).toBe('win')
  const before=g.state.wallet.stone
  g.settleBattle(live.end)
  const r=g.state.reports[0],all=[r,r.aid,r.flank]
  expect(g.state.wallet.stone).toBe(before+r.loot.stone)
  expect(g.state.mission.start).toBe(original.start)
  expect(g.state.mission.rounds).toHaveLength(0)
  expect(all.reduce((n,r)=>n+r.kills,0)).toBe(r.opponent.troops-r.enemy)
  expect(all.reduce((n,r)=>n+r.xp,0)).toBe(31)
  for(const squad of all){
    expect(squad.awards).toHaveLength(3)
    const c=squad.casualties
    expect(c.light+c.heavy+c.dead).toBe(squad.count-squad.player)
    expect(squad.player).toBe(total(squad.playerUnits))
    const post=g.state.posts.find((p:any)=>p.slot===squad.slot)
    if(squad.held)expect(post.army).toEqual(squad.playerUnits)
    else expect(post).toBeUndefined()
  }
  expect(g.field.busy(slot(2))).toBe('')
  expect(g.state.wallet.troops).toBe(10000-all.reduce((n,r)=>n+r.count-r.player,0))
  expect(total(g.state.units)).toBe(g.state.wallet.troops)
  expect(total(g.field.available())).toBe(g.state.wallet.troops-1800-g.state.posts.reduce((n:number,p:any)=>n+p.count,0))
  const frames=campaignTrace(r.grid)
  expect(frames.every((f:any)=>f.snap.units.length===(f.round===1?21:28))).toBe(true)
  const h=openGame(g.state)
  expect(h.settleBattle(live.end+1)).toBe('')
  expect(h.state.wallet).toEqual(g.state.wallet)
  expect(h.state.heroProgress).toEqual(g.state.heroProgress)
  expect(JSON.stringify(campaignTrace(h.state.reports[0].grid))).toBe(JSON.stringify(frames))
})
test('离线只补一次守城，胜后幸存者仍锁定，撤防重派不能跳过休整',()=>{
  const g=start()
  postAt(g,0)
  const now=t+86400000
  g.reconcile(now);g.settleBattle(now)
  const r=g.state.reports[0]
  expect(r.grid.timeout).toBe(true)
  expect(r.outcome).toBe('win')
  expect(r.kills).toBe(r.opponent.troops-r.enemy)
  expect(g.state.posts).toHaveLength(1)
  const p=g.state.posts[0]
  expect(p.count).toBe(r.player)
  expect(p.raidAt).toBe(now+960000)
  expect(g.field.busy(slot(0))).toBeTruthy()
  expect(g.defendPost(p.serial,now)).toBe('')
  g.reconcile(now);g.settleBattle(now)
  expect(g.state.reports).toHaveLength(1)
  g.recallPost(p.serial,now+1);g.reconcile(now+4000)
  g.issueField('post',site,0,'square',army,0,now+4100)
  expect(g.defendPost(g.state.posts[0].serial,now+16000)).toBe('')
})
test('小队失守后保留土地，迟到的援军没有兵损和奖励',()=>{
  const g=start()
  postAt(g,0,site,{spear:300,horse:0,bow:0,engineer:0})
  const p=g.state.posts[0],time=p.arrive
  g.defendPost(p.serial,time)
  const m=g.state.mission
  g.issueField('aid',site,1,'crane',army,m.start,time+1)
  finish(g,m,time+2)
  g.settleBattle(m.end)
  expect(m.outcome).toBe('loss')
  expect(m.aid.awards).toBeUndefined()
  expect(m.aid.casualties).toBeUndefined()
  expect(m.loot).toEqual({})
  expect(g.state.posts).toHaveLength(0)
  expect(g.state.territory[site]).toBe(t-100000)
  expect(g.state.wallet.troops).toBe(9700+m.player)
  expect(g.field.available()).toEqual(g.state.units)
})
