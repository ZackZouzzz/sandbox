import {expect,it} from 'vitest'
import {initBattle} from '../src/core/battle'
import {initGame} from '../src/core/game'
import {activeEffects,openingHighlights,terrainFor} from '../src/core/systems/battle-strategy'
import {resolveRound} from '../src/core/systems/formation'
import {createLineupComparison} from '../src/core/systems/lineup-comparison'

initBattle()
const b=(globalThis as any).SanguoBattle
const roster=(spear=0,horse=0,engineer=0,bow=0)=>({spear,horse,engineer,bow})

it('双边按同一地形结算，数值来自配置，旧战报保持原回放',()=>{
  for(const [id,terrain,unit,percent] of [
    ['shu-bandits','栈道','horse',-25],['wan-quarry','高地','bow',15],
    ['shu-pass','关隘','engineer',30],['hanzhong-woods','林地','horse',-12],
  ] as const){
    const site=b.targets[id], ground=terrainFor(site)
    expect(ground.name).toBe(terrain)
    expect(ground.units[unit]).toBe(percent)
    const army={...roster(),[unit]:500}
    const enemyArmy=roster(0,0,0,500)
    const target={...site,campaign:false,formation:'wedge',troops:500,terrain:undefined,defenders:enemyArmy}
    const fight=(ground:string)=>b.create(500,'wedge',id,1,()=>.5,0,army,[],null,{...target,battlefield:ground})
    const actual=fight(site.battlefield||'woods'),plain=fight('plain')
    const hit=(r:any)=>r.rounds[0].enemiesLost
    const receiving=(r:any)=>r.rounds[0].playersLost
    expect(Math.sign(hit(actual)-hit(plain))).toBe(Math.sign(percent+(ground.formations.wedge||0)))
    if(terrain==='高地')expect(receiving(actual)).toBeGreaterThan(receiving(plain))
    const old=JSON.parse(JSON.stringify(actual));delete old.strategy
    expect(b.battleTimeline(old)).toEqual(b.battleTimeline(actual))
  }
})

it('主副将发羁绊，缺兵禁用，同兵种专精不叠加，推演显示实算差值',()=>{
  const game=initGame({read:()=>null,write:()=>{}},false)
  game.state.owned=game.heroes.map((_,index)=>index)
  const index=(asset:string)=>game.heroes.findIndex(h=>h.asset===asset)
  const profile=(asset:string)=>({...game.commandProfile(index(asset)),skills:[]})
  const wei=['zhang-liao','yu-jin','xu-huang'].map(profile)
  const army=roster(12,4),context={army,enemy:roster(6),turn:1,start:16,formation:'wedge',siege:false,edge:false,countered:false}
  const first=resolveRound(wei,context,new Set())
  expect(first.bonuses).toMatchObject({guard:.24,spear:.05,horse:.05})
  expect(first.passives).toEqual([{name:'魏武良将',detail:'全军减伤 +15%'}])
  expect(resolveRound(wei,{...context,turn:2},new Set()).bonuses.guard).toBe(.09)
  const wu=['huang-gai','taishi-ci'].map(profile)
  expect(activeEffects(wu,army).bonds[0].active).toBe(false)
  expect(activeEffects(wu,roster(12,0,0,4)).bonds[0].active).toBe(true)
  const team=['guan-yu','zhao-yun','lu-su'].map(index)
  game.state.owned=team;game.state.units=army
  const target=b.targets.bandits,plan={army,formation:'wedge',team}
  const comparison=createLineupComparison(b)
  comparison.begin('test',plan)
  comparison.choose(1,plan)
  const {rows}=comparison.review(game,{id:'bandits',bonus:0,pact:null,target},{...plan,team:[team[2],...team.slice(0,2)]})
  expect(rows[0].bondText).toMatch(/蜀汉五虎.*全军攻击 \+/)
  expect(rows[1].bondText).toBe('无生效历史羁绊')
  expect(rows[0].report.grid.opening.bonds[0][0].active).toBe(true)
})

it('军情按窗口轮换，资源与出征领取互斥，重读档不重复结算',()=>{
  let raw:string|null=null
  const io={read:()=>raw,write:(value:string)=>{raw=value}}
  let game=initGame(io,false)
  const raid=Date.UTC(2026,0,1,0,0,10),merchant=raid+30*60000,scholar=raid+60*60000
  const active=game.militaryNews('town',raid)
  expect(active.id).toBe('raid')
  game.state.wallet.wood=0
  expect(game.resolveNews('raid',active.slot,'stockade',raid)).toContain('不足')
  game.state.wallet.wood=300
  expect(game.resolveNews('raid',active.slot,'stockade',raid)).toContain('粮草 +42')
  const food=game.state.wallet.food
  game=initGame(io,false)
  expect(game.resolveNews('raid',active.slot,'scouts',raid)).toContain('已处理')
  expect(game.state.wallet.food).toBe(food)
  expect(game.resolveNews('raid',active.slot,'stockade',merchant)).toContain('轮换')
  const offer=game.militaryNews('town',merchant)
  expect(game.resolveNews(offer.id,offer.slot,'trade',merchant)).toContain('石料 +26')
  const visit=game.militaryNews('town',scholar)
  game.state.wallet.wood=200
  const elite=game.state.wallet.elite
  expect(game.resolveNews(visit.id,visit.slot,'banquet',scholar)).toContain('精英券 +1')
  expect(game.state.wallet.elite).toBe(elite+1)
  game.state.units=roster(1600);game.state.wallet.troops=1600;game.state.owned=[0,1,2];game.saveExpeditionTeam(0,game.state.owned)
  const firstField=game.militaryNews('field',raid)
  expect(firstField.target).toBe('news-convoy')
  game.marchGrid(firstField.target,'square',roster(1600),game.state.owned,null,raid)
  const mission=game.state.mission
  expect(mission.news.slot).toBe(firstField.slot)
  game=initGame(io,false)
  expect(game.settleBattle(mission.end)).toContain('战报已存档')
  expect(game.settleBattle(mission.end)).toBe('')
  expect(game.campaignLock(firstField.target,mission.end)).toContain('本轮截粮已出征')
  expect(game.campaignLock(firstField.target,raid+20*60000)).toContain('已结束')
  expect(game.campaignLock(firstField.target,raid+40*60000)).toBe('')
})
