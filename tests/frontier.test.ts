import {expect,it} from 'vitest'
import {initGame} from '../src/core/game.js'
import {initBattle} from '../src/core/battle.js'

function game(){
  initBattle()
  let save:string|null=null
  const boot=()=>initGame({read:()=>save,write:(v:string)=>{save=v}},false)
  return {boot,g:boot(),b:(globalThis as any).SanguoBattle}
}

it('首战后按占地、升级、破关推进，旧档接续且只结算一次',()=>{
  const {g,boot,b}=game(),s=g.state
  expect(g.frontPlan()).toBeNull()
  s.owned=[1,2,3];g.saveExpeditionTeam(0,s.owned);for(const i of s.owned)s.heroProgress[i]={level:5};s.units.spear=s.wallet.troops=4000
  let now=Date.now()
  function win(id:string){
    const form=Object.keys(b.formations).find(k=>b.formations[k].beats===b.targets[id].formation)
    g.marchGrid(id,form,{...s.units},s.owned,null,now)
    g.issueGrid({start:s.mission.start,round:1,finish:true},s.mission.arrive)
    expect(g.frontPlan()?.action.op||'mission').toBe('mission')
    expect(s.mission.outcome).toBe('win')
    now=s.mission.end+1;expect(g.settleBattle(now)).toBeTruthy()
  }
  win('bandits');g.finishGuide();g.frontPreference('west')
  expect(g.frontPlan(now).action.id).toBe('chengdu-fields');win('chengdu-fields')
  expect(g.frontPlan(now).canPact).toBe(true);g.chooseRegionPact('west','patrol')
  expect(g.frontPlan(now).action.id).toBe('hanzhong-woods');win('hanzhong-woods')
  expect(g.frontPlan(now).action.op).toBe('upgrade')
  s.wallet.wood=s.wallet.stone=0
  expect(g.frontPlan(now).action.op).toBe('work')
  for(let i=0;i<10&&g.frontPlan(now).action.op==='work';i++){
    const id=g.frontPlan(now).action.id;now=Math.max(now,s.jobs[id].end);g.work(id,now)
  }
  expect(g.frontPlan(now).action.op).toBe('upgrade');g.upgrade('town')
  expect(g.frontPlan(now).title).toContain('关卡可攻')
  s.wallet.troops=s.units.spear=g.troopCap()
  const tickets=s.wallet.elite
  win('jiange')
  const next=boot()
  expect(next.state.wallet.elite).toBe(tickets+2)
  expect(next.frontPlan(now).focus.id).toBe('central')
  expect(next.settleBattle(now)).toBe('')
  next.frontPreference('east');next.frontPreference('hide')
  expect(boot().frontPlan(now)).toMatchObject({complete:1,focus:{id:'east'},collapsed:true})
  next.state.campaign.xiangyang=next.state.campaign.hefei=true
  expect(next.frontPlan(now)).toMatchObject({complete:3,action:{op:'map'}})
})
it('缺兵缺资源引到免费生产，讨寇占用显示行军入口',()=>{
  const {g}=game(),s=g.state
  s.guideDone=true;s.territory['jiangling-fields']=Date.now();s.wallet.food=s.wallet.wood=0
  let t=Date.now()
  for(let i=0;i<12&&s.wallet.troops===0;i++){
    const a=g.frontPlan(t).action;expect(a.op).toBe('work')
    if(a.disabled)t=Math.max(t,s.jobs[a.id].end)
    else g.work(a.id,t,'spear')
  }
  expect(s.wallet.troops).toBeGreaterThanOrEqual(6)
  expect(g.frontPlan(t).action.id).toBe('wan-quarry')
  s.hunt={active:{}};expect(g.frontPlan(t).action.op).toBe('hunt')
})

