import {expect,test} from '@playwright/test'

test('旧档可选战区、立约、实际占地破关并接续下一路',async({page})=>{
  await page.clock.install()
  await page.goto('/')
  await page.waitForSelector('#marker-town')
  await page.evaluate(()=>{
    const g=(window as any).Sanguo,s=g.state
    s.levels.town=2;s.units.spear=s.wallet.troops=48
    s.owned=[0,1,3];s.expeditionTeams={0:s.owned};s.heroProgress[0]={...g.heroRecord(0),level:3}
    const start=Date.now()-120000
    g.deploy('bandits','wedge',24,start,()=>.4,{spear:24,bow:0,horse:0,engineer:0},[0,1]);g.settleBattle(start+60000);g.finishGuide()
    g.deploy('chengdu-fields','wedge',s.wallet.troops,start+61000,()=>.4,{...s.units},[0,1]);g.settleBattle(Date.now())
    const legacy=JSON.parse(localStorage.getItem('sanguo-rise-v1')!)
    delete legacy.frontRegion;delete legacy.frontCollapsed
    localStorage.setItem('sanguo-rise-v1',JSON.stringify(legacy))
  })
  await page.reload()
  const panel=page.locator('#front-advance')
  await expect(panel).toContainText('成都粮田')
  await panel.locator('[data-front-pref=east]').click();await expect(panel).toContainText('编队攻柴桑林地')
  await panel.locator('[data-front-pref=hide]').click();await page.reload()
  await panel.locator('[data-front-pref=show]').click();await expect(panel).toContainText('编队攻柴桑林地')
  await panel.locator('[data-front-pref=west]').click()
  await panel.locator('[data-front-go=pact]').click();await page.locator('[data-battle=pact][data-choice=patrol]').click()
  await panel.locator('[data-front-pref=show]').click();await expect(panel).toContainText('已立约')
  for(const [id,name] of [['hanzhong-woods','汉中林地'],['jiange','剑阁']]){
    const go=panel.locator('[data-front-go=action]')
    await expect(go).toHaveAttribute('data-id',id)
    if(id==='jiange')await expect(panel).toContainText('关卡可攻')
    await go.click()
    await expect(page.locator('#pane')).toContainText(name)
    await page.locator('#muster-spear').fill(String(await page.evaluate(()=>(window as any).Sanguo.state.units.spear)))
    await page.locator('#deploy-army').click()
    await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission?.targetId)).toBe(id)
    // Advance only the test clock. The normal settlement loop awards the battle.
    const remaining=await page.evaluate(()=>(window as any).Sanguo.state.mission.end-Date.now()+2000)
    await page.clock.fastForward(remaining)
    await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission)).toBeNull()
    await panel.locator('[data-front-pref=show]').click()
  }
  await expect(panel).toContainText('编队攻江陵屯田')
  await expect(panel).toContainText('1 / 3 关')
  const issued=await page.evaluate(()=>(window as any).Sanguo.state.wallet.elite)
  await page.reload();await expect(panel).toContainText('编队攻江陵屯田')
  expect(await page.evaluate(()=>(window as any).Sanguo.state.wallet.elite)).toBe(issued)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

