import {it,expect} from 'vitest'
import {gridDraft,generals,assignGuards} from '../src/core/systems/grid-army'
import {Formation as G} from '../src/core/systems/grid'
import {arts,teamBonds,artInfo} from '../src/core/systems/grid-skills'

const drafts=()=>[gridDraft(0),gridDraft(1)]
const cast=(s,id=0)=>G.play(s,{id,aim:G.bestAim(s,s.units[id]),ultimate:true})
const skills=events=>events.find(f=>f.title==='战法')
it('1/3/5 级分别解锁战法、条件被动和怒气绝技',()=>{
  const ds=drafts()
  for(const level of [1,2,3,4,5,10]){
    ds[0].levels[1]=level
    const s=G.create(ds)
    expect(s.units[1].rage).toBe(level>=5?40:0)
    const normal=skills(G.play(s,{id:1,aim:0}))
    expect(normal.fx.some(v=>v.reason.includes('并辔突进'))).toBe(level>=3)
    expect(cast(s,1)).toHaveLength(0)
    s.units[1].rage=100
    expect(!!cast(s,1).length).toBe(level>=5)
  }
})
it('20 将逐一换入副将位置，满怒可保留或消耗，镜像对阵可复现',()=>{
  expect(Object.keys(arts).sort()).toEqual(Object.keys(generals).sort())
  for(const key of Object.keys(generals)){
    const ds=drafts()
    for(const d of ds){
      const [a,b]=Object.keys(generals).filter(k=>k!==key)
      d.team=[a,b,key];assignGuards(d)
    }
    const s=G.create(ds)
    const u=s.units[2];u.rage=100
    const normal=skills(G.play(s,{id:2,aim:G.bestAim(s,u),ultimate:false}))
    expect(normal.snap.units[2].rage).toBe(100)
    const log=cast(s,2)
    const c=skills(log).casts[0]
    expect(c).toMatchObject({name:u.ultimate,kind:artInfo(u).kind,ultimate:true,rageChange:-100})
    expect(cast(s,2)).toEqual(log)
    expect(u.rage).toEqual(100)
    expect(cast(G.next(log),2)).toHaveLength(0)
  }
})
it('主副将匹配才激活，兵种缺失和回合限制会停用加成',()=>{
  const ds=drafts()
  const s=G.create(ds)
  const f=skills(G.play(s,{id:0,aim:0}))
  expect(f.fx.some(x=>x.reason.includes('蜀汉五虎')&&x.reason.includes('魏武良将'))).toBe(true)
  const s2=G.next(G.play(s,{id:0,aim:0}))
  expect(G.play(s2,G.order(s2,0)).flatMap(f=>f.fx).some(x=>x.reason.includes('魏武良将'))).toBe(false)
  ds[0].team.reverse()
  expect(teamBonds(ds[0])).toHaveLength(0)
  ds[0].team=['huang-gai','han-dang','guan-yu']
  ds[0].army.bow=0
  expect(teamBonds(ds[0])[0]).toMatchObject({name:'江东虎臣',active:false})
})
it('赤壁纵火仅在轮末结算一次，击退与回放守恒',()=>{
  const s=G.create(drafts())
  s.units[2].rage=100
  const log=cast(s,2),fire=log.find(f=>f.title==='灼烧')
  expect(fire.fx.length).toBeGreaterThan(0)
  expect(fire.fx.every(x=>x.a===2&&x.loss<=2)).toBe(true)
  const next=G.next(log)
  expect(next.units.some(v=>v.status.burn)).toBe(false)
  expect(G.play(next,G.order(next,0)).some(f=>f.title==='灼烧')).toBe(false)
})
it('双方同时出招，鲁肃后结算净化，换边后同样能解火',()=>{
  for(const side of [0,1]){
    const ds=drafts()
    ds[side].team=['lu-su','guan-yu','zhao-yun']
    ds[1-side].team=['zhou-yu','zhang-liao','cao-cao']
    const s=G.create(ds)
    for(const u of s.units)if(u.i===0)u.rage=100
    for(const u of s.units)if(u.i===1||u.i===2)u.hp=0
    const log=cast(s)
    expect(skills(log).casts.every(c=>c.ultimate)).toBe(true)
    expect(skills(log).casts.some(c=>c.effects.some(e=>e.includes('净化')))).toBe(true)
    expect(log.some(f=>f.title==='灼烧')).toBe(false)
  }
})
it('长坂护主作用于同路并在下轮结束后失效，首次受损回怒有上限',()=>{
  const s=G.create(drafts());s.units[0].rage=100
  const log=cast(s),snap=skills(log).snap
  for(const u of G.army(snap,0)){
    expect(!!u.status.guard).toEqual(u.slot%3===0)
  }
  const next=G.next(log)
  expect(next.units[0].status.guard).toBeTruthy()
  expect(next.units[0].rage).toBeLessThanOrEqual(40)
  const final=G.next(G.play(next,G.order(next,0)))
  expect(final.units.some(v=>v.status.guard)).toBe(false)
})
