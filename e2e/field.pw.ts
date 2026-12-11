import {test,expect} from '@playwright/test'

test('行军中可立即推演，跳至结果不结算实际出征',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.locator('#marker-town').waitFor()
  await page.evaluate(()=>{
    const {Sanguo:g,SanguoBattle:b}=window as any
    const army={spear:12,horse:0,engineer:0,bow:0}
    g.state.mission=b.create(12,'wedge','bandits',Date.now()+30000,()=>.5,0,army)
    localStorage.setItem('sanguo-rise-v1',JSON.stringify(g.state))
  })
  await page.reload()
  await page.locator('#tab-battle').click()
  await page.locator('[data-battle=detail]').click()
  await expect(page.locator('#duel-march-progress')).toBeVisible()
  const before=await page.evaluate(()=>JSON.stringify((window as any).Sanguo.state.mission))
  await page.getByRole('button',{name:'立即查看推演'}).click()
  await expect(page.locator('#duel-mode')).toContainText('实际部队继续行军')
  await page.getByRole('button',{name:'跳至推演结果'}).click()
  await expect(page.locator('#duel-mode')).toContainText('推演结果')
  expect(await page.evaluate(()=>JSON.stringify((window as any).Sanguo.state.mission))).toBe(before)
  expect(await page.evaluate(()=>(window as any).Sanguo.state.reports)).toEqual([])
})

test('2.5D 战报按每次命中还原兵力，旧档可读且回放不改结算',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.locator('#marker-town').waitFor()
  await page.evaluate(()=>{
    const g=(window as any).Sanguo,b=(window as any).SanguoBattle,key='sanguo-rise-v1'
    const s=JSON.parse(localStorage.getItem(key)!)
    g.state.owned=[1,2,4];s.owned=g.state.owned;s.guideDone=true
    const team=g.state.owned.map(g.commandProfile)
    const battle=b.create(50,'crane','qishan-quarry',1000,()=>.03,0,{spear:12,bow:12,horse:8,engineer:18},team)
    s.reports=[battle,{targetId:'bandits',count:8,formation:'wedge',player:7,outcome:'win',loot:{},rounds:[{player:7,enemy:0,playersLost:1,enemiesLost:6}]}]
    localStorage.setItem(key,JSON.stringify(s))
  })
  await page.reload()
  await page.locator('#tab-battle').click()
  await page.locator('#report-0').click()
  await page.locator('[data-battle=detail]').click()
  await expect(page.locator('#duel-field')).toBeVisible()
  await expect(page.locator('#duel-play')).toHaveText('播放')
  await page.locator('#duel-speed').click()
  await expect(page.locator('#duel-speed')).toHaveText('2 倍速')
  await page.locator('#duel-speed').click()
  await expect(page.locator('#duel-speed')).toHaveText('3 倍速')
  const expected=await page.evaluate(()=>{const w=window as any;return w.SanguoBattle.battleTimeline(w.Sanguo.state.reports[0])})
  for(let i=1;i<expected.length;i++){
    await page.locator('#duel-next').click()
    await expect(page.locator('#duel-bar-ally')).toHaveAttribute('aria-valuenow',String(expected[i].player))
    await expect(page.locator('#duel-bar-enemy')).toHaveAttribute('aria-valuenow',String(expected[i].enemy))
    if(expected[i].kind==='skill')await expect(page.locator('#duel-event')).toContainText(expected[i].caster+' · '+expected[i].name)
    if(expected[i].critical)await expect(page.locator('#duel-event')).toContainText('暴击')
  }
  await page.locator('#duel-next').click()
  await expect(page.locator('#duel-event')).toContainText('战局已定')
  await expect(page.locator('#duel-mode')).toContainText('战斗已结算')
  await expect(page.locator('#duel-next')).toBeDisabled()
  const count=await page.evaluate(()=>JSON.parse(localStorage.getItem('sanguo-rise-v1')!).reports.length)
  await page.locator('#duel-seek').focus()
  await page.keyboard.press('Home')
  await expect(page.locator('#duel-bar-ally')).toHaveAttribute('aria-valuenow','50')
  expect(await page.evaluate(()=>document.querySelector('dialog[open]')!.scrollWidth<=document.querySelector('dialog[open]')!.clientWidth)).toBe(true)
  await page.locator('#duel-skip').click()
  await expect(page.locator('#battle-detail')).toBeHidden()
  await expect(page.locator('#pane h1')).toHaveText('战报回放')
  await page.locator('[data-battle=back]').click()
  await page.locator('#report-1').click()
  await page.locator('[data-battle=detail]').click()
  await expect(page.locator('#duel-roster-ally')).toContainText('未记录兵种')
  await page.locator('#duel-next').click()
  await expect(page.locator('#duel-event')).toContainText('敌方损失 6 人')
  await page.locator('#duel-next').click()
  await expect(page.locator('#duel-bar-ally')).toHaveAttribute('aria-valuenow','7')
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('sanguo-rise-v1')!).reports.length)).toBe(count)
  expect(errors).toEqual([])
})

