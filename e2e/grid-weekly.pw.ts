import {expect,test} from '@playwright/test'

test('江东九宫 · 三关续战、军令回放和同阵托管试算',async({page})=>{
  test.setTimeout(100000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/')
  await page.waitForSelector('#tab-heroes:enabled')
  await page.evaluate(()=>{
    const key='sanguo-rise-v1',s=JSON.parse(localStorage.getItem(key)!)
    s.campaign.hefei=true;s.guideDone=true;s.owned=[9,1,12,0,2,3]
    s.heroProgress={9:{level:5},1:{level:5},12:{level:5}}
    s.levels.town=6
    localStorage.setItem(key,JSON.stringify(s))
  })
  const hall=page.locator('#east-weekly')
  const field=page.locator('dialog[aria-label="九宫出征"]')
  const act=(s:string)=>hall.locator('[data-weekly='+s+']').click()
  const hit=(s:string)=>field.locator(s).click()
  async function enter(){
    await page.reload()
    await page.waitForSelector('#tab-heroes:enabled')
    await page.locator('[data-east-weekly]').first().click()
    await expect(hall).toBeVisible()
    expect(await hall.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1)
  }
  await enter()
  await act('preset')
  await act('grid')
  await expect(field).toContainText('引火连舟')
  await hit('#g-go')
  await page.waitForFunction(()=>(window as any).Sanguo.state.eastWeekly.battle.rounds.length===1)
  await enter()
  await expect(hall).toContainText('第 2 回合')
  await act('resume')
  await expect(field.locator('#g-tip')).toContainText('已反制')
  await hit('#speed');await hit('#speed')
  await hit('#g-auto')
  await expect(field.locator('#g-panel[open]')).toContainText('本周首胜',{timeout:40000})
  await hit('#g-body [data-do=leave]')
  await expect(hall).toContainText('通关 1 / 3')
  await act('watch')
  await field.getByRole('button',{name:'回看火船撞阵'}).click()
  await expect(field.locator('#g-round')).toContainText('2')
  await hit('[data-do=endReplay]')
  await hit('#g-body [data-do=leave]')
  await act('predict')
  await expect(hall.locator('#river-advice')).toContainText('当前编队托管损兵',{timeout:15000})
  await hall.locator('[data-weekly=apply]').first().click()
  await act('grid');await hit('#leave')
  await act('finish')
  await expect(hall).toContainText('B 比 A 少损')
  for(const id of ['weekly-cables','weekly-landing']){
    await hall.locator('[data-weekly=stage][value='+id+']').click()
    await act('preset');await act('grid')
    await expect(field).toContainText(id==='weekly-cables'?'横索扫阵':'轻骑穿营')
    await hit('#leave');await act('finish')
    await expect(hall).toContainText('已反制')
  }
  await expect(hall).toContainText('通关 3 / 3')
  expect(await page.evaluate(()=>(window as any).Sanguo.state.wallet.elite)).toBe(5)
  expect(errors).toEqual([])
})
