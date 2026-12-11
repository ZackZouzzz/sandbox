import {test,expect} from '@playwright/test'

test('从江东军报走完渡口线，决战归营后看粮船并领取补给',async({page},info)=>{
  await page.clock.install()
  await page.goto('/')
  await page.waitForSelector('#marker-town img',{state:'attached'})
  await page.evaluate(()=>{
    const s=(window as any).Sanguo.state
    s.guideDone=true;s.owned=[1,2,3];s.expeditionTeams={0:s.owned};s.levels.town=10
    for(const i of s.owned)s.heroProgress[i]={level:10}
    s.units={spear:40,horse:40,engineer:40,bow:100};s.wallet.troops=220
    localStorage.setItem('sanguo-rise-v1',JSON.stringify(s))
  })
  await page.reload()
  const panel=page.getByRole('region',{name:'江东争渡'})
  await panel.locator('[data-crossing=scout]').click()
  await expect(panel).toContainText('18%')
  await panel.locator('[data-crossing=landing]').click()
  await expect(panel).toContainText('夺下柴桑')
  await page.reload()
  for(const id of ['chaisang-woods','huochuan']){
    await panel.locator('[data-crossing=go]').click()
    if(id==='huochuan'){
      await expect(page.locator('#pane')).toContainText('74 人')
      for(const unit of ['spear','horse','engineer'])await page.locator('#muster-'+unit).fill('0')
      await page.locator('#muster-bow').fill('100')
    }
    await page.locator('#deploy-army').click()
    await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission?.targetId)).toBe(id)
    const delta=await page.evaluate(()=>(window as any).Sanguo.state.mission.end-Date.now()+1500)
    await page.clock.fastForward(delta)
    await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission)).toBeNull()
    await expect(panel).toContainText(id==='huochuan'?'横江通航':'决战横江')
  }
  await expect(page.locator('#pin-huochuan')).toContainText('横江渡 · 通航')
  await expect(page.locator('#crossing-freight')).toBeVisible()
  await page.locator('#realm-map').screenshot({path:info.outputPath('waterway.png')})
  await page.locator('#report-0').click();await expect(page.locator('#pane')).toContainText('14 名火船工兵')
  await page.reload();await page.clock.fastForward(61000)
  const food=()=>page.evaluate(()=>(window as any).Sanguo.state.wallet.food)
  const before=await food()
  await panel.locator('[data-crossing=supply]').click()
  await expect.poll(food).toBe(before+12)
  await panel.locator('[data-crossing=supply]').click()
  expect(await food()).toBe(before+12)
})
