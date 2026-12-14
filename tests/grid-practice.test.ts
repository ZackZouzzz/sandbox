import {it,expect} from 'vitest'
import {Formation as G} from '../src/core/systems/grid'
import {gridDraft,generals,assignGuards,layouts,muster,issue,troops} from '../src/core/systems/grid-army'
import {practicePresets} from '../src/core/systems/practice'

const pair=()=>[gridDraft(0),gridDraft(1)]
function simulate(drafts){
  let state=G.create(drafts)
  const trace=[]
  for(let n=0;!state.over&&n<8;n++){
    const order=G.autoOrder(state,true),input=structuredClone(state)
    const events=G.play(state,order)
    expect(events.length).toBeGreaterThan(0)
    expect(state).toEqual(input)
    let before=state
    for(const f of events){
      for(const u of f.snap.units){
        const loss=f.fx.filter(h=>h.t===u.id).reduce((sum,h)=>sum+h.loss,0)
        if(u.hp<0||u.hp>u.max||before.units[u.id].hp-u.hp!==loss)throw Error('回放与实际减员不符')
      }
      before=f.snap
    }
    trace.push(...events)
    state=G.next(events)
  }
  expect(state.over).toBeTruthy()
  expect(G.play(state,{id:0,aim:0})).toEqual([])
  for(const side of [0,1]){
    const losses=state.units.filter(v=>v.side===side).reduce((sum,u)=>sum+u.max-u.hp,0)
    const kills=state.units.filter(v=>v.side!==side).reduce((sum,u)=>sum+u.kills,0)
    expect(losses).toEqual(kills)
  }
  return {state,trace}
}
it('亲卫和独立队共用配兵，每一种兵力守恒，包括纯兵种和小队',()=>{
  for(let n=15;n<=100;n+=5)for(const kind in troops){
    const d=gridDraft(0)
    d.army={horse:0,spear:0,engineer:0,bow:0,[kind]:n}
    assignGuards(d)
    expect(issue(d)).toEqual('')
    expect(muster(d).reduce((sum,v)=>sum+v.max,0)).toBe(n)
    expect(muster(d).filter(v=>v.max&&v.type!==kind)).toEqual([])
  }
  for(const preset of Object.values(practicePresets)){
    const d=assignGuards({...gridDraft(0),army:preset.army})
    for(const [type,num] of Object.entries(d.army)){
      expect(muster(d).filter(u=>u.type===type).reduce((n,u)=>n+u.max,0)).toBe(num)
    }
  }
})
it('拒绝超额亲卫、重复武将、非法阵位和越权指定敌方出招',()=>{
  const drafts=pair(),s=G.create(drafts)
  expect(G.play(s,{id:7,aim:0})).toEqual([])
  expect(G.play(s,{id:2,aim:9})).toEqual([])
  expect(G.play(s,{id:null,aim:0})).toEqual([])
  drafts[0].guards[1].type='horse'
  expect(()=>G.create(drafts)).toThrow(/缺 5 人/)
  drafts[0].team[1]=drafts[0].team[0]
  expect(()=>G.create(drafts)).toThrow(/不同武将/)
  expect(()=>G.create(pair(),[layouts[0].slots,[1,1,2,3,4,5,6]])).toThrow()
})
it('武将战法跟随本人，换位改变范围，下回合休整，战中仅一次移动',()=>{
  const drafts=pair()
  drafts[0].team.reverse()
  const s=G.create(drafts)
  expect(G.skill(s.units[0])).toEqual('赤壁业火')
  expect(G.range(s,s.units[0],8)).toEqual([4,5,7,8])
  expect(G.range(s,s.units[2],0)).toEqual([1,4,7])
  G.move(s,7,6)
  expect(G.range(s,s.units[2],0)).toEqual([0,3,6])
  const next=G.next(G.play(s,{id:0,aim:0}))
  expect(G.play(next,{id:0,aim:0})).toEqual([])
  const v=G.army(next,0)[0]
  expect(G.move(next,v.slot,(v.slot+1)%9)).toBe(true)
  expect(G.move(next,v.slot,(v.slot+1)%9)).toBe(false)
})
it('20 将分别领兵并与镜像同场，对阵结束后击退与损失一致',()=>{
  const keys=Object.keys(generals)
  expect(keys).toHaveLength(20)
  keys.forEach((key,i)=>{
    const drafts=pair()
    for(const d of drafts){
      d.team=[key,keys[(i+1)%20],keys[(i+2)%20]]
      assignGuards(d)
    }
    const {state}=simulate(drafts)
    expect(state.units[0].skill).toEqual(state.units[7].skill)
  })
})
it('同阵容回放可复现，调整阵型影响战损',()=>{
  const drafts=pair()
  const initial=simulate(drafts)
  expect(simulate(drafts)).toEqual(initial)
  const scores=layouts.map((_,i)=>{
    drafts[0].layout=i
    const {state}=simulate(drafts)
    return [state.over,G.total(state,0),G.total(state,1)]
  })
  console.log('默认三阵剩余',scores)
  expect(new Set(scores.map(s=>s.slice(1).join('-'))).size).toBeGreaterThan(1)
})
