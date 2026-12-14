import officers from '../../data/officers.json'
import {officerProfile} from './officer-profile'
import {campaignGrid,resolveGrid} from './grid-campaign'
import {chapterById,cleared,seals,unlocked} from './journey-data'
import {gridFormations} from './grid-field'

const keys=['spear','horse','engineer','bow']
const roster=values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
const guest=(id,level=1)=>officerProfile(id,{level,stars:1,skill:1,weapon:0})
const officer=asset=>officers.findIndex(h=>h.asset===asset)
export function journeyRoster(g){
  const ids=g.orderedOfficers()
  for(const asset of ['liao-hua','zhou-cang','han-dang']){
    if(ids.length>=3)break
    const id=officer(asset)
    if(!ids.includes(id))ids.push(id)
  }
  return ids
}
export function journeyLimit(g,c,team){
  return Math.min(c.limit,g.commandLimit(team))
}
export function recommended(g,b,c,team){
  const limit=journeyLimit(g,c,team),base=c.plan.map(x=>Math.floor(x*limit/c.limit))
  for(let i=0,rest=limit-base.reduce((a,b)=>a+b);i<rest;i++)base[i]++
  return {formation:gridFormations.find(k=>b.formations[k].beats===c.formation),army:roster(base)}
}
export function challenge(g,b,id,formation,army,team,now){
  const s=g.state,c=chapterById(id),rosterIds=journeyRoster(g)
  if(s.journey?.active||!c||!unlocked(s,c)||!gridFormations.includes(formation)||
    !Array.isArray(team)||team.length!==3||new Set(team).size!==3||!team.every(x=>rosterIds.includes(x))||
    !army||Object.keys(army).length!==4||!keys.every(k=>Number.isInteger(army[k])&&army[k]>=0)||
    b.total(army)!==journeyLimit(g,c,team))return ''
  const heroes=team.map(i=>g.commandProfile(i)||{...guest(i),guest:true})
  const rule=seals[c.seal]
  const target={id,name:c.name,enemy:c.enemy,region:c.region,formation:c.formation,battlefield:c.battlefield,
    enemyBonus:(c.power||0)/100,seal:c.seal,defenders:roster(c.soldiers),march:0,loot:{},opposition:c.foes?.map(asset=>guest(officer(asset),c.level)),
    scouting:rule?rule.name+' · '+rule.goal+'，否则第二轮守军增伤 '+rule.percent+'%。':c.hint}
  const m=campaignGrid(b,id,target,formation,army,heroes,now,0,null)
  const run=s.journey??={won:{},wear:{},serial:0,reports:{}}
  m.journey={serial:++run.serial,chapter:id,art:c.art}
  m.practice=target
  m.end=m.battleEnd=Number.MAX_SAFE_INTEGER
  run.active=m
  return c.name+' · 已列阵'
}

export function orderJourney(g,cmd,now){
  const s=g.state,run=s.journey,m=run?.active
  if(!m||cmd?.serial!==m.journey.serial||!resolveGrid(m,cmd,now))return ''
  if(!m.outcome)return '第 '+m.rounds.length+' 回合已保存'
  const c=chapterById(m.targetId),victory=m.outcome==='win',first=victory&&!cleared(s,c.id)
  const loss=m.count-m.player
  if(victory)run.won[c.id]=Math.min(loss,run.won[c.id]??Infinity)
  m.journey.first=first
  m.end=now
  m.awards=[]
  if(first){
    m.journey.loot={...c.loot}
    m.loot={elite:c.floor&&c.floor%3===0?2:1}
    s.wallet.elite+=m.loot.elite
    for(const h of m.team.filter(h=>!h.guest)){
      const p=g.heroRecord(h.index),xp=c.floor?25+c.floor*5:20
      p.xp+=xp;s.heroProgress[h.index]=p
      m.awards.push({name:h.name,index:h.index,xp})
    }
  }
  run.reports[c.id]=m
  delete run.active
  return c.name+' · '+(first?'首胜，获得'+c.loot.name:victory?'再战获胜':'可调整编队再战')
}

export function equipRelic(g,hero,id){
  const s=g.state,run=s.journey
  if(!run||!Number.isInteger(hero)||!s.owned.includes(hero))return ''
  if(id===null){
    if(!run.wear[hero])return ''
    delete run.wear[hero]
    return g.heroes[hero].name+'已卸下宝物'
  }
  const c=chapterById(id)
  if(!c||!cleared(s,id))return ''
  for(const [owner,key] of Object.entries(run.wear))if(key===id)delete run.wear[owner]
  run.wear[hero]=id
  return g.heroes[hero].name+'已佩戴'+c.loot.name
}
