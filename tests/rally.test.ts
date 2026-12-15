import {expect,it} from 'vitest'
import {openGame} from '../src/core/server-game'
import {advance,deliver,newWorld,worldCommand,worldView} from '../src/server/wilds/world'

const at=1000000,roll=()=>.43,army={spear:1800,horse:0,bow:0,engineer:0},riders={spear:0,horse:1800,bow:0,engineer:0}
function rig(kind='rebel'){
  const world=newWorld(at,roll),node=world.nodes.find((n:any)=>n.kind===kind)!
  if(kind==='chief'){node.status='idle';node.due=0}
  function role(){
    const g=openGame(null);g.state.owned=[0,1,2];g.saveExpeditionTeam(0,g.state.owned);g.state.units={...army,horse:1800};g.state.wallet.troops=3600
    g.state.hunt={active:null,history:[],tokens:0,iron:0,scouts:{east:{ready:0,until:at+999999}}}
    return g
  }
  const roles=[role(),role(),role()]
  const cmd=(i:number,op:string,args:any[],t=at)=>worldCommand(world,'actor'+i,roles[i],op,args,t,roll)
  const party=[node.id,node.generation,army,'square',[0,1,2]],join=[node.id,node.generation,riders,'crane',[0,1,2]]
  const view=(i:number)=>worldView(world,'actor'+i,roles[i],at,army,null)
  return {world,node,roles,cmd,party,join,view}
}
for(const kind of ['raider','rebel','chief']){
 it(kind+' 独立两队等待、共享伤害、战损、个人实收与重登',()=>{
   const {world,node,roles,cmd,party,join,view}=rig(kind)
   cmd(0,'wildInvite',party)
   expect(view(2).rally).toBeNull();expect(view(2).marches).toHaveLength(0)
   const code=view(0).rally.code
   expect(cmd(1,'wildJoin',[...join,code])).toContain('重新核对')
   cmd(1,'wildLocate',[code]);cmd(1,'wildJoin',[...join,code],at+500)
   expect(cmd(2,'wildJoin',[...join,code])).toContain('重新核对')
   const pair=view(0).rally.parties
   expect(pair.map((x:any)=>x.mine)).toEqual([true,false]);expect(pair[1].landing).toBeLessThan(pair[0].landing)
   expect(view(1).rally.parties.map((x:any)=>x.mine)).toEqual([false,true])
   advance(world,pair[1].landing,roll);expect(view(0).rally.parties[1].phase).toBe('rallyWait')
   const hp=node.hp
   advance(world,pair[0].landing+10000,roll)
   for(const [i,g] of roles.slice(0,2).entries()){
     const previous=JSON.parse(JSON.stringify(g.state))
     expect(deliver(world,'actor'+i,g)).toBe(true)
     expect(deliver(world,'actor'+i,g)).toBe(false)
     const report=g.state.reports[0],j=report.joint,row=j.rows[i]
     expect(j.before).toBe(hp);expect(j.after).toBe(hp-j.rows[0].damage-j.rows[1].damage)
     expect(row.no).toBe(j.self);expect(row.loss).toBe(report.count-report.player)
     expect(row.damage).toBe(report.opponent.troops-report.enemy)
     expect(previous.wallet.troops-g.state.wallet.troops).toBe(row.loss)
     for(const key of ['food','wood','stone'])expect(g.state.wallet[key]-previous.wallet[key]).toBe(row.reward[key]||0)
     expect(g.state.hunt.iron).toBe(row.reward.iron||0)
     expect(g.heroRecord(0).xp).toBe(row.reward.xp||0)
     expect(openGame(g.state).state.reports[0].joint).toEqual(j)
   }
   expect(roles[0].state.reports[0].joint.rows).toEqual(roles[1].state.reports[0].joint.rows)
 })
}
it('撤回、过期与抢先清怪均解散退粮，旧码不会重发',()=>{
 const {world,roles,cmd,party,view}=rig('raider'),g=roles[0],food=g.state.wallet.food
 cmd(0,'wildInvite',party);const code=view(0).rally.code
 expect(cmd(1,'wildCancel',[code])).toContain('只能')
 cmd(0,'wildCancel',[code]);cmd(0,'wildCancel',[code]);expect(g.state.wallet.food).toBe(food)
 cmd(0,'wildInvite',party);advance(world,at+300001,roll);deliver(world,'actor0',g)
 expect(g.state.hunt.active).toBeNull();expect(g.state.wallet.food).toBe(food)
 cmd(0,'wildInvite',party,at+300010);cmd(1,'wildDispatch',[...party,'attack',null],at+300020)
 advance(world,at+350000,roll);deliver(world,'actor0',g);expect(g.state.hunt.active).toBeNull();expect(g.state.wallet.food).toBe(food)
})
