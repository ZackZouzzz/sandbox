import {test,expect} from '@playwright/test'

test('从江东军情比较截令，正式归营后只收一次首胜',async({page})=>{
  await page.clock.install({time:new Date('2026-12-03T03:00:00Z')})
  await page.goto('/');await page.waitForSelector('#marker-town img',{state:'attached'})
  await page.evaluate(()=>{
    const key='sanguo-rise-v1',s=JSON.parse(localStorage.getItem(key)!)
    s.guideDone=true;s.levels.town=10;s.owned=[1,2,3];s.expeditionTeams={0:s.owned};s.heroProgress={1:{level:10},2:{level:10},3:{level:10}}
    s.units={spear:48,engineer:56,bow:56,horse:60};s.wallet.troops=220
    localStorage.setItem(key,JSON.stringify(s))
  })
  await page.reload();await page.waitForSelector('#marker-town img',{state:'attached'});await page.locator('[data-map-mode=world]').click();await page.locator('.region-marker[data-region=east]').click()
  await page.getByText('本区高阶守军 · 4～10 级').click()
  await page.locator('#pane [data-target=sanying]').click()
  await expect(page.locator('#guard-scout')).toContainText('首轮齐射')
  await page.locator('[data-formation=wedge]').click()
  for(const [k,n] of Object.entries({spear:48,engineer:56,bow:56,horse:60}))await page.locator('#muster-'+k).fill(String(n))
  await page.getByRole('button',{name:'对比两套配队'}).click()
  await page.locator('[data-battle=compare-slot][data-choice="1"]').click()
  await page.locator('[data-battle=intercept-order][data-choice=fire]').click()
  await expect(page.locator('[data-plan=A]')).toContainText('压弩营')
  await expect(page.locator('[data-plan=B]')).toContainText('断火船')
  await page.locator('[data-comparison-trial="1"]').click()
  await expect(page.locator('#duel-title')).toContainText('濡须三营都督')
  await page.getByText('返回配队对比').click()
  const balance=await page.evaluate(()=>(window as any).Sanguo.state.wallet.elite)
  await page.locator('#deploy-army').click()
  await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission?.order)).toBe('fire')
  await page.reload();await page.waitForSelector('#marker-town img',{state:'attached'});await page.clock.fastForward(90000)
  const result=()=>page.evaluate(()=>{const s=(window as any).Sanguo.state;return [s.eliteVictories.sanying,s.wallet.elite,s.reports[0]?.awards.length,s.reports[0]?.order]})
  await expect.poll(result).toEqual([true,balance+3,3,'fire'])
  await page.reload();await page.waitForSelector('#marker-town img',{state:'attached'});expect(await result()).toEqual([true,balance+3,3,'fire'])
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

