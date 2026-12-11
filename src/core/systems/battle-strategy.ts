import data from '../../data/battle-strategy.json'
import type { Army } from './formation'

type Modifiers = Record<string,number>
type Terrain = {name:string;note:string;units:Modifiers;formations:Modifiers}
type Commander = {name:string;asset:string}
type StrategyEffect = {stat:string;percent:number;turns?:number}
type Bond = {id:string;name:string;members:string[];effect:StrategyEffect}
const terrains:Record<string,Terrain> = data.terrain
const sites:Record<string,string> = data.sites
const lands:Record<string,string> = data.land
const specialties:Record<string,string> = data.specialties
const bonds:Bond[] = data.bonds
const titles:Record<string,string> = {attack:'全军攻击',guard:'全军减伤',spear:'长矛兵攻击',horse:'骑兵攻击',engineer:'工兵攻击',bow:'弓兵攻击'}
export const formationEdge = data.formations
export const signed = (value:number) => (value>0?'+':'')+value+'%'
export function terrainFor(target:{battlefield?:string;land?:string}){
  return terrains[target.battlefield || lands[target.land||'']]
}
export function siteBattlefield(id:string, explicit?:string, worldSite=false){
  return explicit || sites[id] || (worldSite?'plain':undefined)
}
export function terrainRules(terrain:Terrain|undefined, formations:Record<string,{name:string}>){
  if(!terrain)return []
  return [...Object.entries(terrain.units).map(([key,value])=>titles[key]+' '+signed(value)),
    ...Object.entries(terrain.formations).map(([key,value])=>formations[key].name+'命中威力 '+signed(value))]
}
export const officerBonds = (asset:string) => bonds.filter(bond=>bond.members.includes(asset))
export function historicalBonds(team:Commander[]){
  if(team.length<2)return []
  return officerBonds(team[0].asset).filter(bond=>team.slice(1).some(h=>bond.members.includes(h.asset)))
}
export function describeEffect(effect:StrategyEffect){
  const duration=effect.turns===1?'首回合':effect.turns?'前 '+effect.turns+' 回合':''
  return duration+titles[effect.stat]+' '+signed(effect.percent)
}
export function unitSpecialties(team:Commander[]){
  const byUnit=new Map<string,{stat:string;percent:number;name:string;asset:string}>()
  for(const officer of team){
    const stat=specialties[officer.asset]
    if(stat&&!byUnit.has(stat))byUnit.set(stat,{stat,percent:data.specialtyPower,name:officer.name,asset:officer.asset})
  }
  return [...byUnit.values()]
}
export function activeEffects(team:Commander[], army:Army){
  const applies=(stat:string)=>stat==='attack'||stat==='guard'||army?.[stat]>0
  return {bonds:historicalBonds(team).map(({id,name,effect})=>({id,name,text:describeEffect(effect),active:applies(effect.stat)})),
    specialties:unitSpecialties(team).map(effect=>({...effect,text:describeEffect(effect),active:applies(effect.stat)}))}
}
export function openingHighlights(strategy?:{ally:ReturnType<typeof activeEffects>;enemy:ReturnType<typeof activeEffects>}){
  if(!strategy)return []
  return ([['我军',strategy.ally],['敌军',strategy.enemy]] as const).flatMap(([side,force])=>
    force.bonds.filter(effect=>effect.active).map(effect=>side+'羁绊 · '+effect.name+' · '+effect.text))
}
