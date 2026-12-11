import {expect,it} from 'vitest'
import officers from '../src/data/officers.json'
import {resolveRound,alliance} from '../src/core/systems/formation'

const armies=[
  {spear:2,horse:7,bow:1,engineer:2},
  {spear:2,horse:2,bow:2,engineer:2},
  {spear:6,horse:2,bow:1,engineer:1},
  {spear:1,horse:1,bow:6,engineer:1},
  {spear:1,horse:4,bow:1,engineer:5},
  {spear:5,horse:7,bow:9,engineer:2}
]
it('六十项技能各自存在合法触发场景；五级技每场只发动一次',()=>{
  for(const officer of officers){
    const triggered=new Set<string>()
    for(const army of armies)for(const enemy of armies)for(const formation of ['square','wedge','crane']){
      const used=new Set<string>()
      const beats={square:'wedge',wedge:'crane',crane:'square'}[formation]
      for(let turn=1;turn<=6;turn++){
        const c={turn,army,enemy,start:24,formation,siege:true,edge:beats==='wedge',countered:formation==='crane'}
        const result=resolveRound([officer],c,used)
        for(const event of result.events)triggered.add(event.name)
        if(result.events.some(e=>e.name===officer.skills[2].name))expect(resolveRound([officer],c,used).events.map(e=>e.name)).not.toContain(officer.skills[2].name)
      }
    }
    expect([...triggered].sort(),officer.name).toEqual(officer.skills.map(s=>s.name).sort())
  }
})
it('四阵营二将与三将档互斥，混搭与缺兵不误触发',()=>{
  for(const faction of ['魏','蜀','吴','群']){
    const team=officers.filter(h=>h.faction===faction).slice(0,3)
    for(const n of [2,3])expect(alliance(team.slice(0,n))).toMatchObject({faction,count:n})
  }
  expect(alliance([officers[0],officers[2],officers[3]])).toBeNull()
  const team=officers.filter(h=>h.faction==='吴').slice(0,3)
  const c={turn:1,army:{spear:10,horse:0,bow:0,engineer:0},enemy:armies[0],start:10,formation:'wedge',siege:false,edge:false,countered:false}
  expect(resolveRound(team,c,new Set()).events.some(e=>e.name==='协射')).toBe(false)
})
