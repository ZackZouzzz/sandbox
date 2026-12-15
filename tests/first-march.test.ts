import {expect,it} from 'vitest'
import {initGame} from '../src/core/game'
import {initBattle} from '../src/core/battle'
import {command} from '../src/core/server-game'

initBattle()
function campaign(){
  let disk=''
  const boot=()=>initGame({read:()=>disk||null,write:(v:string)=>{disk=v}},false)
  return {boot}
}
it('首战主按钮串起招将、征兵、收粮、混编、出征与战报，刷新和旧按钮不会重复执行',()=>{
  const c=campaign();let g=c.boot(),t=Date.now()
  const act=(code:string)=>{
    expect(g.guideStep(t)?.code).toBe(code)
    expect(command(g,'guideAct',[code],()=>.48,t)).toBeTruthy()
    const snapshot=JSON.stringify(g.state)
    command(g,'guideAct',[code],()=>.48,t)
    expect(JSON.stringify(g.state)).toBe(snapshot)
  }
  act('recruit');expect(g.state.owned).toHaveLength(1)
  act('officers');expect(g.state.owned).toHaveLength(3)
  act('train-spear');g=c.boot()
  expect(g.guideStep(t)?.waiting).toBe(true)
  t=g.state.jobs.camp.end;act('collect-spear')
  act('train-bow');if(g.guideStep(t)?.code==='gather-farm')act('gather-farm')
  t=g.state.jobs.camp.end;act('collect-bow')
  const next=g.guideStep(t)!
  expect(next.description).toContain(g.heroes[g.state.owned[0]].name)
  act('dispatch');expect(g.state.mission).toMatchObject({army:next.army,formation:'wedge',targetId:'bandits'})
  g=c.boot();expect(g.guideStep(t)?.code).toBe('resume')
  expect(g.state.mission.grid.opening.units).toHaveLength(14)
  expect(g.expeditionTeams()[0]).toEqual(g.state.owned)
  g.settleBattle(g.state.mission.end);expect(g.guideStep(t)?.code).toBe('report')
  g.finishGuide();g=c.boot();expect(g.guideStep(t)).toBeNull();expect(g.state.reports).toHaveLength(1)
})
it('缺券缺两种资源时能靠免费生产走出死局，手动完成的训练也能接上',()=>{
  const g=campaign().boot();Object.assign(g.state.wallet,{orders:0,food:0,wood:0})
  const t=g.state.jobs.farm.end+120000
  for(const code of ['officers','gather-farm','gather-forest','train-spear']){
    expect(g.guideStep(t)?.code).toBe(code);g.guideAct(code,t)
  }
  g.work('camp',g.state.jobs.camp.end,'spear')
  expect(g.state.wallet.troops).toBe(500)
  expect(['gather-farm','train-bow','dispatch']).toContain(g.guideStep(t)?.code)
  g.finishGuide();expect(g.guideAct('dispatch',t)).toBe('')
})

