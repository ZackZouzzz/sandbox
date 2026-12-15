import {it,expect} from 'vitest'
import {openGame,command,advance,deliver,newWorld,worldCommand,worldView} from '../src/core/server-game'
import {weeklyStart,gridAdvice,weeklyEvidence} from '../src/core/systems/east-weekly'
import {riverPlans} from '../src/core/systems/weekly-orders'
import {campaignTrace,campaignState} from '../src/core/systems/grid-campaign'
import {Formation as G} from '../src/core/systems/grid'
const now=Date.parse('2026-12-15T03:45:00Z'),week=weeklyStart(now),team=[9,1,12]
function role(){
  const g=openGame(null),s=g.state
  s.campaign.hefei=true;s.levels.town=6;s.owned=[...team,2,3,4]
  s.heroProgress={9:{level:5},1:{level:5},12:{level:5}}
  return g
}
const finish=(m:any)=>({start:m.start,round:m.rounds.length+1,finish:true})
const fire='weekly-fire',plan=riverPlans[fire]
it('周首胜限九宫，周内刷新、重发和跨周旧军令不会重复计分',()=>{
  const g=role(),s=g.state,{wood,elite}=s.wallet
  const args=[week,fire,plan.formation,plan.army,team]
  command(g,'weeklyGrid',[...args.slice(0,4),team.slice(0,2)],null,now)
  expect(g.eastWeek(now).battle).toBeFalsy()
  command(g,'weeklyGrid',args,null,now)
  const m=g.eastWeek(now).battle,state=campaignState(m.grid),order=G.order(state,0)
  const cmd={start:m.start,round:1,id:order.id,aim:order.aim,slots:state.units.slice(0,7).map((v:any)=>v.slot),ultimate:false}
  g.weeklyOrder(cmd,now)
  const h=openGame(s)
  h.weeklyOrder(cmd,now+1)
  expect(h.eastWeek(now).battle.rounds).toHaveLength(1)
  expect(()=>command(h,'weeklyFight',args,null,now+2)).toThrow('未知指令')
  expect(h.eastWeek(now).cleared).toBe(0)
  const end=finish(m)
  command(h,'weeklyOrder',[end],null,now+3)
  command(h,'weeklyOrder',[end],null,now+4)
  expect(h.eastWeek(now).stages[fire].attempts).toBe(1)
  command(h,'weeklyGrid',args,null,now+5)
  h.weeklyOrder(finish(h.eastWeek(now).battle),now+5)
  expect(h.eastWeek(now).stages[fire].attempts).toBe(2)
  expect(h.state.wallet).toMatchObject({wood:wood+60,elite:elite+1})
  command(h,'weeklyGrid',args,null,now+6)
  const old=h.eastWeek(now).battle,next=h.eastWeek(now).ends
  h.weeklyOrder(finish(old),next)
  expect(h.eastWeek(next).cleared).toBe(0)
  expect(h.eastWeek(next).battle).toBeUndefined()
  expect(h.state.wallet.elite).toBe(elite+1)
})
it('三关识别不同兵阵，反制减少实际战损，托管试算与重打一致',()=>{
  const g=role(),s=g.state,army={spear:8,horse:26,engineer:8,bow:6}
  let t=now
  const run=(id:string,form:string,a:any,ids=team)=>{
    g.weeklyGrid(week,id,form,a,ids,++t)
    const m=g.eastWeek(t).battle
    g.weeklyOrder(finish(m),++t)
    return g.eastWeek(t).stages[id].last
  }
  for(const [i,stage] of g.eastWeek(now).entries.entries()){
    const p=riverPlans[stage.id],a=run(stage.id,['square','wedge','crane'][i],army)
    expect(weeklyEvidence(a).join()).toContain('敌军增伤')
    const b=run(stage.id,p.formation,p.army)
    expect(b.player).toBeGreaterThan(a.player)
    expect(b.outcome).toBe('win')
    expect(weeklyEvidence(b).every((v:string)=>v.includes('已反制'))).toBe(true)
    expect(campaignTrace(b.grid)[1].casts.find((c:any)=>c.id>=7).name).toBe(p.skill)
    const advice=Array.from(gridAdvice(g,(globalThis as any).SanguoBattle,stage,a)).filter((x:any)=>x?.saved)
    expect(advice.length).toBeGreaterThan(0)
    for(const row of advice as any[]){
      const trial=run(stage.id,row.formation,row.army,row.team)
      expect(trial.player-a.player).toBe(row.saved)
    }
  }
  expect(s.wallet.elite).toBe(5);expect(s.wallet.troops).toBe(0);expect(s.reports).toHaveLength(0)
})
const roll=()=>.42
for(const hp of [1,2,6,16]){
  it('共享军情剩 '+hp+' 人，九宫野战或约战的伤害、合报和归营守恒',()=>{
    const w=newWorld(now,roll),n=w.nodes.find((x:any)=>x.kind===(hp>6?'rebel':'raider'))
    n.hp=hp
    const army={spear:800,horse:400,engineer:200,bow:400},party=[n.id,n.generation,army,'wedge',team],roles=[role(),role()]
    for(const g of roles){g.state.units={...army};g.state.wallet.troops=1800;g.saveExpeditionTeam(0,team)}
    const send=(i:number,op:string,args:unknown[])=>worldCommand(w,'actor'+i,roles[i],op,args,now,roll)
    const solo=hp===1
    if(solo)send(0,'wildDispatch',[...party,'attack',null,'grid'])
    else{
      send(0,'wildInvite',[...party,'grid'])
      const code=worldView(w,'actor0',roles[0],now,army,null).rally.code
      send(1,'wildLocate',[code])
      send(1,'wildJoin',[...party,code,'grid'])
    }
    advance(w,now+150000,roll)
    let total=0
    for(const [i,g] of roles.slice(0,solo?1:2).entries()){
      expect(deliver(w,'actor'+i,g)).toBe(true)
      expect(deliver(w,'actor'+i,g)).toBe(false)
      const r=g.state.reports[0],last=campaignState(r.grid)
      expect(G.total(r.grid.opening,1)).toBe(r.opponent.troops)
      expect(last.units.every((u:any)=>u.hp>=0)).toBe(true)
      expect(G.total(last,0)).toBe(g.state.wallet.troops-(g.state.hunt.history[0].reward.recruits||0))
      total+=r.opponent.troops-r.enemy
      if(!solo){
        expect(r.joint.rows[i].damage).toBe(r.opponent.troops-r.enemy)
        expect(r.joint.rows[i].loss).toBe(r.count-r.player)
        expect(r.joint.rows).toEqual(roles[0].state.reports[0].joint.rows)
      }
    }
    expect(total).toBe(hp-n.hp)
  })
}
