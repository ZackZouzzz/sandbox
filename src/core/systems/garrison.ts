import type {Army} from './formation'

const tactics = {
  food:{name:'掠粮突骑',turns:1,percent:30,counter:'spear',side:'enemy',weights:{spear:2,horse:6,engineer:1,bow:1}},
  wood:{name:'林间伏弩',turns:2,percent:22,counter:'horse',side:'enemy',weights:{spear:2,horse:1,engineer:1,bow:6}},
  stone:{name:'据垒固守',turns:2,percent:28,counter:'engineer',side:'ally',weights:{spear:6,horse:1,engineer:2,bow:1}}
} as const
export type Terrain = keyof typeof tactics
export function tacticFor(land?:Terrain) {return land && tactics[land]}
export function tacticAt(land:Terrain|undefined,turn:number,army:Army) {
  const tactic=tacticFor(land)
  if(!tactic || turn>tactic.turns)return null
  const total=Object.values(army).reduce((sum,n)=>sum+n,0)
  const count=army[tactic.counter]||0
  return {name:tactic.name,side:tactic.side,counter:tactic.counter,count,total,blocked:total>0 && count*3>=total,
    modifier:tactic.side==='ally'?-tactic.percent:tactic.percent}
}
