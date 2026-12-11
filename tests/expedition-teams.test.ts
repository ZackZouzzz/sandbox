import {expect,it} from 'vitest'
import {command,openGame} from '../src/core/server-game'

it('旧存档迁入后按等级排序，指令仅保存拥有的三个不同武将并保留其他队伍',()=>{
  const seed=openGame(null).state
  delete seed.expeditionTeams
  seed.owned=[1,9,3,2]
  seed.heroProgress={1:{level:2},9:{level:7},3:{level:1},2:{level:4}}
  const game=openGame(seed)
  expect(game.orderedOfficers()).toEqual([9,2,1,3])
  expect(game.expeditionTeams()).toEqual([null,null,null,null,null])
  expect(command(game,'saveExpeditionTeam',[0,[9,9,1]],()=>.5)).toBe('')
  expect(command(game,'saveExpeditionTeam',[0,[9,18,1]],()=>.5)).toBe('')
  expect(command(game,'saveExpeditionTeam',[5,[9,2,1]],()=>.5)).toBe('')
  expect(command(game,'saveExpeditionTeam',[0,[9,2,1]],()=>.5)).toContain('已保存')
  expect(command(game,'saveExpeditionTeam',[1,[3,1,9]],()=>.5)).toContain('已保存')
  const otherDevice=openGame(JSON.parse(JSON.stringify(game.state)))
  const snapshot=otherDevice.expeditionTeams()
  expect(snapshot).toEqual([[9,2,1],[3,1,9],null,null,null])
  snapshot[0][0]=18
  expect(otherDevice.expeditionTeams()[0]).toEqual([9,2,1])
  expect(command(otherDevice,'saveExpeditionTeam',[0,[]],()=>.5)).toContain('已清空')
  expect(otherDevice.expeditionTeams()[1]).toEqual([3,1,9])
  expect(otherDevice.state.wallet).toEqual(seed.wallet)
})
