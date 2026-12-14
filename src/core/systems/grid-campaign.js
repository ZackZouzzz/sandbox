import {assigned} from './mobilization'
import officers from '../../data/officers.json'
import {Formation as G} from './grid'
import {teamBonds} from './grid-skills'
import {count,generals,layouts,troops} from './grid-army'
import {gridFormations,fieldArmy,fieldRules} from './grid-field'

const regiments={spear:['枪卫','列矛横扫',1],horse:['游骑','疾骑突入',0],bow:['弩手','攒射',2],engineer:['垒卒','开道',1]}
const deployment=id=>layouts[gridFormations.indexOf(id)].slots
export const gridDeadline=300000
const returnTime=3500
// Real armies are not rounded to exercise batches. Draw three detachments
// from the stock, then retain every remaining soldier in their original type.
function detach(army,team,strength){
  const pool={...army},size=Math.max(1,Math.round(count(pool)*.15))
  const leaders=[0,1,2].map(i=>{
    const body=strength?Math.max(1,Math.round(strength[i].size*.45)):size
    const hero=team[i],profile=generals[hero?.asset]
    const type=profile&&pool[profile.affinity]>=body?profile.affinity:Object.keys(troops).sort((a,b)=>pool[b]-pool[a])[0]
    // A shared camp can have only one or two defenders left after another party hits it.
    const max=Math.min(body,pool[type],Math.max(1,count(pool)-(2-i)))
    pool[type]-=max
    if(hero){
      const baseline=officers[hero.index].skills[0].amount
      const mastery=(hero.skills[0].amount-baseline)/100
      return {...profile,...(hero.relic?{relic:hero.relic}:{}),level:hero.level,boost:(hero.attack||0)+mastery,type,max}
    }
    const [name,skill,shape]=regiments[type]
    return {name:name+'甲乙丙'[i],skill,shape,key:type,type,max,npc:true,level:1}
  })
  if(strength){
    // Pool the line regiments only after allocating every soldier to a commander.
    const remainder={...pool}
    leaders.forEach((u,i)=>{
      const share=strength[i],line={}
      let need=share.size-u.max
      for(const k of Object.keys(remainder)){
        line[k]=Math.min(need,remainder[k]);remainder[k]-=line[k];need-=line[k]
      }
      u.command={...share,line}
    })
  }
  return [...leaders,...Object.entries(troops).map(([key,name])=>({key,type:key,name,max:pool[key]}))]
}
export function campaignGrid(b,targetId,target,formation,army,team,now,bonus,pact){
  const enemyArmy=b.defendingArmy(target),foes=target.opposition||[]
  const bonds=(list,army)=>teamBonds({team:list.map(h=>h.asset),army})
  const strength=team.length===3&&count(army)>=300?assigned(team,count(army)):null
  const opening=G.assemble([detach(army,team,strength),detach(enemyArmy,foes)],[bonds(team,army),bonds(foes,enemyArmy)],
    [deployment(formation),deployment(target.formation)])
  opening.field=fieldRules(b,target,team,army,formation,bonus,pact)
  const arrive=now+Math.round(target.march*(1-(pact?.travel||0)))
  return {targetId,formation,army:{...army},count:count(army),player:count(army),playerUnits:{...army},enemyArmy,enemy:count(enemyArmy),
    team,commander:team[0],pact,opponent:{name:target.enemy||target.name,formation:target.formation,troops:count(enemyArmy)},
    start:now,arrive,battleEnd:arrive+gridDeadline,end:arrive+gridDeadline+returnTime,
    grid:{opening,frames:[],reward:b.victoryLoot(target,pact)},rounds:[],loot:{}}
}

// Only mutable fields are stored per frame. Reports replay actual snapshots,
// without invoking the damage rules or dispatching any commands.
function pack({snap,...frame}){
  return {...frame,rest:snap.rest,over:snap.over,rows:snap.units.map(u=>[u.slot,u.hp,u.kills,u.rage,u.fraction||0,u.status])}
}
function unpack(grid,{rows,rest,over,...frame}){
  const units=grid.opening.units.map((u,i)=>{
    const [slot,hp,kills,rage,fraction,status]=rows[i]
    return {...u,slot,hp,kills,rage,fraction,status}
  })
  return {...frame,snap:{...grid.opening,units,rest,over,round:frame.round}}
}
export const campaignTrace=grid=>grid.frames.map(f=>unpack(grid,f))
export function campaignState(grid){
  return grid.frames.length?G.next([unpack(grid,grid.frames.at(-1))]):structuredClone(grid.opening)
}

function arrange(s,slots){
  if(!Array.isArray(slots)||slots.length!==7||new Set(slots).size!==7||
    !slots.every(k=>Number.isInteger(k)&&k>=0&&k<9))return false
  if(s.round===1){slots.forEach((p,i)=>s.units[i].slot=p);return true}
  const moved=G.army(s,0).find(u=>slots[u.id]!==u.slot)
  if(moved&&!G.move(s,moved.slot,slots[moved.id]))return false
  return slots.every((p,i)=>s.units[i].slot===p)
}
export function resolveGrid(m,command,now,timeout=false){
  if(!m?.grid||m.outcome||now<m.arrive||(!timeout&&now>=m.battleEnd))return false
  let state=campaignState(m.grid)
  if(!timeout){
    if(command?.start!==m.start||command.round!==state.round)return false
    if(command.finish!==true&&!arrange(state,command.slots))return false
  }
  const finish=timeout||command.finish===true
  do{
    const order=finish?G.autoOrder(state,true):{id:command.id,aim:command.aim,ultimate:command.ultimate}
    const frames=G.play(state,order)
    if(!frames.length)return false
    const initial=frames[0]
    state=G.next(frames)
    const player=G.total(state,0),enemy=G.total(state,1)
    const effects=frames.flatMap(f=>f.casts.filter(c=>state.units[c.id].i<3).map(c=>{
      const u=state.units[c.id]
      return {side:u.side?'enemy':'ally',name:c.name,caster:u.name,asset:u.key}
    }))
    m.rounds.push({player,enemy,playersLost:m.player-player,enemiesLost:m.enemy-enemy,
      playerUnits:fieldArmy(state,0),enemyUnits:fieldArmy(state,1),effects,
      water:initial.event,enemyFormation:initial.enemyFormation,field:initial.field})
    m.grid.frames.push(...frames.map(pack))
    m.player=player;m.enemy=enemy;m.playerUnits=fieldArmy(state,0)
  }while(finish&&!state.over)
  if(state.over){
    m.outcome=state.over==='胜利'?'win':state.over==='败北'?'loss':'draw'
    if(m.outcome==='win')m.loot={...m.grid.reward}
    m.battleEnd=timeout?m.battleEnd:now
    m.end=m.battleEnd+(m.player?returnTime:0)
    if(timeout)m.grid.timeout=true
  }
  return true
}
