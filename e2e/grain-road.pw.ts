import {expect,test} from '@playwright/test'

for(const id of ['road-escort','road-relief']){
  test('剑阁旧档从军情编队至回营并查看实际收益 '+id,async({page})=>{
    await page.clock.install({time:new Date('2026-12-03T04:00:00Z')})
    await page.goto('/');await page.waitForSelector('#marker-town')
    await page.evaluate(()=>{
      const key='sanguo-rise-v1',s=JSON.parse(localStorage.getItem(key)!)
      s.campaign.jiange=true;s.guideDone=true;s.owned=[1,2,3];s.expeditionTeams={0:s.owned};s.levels.town=2
      s.units={spear:24,horse:6,engineer:8,bow:10};s.wallet.troops=48
      delete s.roadDay;delete s.roadGrain
      localStorage.setItem(key,JSON.stringify(s))
    })
    await page.reload()
    const intel=page.locator('#road-intel')
    await expect(intel).toContainText('汉中粮道')
    await intel.locator('[data-road="'+id+'"]').click()
    await page.locator('[data-seat="1"]').selectOption('2')
    await page.locator('#muster-horse').fill('3')
    if(id==='road-escort')await expect(page.locator('#road-preview')).toContainText('40 粮')
    await page.locator('#muster-horse').fill('6')
    await page.locator('#muster-spear').fill('24')
    if(id==='road-escort')await expect(page.locator('#road-preview')).toContainText('60 粮')
    else await expect(page.locator('#road-preview')).toContainText('战功')
    await page.locator('#deploy-army').click()
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sanguo-rise-v1')!))
    await expect.poll(async()=>(await state()).mission?.targetId).toBe(id)
    await page.reload()
    await page.waitForSelector('#marker-town',{state:'attached'})
    await page.clock.fastForward(65000)
    await expect.poll(async()=>(await state()).mission).toBeNull()
    await expect(intel.locator('[data-road]')).toHaveCount(0)
    await intel.locator('[data-road-report]').click()
    const text=id==='road-escort'?'护粮 60':'额外获得 16 战功'
    await expect(page.locator('#pane')).toContainText(text)
    if(id==='road-escort'){
      await intel.locator('[data-road-farm]').click()
      const food=(await state()).wallet.food
      const claim=page.locator('[data-action=work]')
      const total=Number((await claim.innerText()).match(/\+(\d+)/)![1])
      await expect(page.locator('#pane')).toContainText('汉中护粮 +60')
      await claim.click();await expect.poll(async()=>(await state()).wallet.food).toBe(food+total)
    }
    const saved=await state()
    expect(saved.roadGrain).toBe(0)
    await page.reload();await expect(intel).toContainText('本日军令已用')
    expect((await state()).reports).toHaveLength(1)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  })
}

