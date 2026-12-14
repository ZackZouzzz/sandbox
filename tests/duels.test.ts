import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const W=runInNewContext(readFileSync('public/duels/battle.js','utf8')+';War')
describe('三国演武 · 独立战斗',()=>{
  it('军令改变截击、齐射和斗将结果',()=>{
    const s=W.create(3),alternate=W.create(3)
    const a=W.play(s,{choice:1}),b=W.play(alternate,{choice:2})
    expect(a.some(f=>f.ult&&f.focus===1)).toBe(true)
    expect(a.flatMap(f=>f.fx).some(e=>e.special==='反击')).toBe(true)
    expect(b.flatMap(f=>f.fx).some(e=>e.special==='压制')).toBe(true)
    expect(W.total(s,0)).toBeGreaterThan(W.total(alternate,0))
    expect(W.play(s,{choice:0}).find(f=>f.duel).duel).toEqual([0,5])
  })
  it('破甲、借东风、插入赤壁业火后保留关羽行动',()=>{
    const s=W.create(4)
    const attack=(actor:number,choice:number,target=5)=>W.play(s,{actor,choice,target})
    expect(attack(0,2)).toHaveLength(0)
    attack(0,1)
    expect(s.units[5].armor).toBe(2)
    W.play(s,W.ai(s))
    const before=W.queue(s)
    attack(2,1)
    expect(W.queue(s)[0]).toBe(1)
    expect(before[1]).toBe(5)
    expect(s.units[5].armor).toBe(1)
    const next=W.queue(s)
    const events=attack(2,2)
    expect(events[0].fx).toHaveLength(3)
    expect(W.queue(s)).toEqual(next)
    expect(s.units[2].rage).toBe(0)
    expect(s.units[5].armor).toBe(0)
    const time=s.units[3].next
    attack(1,1,3)
    expect(s.units[3].next).toBeGreaterThan(time)
  })
  for(const mode of [3,4])it('模式 '+mode+' 每个事件兵力守恒，回看快照不可变，结算后禁止再行动',()=>{
    const run=()=>{
      const s=W.create(mode),history=[]
      let step=0
      while(!s.over&&step++<61){
        let before=W.copy(s)
        const batch=W.play(s,W.ai(s))
        expect(batch.length).toBeGreaterThan(0)
        for(const event of batch){
          for(const u of event.snap.units){
            const loss=event.fx.filter(f=>f.t===u.id).reduce((sum,f)=>sum+f.loss,0)
            expect(before.units[u.id].hp-u.hp).toBe(loss)
            expect(u.hp).toBeGreaterThanOrEqual(0)
          }
          before=event.snap
          history.push(event)
        }
      }
      expect(s.over).toBeTruthy()
      expect(W.play(s,{choice:1})).toHaveLength(0)
      expect(history[0].snap.step).toBe(1)
      expect(history.at(-1).snap).toEqual(s)
      return history
    }
    expect(run()).toEqual(run())
  })
})
