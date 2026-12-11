import {historicalBonds,unitSpecialties} from './battle-strategy'

export type Army = Record<string, number>
export interface Skill { ultimate?:string; rule?:string; follow?:{name:string;targets:string[];amount:number}; name: string; targets: string[]; when: string[]; amount: number; unlock: number }
export interface Officer { name:string; asset:string; faction:string; skills:Skill[] }
interface Context { turn:number; army:Army; enemy:Army; start:number; formation:string; siege:boolean; edge:boolean; countered:boolean }
const sum = (army:Army) => Object.values(army).reduce((a,b)=>a+b,0)
export const doctrines:Record<string,[string,string,string]> = {
  魏:['军纪','前两回合减伤 5%','前两回合减伤 9%，方圆阵延至第三回合'],
  蜀:['同袍','长矛兵攻击 +8%','长矛兵攻击 +12%，矛骑同阵时骑兵也 +12%'],
  吴:['协射','弓兵攻击 +8%','弓兵攻击 +12%，弓工同阵时工兵也 +12%'],
  群:['争先','首回合全军攻击 +8%','首回合全军攻击 +12%，敌多于我时改为 +18%']
}
export function alliance(team: Officer[]) {
  for(const {faction} of team){
    const count=team.filter(h=>h.faction===faction).length
    if(count>=2) return {faction,count,name:doctrines[faction][0],description:doctrines[faction][count===3?2:1]}
  }
  return null
}
interface Cast {ultimate?:string;caster:string;asset:string;name:string;skillKind:string;detail:string}
const labels:Record<string,string>={attack:'全军攻击',guard:'全军减伤',spear:'长矛兵攻击',horse:'骑兵攻击',engineer:'工兵攻击',bow:'弓兵攻击'}
export function resolveRound(team:Officer[], c:Context, used:Set<string>, pactGuard=0, previous:Cast[]=[], includeBonds=true) {
  const {army:a,enemy:e,turn:t}=c, allies=sum(a), enemies=sum(e)
  const kinds=Object.values(a).filter(n=>n>0).length
  const tests:Record<string,boolean>={
    even:t%2===0,odd:t%2===1,first:t===1,opening:t<=2,second:t>=2,third:t>=3,fourth:t>=4,
    mixed2:kinds>=2,mixed3:kinds>=3,siege:c.siege,edge:c.edge,countered:c.countered,
    square:c.formation==='square',wedge:c.formation==='wedge',crane:c.formation==='crane',
    wounded:allies*2<=c.start,outnumbered:enemies>allies,enemyAtLeast:enemies>=allies,
    doubleEnemy:enemies>=allies*2,underHalfEnemy:enemies>allies*2,moreEnemyHorse:e.horse>a.horse,
    enemyBowOverSpear:e.bow>e.spear,enemyBows:e.bow*3>=enemies,enemyEngineers:e.engineer*4>=enemies,
    horseMajor:a.horse*2>=allies,spearMajor:a.spear*2>=allies,bowMajor:a.bow*2>=allies
  }
  const raw:Record<string,number>={attack:0,guard:Math.round(pactGuard*100),spear:0,horse:0,engineer:0,bow:0}
  const events:Cast[]=[]
  const passives:{name:string;detail:string}[]=[]
  const rules=new Set<string>()
  const ruleText:Record<string,string>={cancelEdge:'抵消敌军本回合克阵优势',denyCrit:'封住敌军本回合暴击',highCrit:'本回合暴击率升至 50%'}
  const present=(key:string)=>key==='guard'||key==='attack'||a[key]>0
  function cast(caster:string,asset:string,name:string,targets:string[],amount:number,ultimate?:string,note='') {
    for(const target of targets) raw[target]+=amount
    events.push({...(ultimate?{ultimate}:{}),caster,asset,name,skillKind:targets.includes('guard')?'guard':targets.includes('attack')?'attack':'unit',
      detail:targets.map(k=>labels[k]+' +'+amount+'%').join('、')+(note?' · '+note:'')})
  }
  for(const h of team) for(const s of h.skills){
    if(s.follow && previous.some(e=>e.ultimate===s.ultimate && e.caster===h.name) && s.follow.targets.every(present)){
      cast(h.name,h.asset,s.follow.name,s.follow.targets,s.follow.amount,undefined,s.name+'后续')
    }
    if(used.has(s.name)||!s.when.every(k=>tests[k]??a[k]>0))continue
    if(!s.targets.every(present))continue
    if(s.rule)rules.add(s.rule)
    const note=s.rule?ruleText[s.rule]:s.follow?'下一回合 · '+s.follow.name:''
    cast(h.name,h.asset,s.name,s.targets,s.amount,s.ultimate,note)
    if(s.unlock===5)used.add(s.name)
  }
  const bond=alliance(team)
  if(bond){
    const three=bond.count===3
    const add=(targets:string[],n:number)=>cast(bond.faction+'军','',bond.name,targets,n)
    if(bond.faction==='魏'&&(t<=2||(three&&t===3&&c.formation==='square')))add(['guard'],three?9:5)
    if(bond.faction==='群'&&t===1)add(['attack'],three?(enemies>allies?18:12):8)
    if(bond.faction==='蜀'&&a.spear)add(three&&a.horse?['spear','horse']:['spear'],three?12:8)
    if(bond.faction==='吴'&&a.bow)add(three&&a.engineer?['bow','engineer']:['bow'],three?12:8)
  }
  if(includeBonds)for(const {name,effect} of historicalBonds(team)){
    if(!present(effect.stat)||(effect.turns&&t>effect.turns))continue
    raw[effect.stat]+=effect.percent
    passives.push({name,detail:labels[effect.stat]+' +'+effect.percent+'%'})
  }
  for(const {stat,percent} of unitSpecialties(team)){
    if(present(stat))raw[stat]+=percent
  }
  const caps:string[]=[]
  const bonuses:Record<string,number>={}
  for(const [key,value] of Object.entries(raw)){
    const limit=key==='attack'?45:key==='guard'?60:75
    bonuses[key]=Math.min(value,limit)/100
    if(value>limit)caps.push(labels[key]+' '+value+'% → '+limit+'%')
  }
  return {events,passives,bonuses,caps,rules}
}
