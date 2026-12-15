import {waterPlan} from './waterfront'
import {towerOrder} from './journey-data'
import {weeklyTactic} from './weekly-orders'
import {formationEdge,terrainFor,signed} from './battle-strategy'
import {resolveRound} from './formation'
import {tacticAt} from './garrison'
import {veteranMove,roundFormation} from './veterans'
import {troops,count} from './grid-army'

export const gridFormations=['wedge','crane','square']
export const acceptsGrid=t=>!!t&&!t.archived
export function fieldArmy(s,side,force=0){
  const army={spear:0,horse:0,bow:0,engineer:0}
  for(const u of s.units)if(u.side===side&&(u.force||0)===force)army[u.type]+=u.hp
  return army
}
export function fieldRules(b,target,team,army,formation,bonus,pact){
  const terrain=terrainFor(target)||{name:'平原',note:'无额外地形修正',units:{},formations:{}}
  const site={road:target.road,scale:target.scale,seal:target.seal,weekly:target.weekly,veteran:target.veteran,elite:!!target.elite,formation:target.formation,order:target.order}
  const formationNames=Object.fromEntries(gridFormations.map(k=>[k,b.formations[k].name]))
  const counters=Object.fromEntries(b.unitIds.map(k=>[k,b.unitTypes[k].beats]))
  return {terrain,formationNames,counters,formations:structuredClone(b.formations),site,formation,
    team:team.map(({asset,name,faction})=>({asset,name,faction,skills:[]})),army:{...army},
    campaign:!!target.campaign,land:target.terrain,bonus:bonus+(target.supplyAttack||0),
    enemyBonus:target.enemyBonus||0,pactGuard:pact?.guard||0}
}
// Calculate once from the opening positions and live troop counts for this turn.
// Commanders provide grid tactics; only faction and troop bonuses come from formation.
export function fieldRound(s,force=0){
  const f=force===3?s.flankField:force?s.aidField:s.field,turn=s.round,army=fieldArmy(s,0,force),enemy=fieldArmy(s,1)
  const formation=f.formation,enemyFormation=roundFormation(f.site,turn)
  const tactic=tacticAt(f.land,turn,army)
  const ferry=waterPlan(f.site,f.site.road==='pickets'?army:f.army,formation)
  const water=ferry&&turn>=ferry.first&&turn<=ferry.last?ferry:f.site.seal?towerOrder(s):f.site.weekly?weeklyTactic(f.site.weekly,turn,f.army,army,formation):
    f.site.veteran==='poxiao'&&turn===1&&count(army)>=count(enemy)?{label:'八百破晓',side:'enemy',percent:26,crew:'我军不占人数劣势，张辽抢攻'}:veteranMove(f.site,turn,f.army,army)
  const event=tactic?{label:tactic.name,side:tactic.side,met:tactic.blocked,percent:tactic.blocked?0:tactic.modifier,
    crew:troops[tactic.counter]+' '+tactic.count+'/'+tactic.total}:water
  const {bonuses}=resolveRound(f.team,{turn,army,enemy,start:count(f.army),formation,siege:f.campaign,edge:false,countered:false},new Set(),f.pactGuard,[],false)
  const forms=[formation,enemyFormation]
  const multipliers=forms.map((form,side)=>{
    const edge=f.formations[form].beats===forms[1-side]?formationEdge.power:0
    const ground=f.terrain.formations[form]||0
    const extra=(side?f.enemyBonus:f.bonus)*100
    const order=event?.side===(side?'enemy':'ally')?event.percent:0
    const general=[['克阵',edge],[f.terrain.name,ground],['军势',extra],[event?.label,order]]
    return Object.fromEntries(Object.keys(troops).map(k=>{
      const factors=[...general,[f.terrain.name+'·'+troops[k],f.terrain.units[k]||0]]
      if(!side)factors.push(['攻城',k==='engineer'&&f.campaign?55:0],['专精及阵营',(bonuses[k]+bonuses.attack)*100])
      return [k,{power:factors.reduce((m,[,v])=>m*(1+v/100),1),
        tags:factors.filter(([,v])=>v).map(([n,v])=>n+signed(Math.round(v)))}]
    }))
  })
  const wall=f.wall&&(turn===1||!s.units[13].hp)
  const fort=f.wall?(wall?'城墙减伤20%':'敌工兵破墙')+' · ':''
  return {multipliers,guard:bonuses.guard,enemyFormation,event,wall,
    label:fort+f.terrain.name+' · 敌'+f.formationNames[enemyFormation]+(event?' · '+event.label+(event.met?(event.percent?signed(event.percent):'已破'):event.percent?signed(event.percent):''):'')}
}
export function fieldHit(s,mods,a,t,tags){
  const row=mods.multipliers[a.side][a.type]
  tags.push(...row.tags)
  const counter=s.field.counters[a.type]===t.type
  if(counter)tags.push('兵种克制+20%')
  if(a.boost)tags.push('将领成长'+signed(Math.round(a.boost*100)))
  if(a.side&&mods.guard)tags.push('守护−'+Math.round(mods.guard*100)+'%')
  return row.power*(counter?1.2:1)*(1+(a.boost||0))
}
