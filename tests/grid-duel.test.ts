import {it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const G=runInNewContext(['battle','grid'].map(id=>readFileSync('public/duels/'+id+'.js','utf8')).join(';\n')+';Formation')
it('九宫换位与技能范围按实际阵位计算',()=>{
  const s=G.create()
  expect(G.total(s,0)).toBe(3500)
  expect(G.total(s,1)).toBe(3500)
  expect(G.targets(s,s.units[0],0)).toHaveLength(2)
  expect(G.move(s,3,4)).toBe(true)
  expect(G.at(s,0,3).name).toBe('工兵')
  expect(G.targets(s,s.units[0],0)).toHaveLength(3)
  expect(G.range(s,s.units[1],0)).toEqual([0,1,2])
  expect(G.range(s,s.units[2],8)).toEqual([4,5,7,8])
  expect(G.targets(s,s.units[2],0)).toHaveLength(4)
  expect(G.move(s,4,6)).toBe(true)
  expect(G.at(s,0,4)).toBeUndefined()
  expect(G.move(s,6,9)).toBe(false)
})
it('前排架矛减伤、工兵掩护、战法休整与伤亡生效',()=>{
  const start=G.create(),a=G.play(start,{id:1,aim:0})
  expect(a.flatMap(f=>f.fx).some(h=>h.reason==='工兵掩护')).toBe(true)
  expect(G.play(G.next(a),{id:1,aim:0})).toHaveLength(0)
  G.move(start,0,1)
  const b=G.play(start,{id:1,aim:0})
  expect(b[1].fx.find(h=>h.t===2).loss).toBeLessThan(a[1].fx.find(h=>h.t===2).loss)
  expect(b[1].fx.find(h=>h.t===2).reason).toContain('矛墙')
  expect(G.total(start,0)).toBe(3500)
})
it('换阵会改变胜负，各阶段减员合计与战报相符，旧快照不受影响',()=>{
  const results=G.layouts.map(layout=>{
    let s=G.create(layout.slots)
    for(let i=0;i<8&&!s.over;i++){
      const events=G.play(s,G.autoOrder(s,true))
      let before=s
      for(const f of events){
        for(const u of f.snap.units){
          const loss=f.fx.filter(h=>h.t===u.id).reduce((sum,h)=>sum+h.loss,0)
          expect(before.units[u.id].hp-u.hp).toBe(loss)
          expect(u.hp).toBeGreaterThanOrEqual(0)
        }
        before=f.snap
      }
      s=G.next(events)
      expect(events[0].round).toBe(i+1)
    }
    expect(s.over).toBeTruthy()
    expect(G.play(s,{id:0,aim:0})).toHaveLength(0)
    return s.over
  })
  expect(results).toContain('胜利')
  expect(results).toContain('败北')
})
