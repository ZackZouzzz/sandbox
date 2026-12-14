import officers from '../../data/officers.json'
import {practicePresets} from './practice'

export const troops={spear:'矛兵',horse:'骑兵',bow:'弓兵',engineer:'工兵'}
export const shapes=['同路贯穿','横扫前排','点选四格']
export const layouts=[
  {name:'锋矢阵',slots:[3,1,7,0,2,8,4]},
  {name:'雁行阵',slots:[4,2,6,1,3,7,0]},
  {name:'方圆阵',slots:[5,3,8,1,0,6,4]}
]
// Asset IDs remain stable across sides, roster sorting and formation changes.
const tactics={
  'zhao-yun':['龙胆贯阵',0,'horse','back'],
  'guan-yu':['青龙横扫',1,'spear','full'],
  'zhou-yu':['赤壁业火',2,'bow','crowd'],
  'zhang-liao':['突骑穿阵',0,'horse','full'],
  'cao-cao':['横槊扫阵',1,'spear','leader'],
  'xu-huang':['火矢连营',2,'engineer','wall'],
  'zhuge-liang':['八阵奇谋',2,'engineer','leader'],
  'lu-su':['借势合击',2,'bow','wounded'],
  'huang-gai':['铁索横江',1,'engineer','wall'],
  'cao-hong':['持盾断后',1,'spear','wounded'],
  'yu-jin':['整军压阵',1,'spear','crowd'],
  'liao-hua':['先锋开道',0,'spear','wall'],
  'zhou-cang':['据桥横斩',1,'spear','horse'],
  'taishi-ci':['贯棼神射',0,'bow','leader'],
  'han-dang':['劲弩齐发',2,'bow','horse'],
  'lu-bu':['飞骑陷锋',0,'horse','crowd'],
  'zhang-jiao':['黄天雷动',2,'bow','full'],
  'gao-shun':['陷阵摧锋',1,'engineer','full'],
  'zhang-liang':['背水破围',0,'spear','wounded'],
  'hou-cheng':['轻骑绕营',0,'horse','wounded']
}
export const bonusText={back:'对后排',full:'对满兵',crowd:'命中至少三队',leader:'对将领',wall:'对矛兵、工兵',horse:'对骑兵',wounded:'对残损队伍'}
export const generals=Object.fromEntries(officers.map(({asset:key,name,faction,grade,skills})=>{
  const [skill,shape,affinity,bonus]=tactics[key]
  return [key,{key,name,faction,skill,shape,affinity,bonus,passive:skills[1].name,ultimate:skills[2].name,spell:grade!=='常备'}]
}))
export const count=army=>Object.keys(troops).reduce((n,k)=>n+army[k],0)
export function assignGuards(d){
  const pool={...d.army}
  d.guards=d.team.map((key,i)=>{
    const best=generals[key].affinity
    const type=pool[best]>=5?best:Object.keys(troops).sort((a,b)=>pool[b]-pool[a])[0]
    const size=Math.max(0,Math.min(pool[type],15,count(pool)-5*(2-i)))
    pool[type]-=size
    return {type,size}
  })
  return d
}
export function gridDraft(side,source){
  const team=source?.team.slice()??(side?['zhang-liao','cao-cao','xu-huang']:['zhao-yun','guan-yu','zhou-yu'])
  const army={...(source?.army??practicePresets.balanced.army)}
  const layout=source?['wedge','crane','square'].indexOf(source.formation):side
  return assignGuards({team,army,layout,levels:[5,5,5]})
}
export function remaining(d){
  const left={...d.army}
  for(const g of d.guards)left[g.type]-=g.size
  return left
}
export function issue(d){
  if(!Number.isInteger(d.layout)||!layouts[d.layout])return '请选择阵型'
  if(d.team.length!==3||new Set(d.team).size!==3||d.team.some(k=>!Object.hasOwn(generals,k)))return '请选择三位不同武将'
  if(d.levels&&(!Array.isArray(d.levels)||d.levels.length!==3||d.levels.some(n=>!Number.isInteger(n)||n<1||n>10)))return '武将等级须为 1 至 10 级'
  const total=count(d.army)
  if(Object.keys(troops).some(k=>!Number.isInteger(d.army[k])||d.army[k]<0||d.army[k]%5)||total<15||total>100)return '请配 15 至 100 人，每次调整 5 人'
  if(d.guards.length!==3||d.guards.some(g=>!Object.hasOwn(troops,g.type)||![5,10,15,20,25].includes(g.size)))return '每将需 5 至 25 名亲卫'
  for(const [k,n] of Object.entries(remaining(d)))if(n<0)return troops[k]+'缺 '+(-n)+' 人，请调整亲卫或配兵'
  return ''
}
export function muster(d){
  const error=issue(d)
  if(error)throw Error(error)
  const left=remaining(d)
  return [...d.team.map((key,i)=>({...generals[key],level:d.levels?.[i]??5,type:d.guards[i].type,max:d.guards[i].size})),
    ...Object.entries(troops).map(([key,name])=>({key,name,type:key,max:left[key]}))]
}
