import {historicalBonds,describeEffect} from './battle-strategy'

// Each ultimate uses the officer's normal targeting geometry, so the preview
// remains valid for both manual and simultaneous AI orders.
export const arts={
  'zhao-yun':['guard',1.30,'lane','charge'],
  'guan-yu':['execute',1.35,'hit','blade'],
  'zhou-yu':['burn',1.10,'hit','fire'],
  'zhang-liao':['weak',1.40,'hit','charge'],
  'cao-cao':['drain',1.35,'hit','fire'],
  'xu-huang':['break',1.25,'hit','thrust'],
  'zhuge-liang':['weak',1.20,'hit','ward'],
  'lu-su':['supply',1.05,'army','ward'],
  'huang-gai':['burn',1.25,'hit','fire'],
  'cao-hong':['guard',1.15,'rear','ward'],
  'yu-jin':['guard',1.15,'front','ward'],
  'liao-hua':['rally',1.15,'army','charge'],
  'zhou-cang':['weak',1.30,'hit','blade'],
  'taishi-ci':['break',1.40,'hit','thrust'],
  'han-dang':['drain',1.20,'hit','thrust'],
  'lu-bu':['execute',1.50,'hit','charge'],
  'zhang-jiao':['rally',1.10,'army','thunder'],
  'gao-shun':['break',1.35,'hit','blade'],
  'zhang-liang':['rally',1.35,'lane','charge'],
  'hou-cheng':['drain',1.45,'hit','charge']
}
export const effects={
  guard:['护','减伤 35%'],rally:['奋','伤害 +25%'],weak:['疲','伤害 −30%'],break:['破','受到伤害 +30%'],
  burn:['燃','本轮末灼烧（万人军制按目标初始兵力 15%，小队 2 人）'],execute:['斩','对半兵及以下额外增伤 50%'],
  drain:['乱','武将怒气 −45'],supply:['援','解除负面状态，其他武将怒气 +25']
}
const scopeText={lane:'我方同路',army:'我方全军',hit:'命中目标',front:'我方最前排',rear:'我方最后排'}
export function artInfo(u){
  const [kind,ratio,scope,sound]=arts[u.key]
  const lasting=['guard','rally','weak','break'].includes(kind)
  const text=(kind==='drain'?'命中':kind==='execute'?'':scopeText[scope])+effects[kind][1]+(lasting?'，至下轮末':'')
  return {kind,ratio,scope,sound,text,power:Math.round(ratio*100)+'%'}
}
export const charged=u=>!!u?.hp&&u.level>=5&&u.rage===100
export function teamBonds(d){
  return historicalBonds(d.team.map(asset=>({asset}))).map(({effect,name})=>({
    ...effect,name,text:describeEffect(effect),active:['attack','guard'].includes(effect.stat)||d.army[effect.stat]>0
  }))
}
export function bondAt(s,u){
  const b=s.bonds[u.force||u.side].find(b=>b.active&&(!b.turns||s.round<=b.turns))
  return b&&['guard','attack',u.type].includes(b.stat)?b:null
}
export function changeRage(u,n){
  if(!u.hp||!(u.level>=5))return 0
  const before=u.rage
  u.rage=Math.max(0,Math.min(100,before+n))
  return u.rage-before
}
export function nextTurn(s){
  for(const v of s.units){
    for(const [k,b] of Object.entries(v.status))if(b.until<s.round)delete v.status[k]
    changeRage(v,30)
    v.hitThisTurn=false
  }
}

// All casts in one wave spend rage and resolve damage first. Resolve cleanse
// last on either side, independently of which player owns the first seat.
export function afterArts(s,casts){
  const specials=casts.filter(c=>c.ultimate)
  specials.sort((a,b)=>Number(a.kind==='supply')-Number(b.kind==='supply'))
  for(const c of specials){
    const u=s.units[c.id],{kind,scope}=artInfo(u)
    const allies=s.units.filter(v=>v.side===u.side&&v.force===u.force&&v.hp)
    const rows=allies.map(v=>Math.floor(v.slot/3))
    const affected=scope==='hit'?s.units.filter(v=>v.hp&&v.side!==u.side&&(v.force||0)===(c.targetForce||0)&&c.zone.includes(v.slot)):
      allies.filter(v=>scope==='army'||(scope==='lane'?u.slot%3===v.slot%3:
        Math.floor(v.slot/3)===(scope==='front'?Math.min(...rows):Math.max(...rows))))
    for(const v of affected){
      if(kind==='execute')continue
      if(kind==='supply'){
        const cleansed=['burn','weak','break'].filter(k=>v.status[k])
        for(const k of cleansed)delete v.status[k]
        const n=u===v?0:changeRage(v,25)
        if(cleansed.length||n)c.effects.push(v.name+(cleansed.length?'净化':'')+(n?'怒+'+n:''))
      }else if(kind==='drain'){
        const n=changeRage(v,-45)
        if(n)c.effects.push(v.name+'怒'+n)
      }else{
        v.status[kind]={source:u.id,until:s.round+(kind==='burn'?0:1)}
        c.effects.push(v.name+'·'+effects[kind][0])
      }
    }
  }
}
