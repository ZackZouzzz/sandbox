import {test,expect} from '@playwright/test'

test('成都驻防，两队分进，增援汉中后刷新并分别归营',async({page})=>{
  test.setTimeout(90000)
  const errors:string[]=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto('/')
  await expect(page.locator('#tab-heroes')).toBeEnabled()
  await page.evaluate(()=>{
    const g=(window as any).Sanguo,s=g.state
    s.owned=Array.from({length:15},(_,i)=>i)
    s.guideDone=true;s.levels.town=5;s.wallet.food=12500;s.wallet.troops=12000
    s.units={spear:4800,horse:2600,bow:3600,engineer:1000}
    s.territory['chengdu-fields']=Date.now()
    for(let slot=0;slot<5;slot++){
      g.saveExpeditionTeam(slot,s.owned.slice(slot*3,slot*3+3))
      g.saveLoadout(slot,['square','wedge','crane'][slot%3],{spear:800,horse:400,bow:500,engineer:100})
    }
  })
  await page.reload()
  const click=(selector:string)=>page.locator(selector).first().click()
  await click('[data-map-mode=world]')
  await click('#region-west')
  await click('#pin-chengdu-fields')
  await click('[data-battle=post]')
  await expect(page.locator('[data-field-post]')).toHaveCount(1)
  for(const id of ['hanzhong-woods','qishan-quarry']){
    await click('#pin-'+id)
    await click('.grid-plan summary')
    await click('[data-battle=grid-march]')
    await expect(page.locator('[data-field-next]')).toBeVisible()
    if(id==='hanzhong-woods')await click('[data-field-next]')
  }
  await click('[data-field-aid]')
  await click('[data-battle=aid]')
  const rows=page.locator('.field-row')
  await expect(rows).toHaveCount(4)
  await page.reload()
  await expect(rows).toHaveCount(4)
  await expect(page.locator('.battle-map:visible')).toHaveCount(4)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await expect(rows.first()).toContainText('驻防',{timeout:10000})
  await click('[data-field-view]')
  await expect(page.locator('[data-battle=grid-finish]')).toBeVisible({timeout:12000})
  await click('[data-battle=grid-open]')
  await expect(page.locator('[data-force="2"]')).toContainText('受攻',{timeout:12000})
  await click('#g-go')
  await expect(page.locator('[data-force="2"]')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('[data-pick="14"]')).toBeVisible()
  await expect(page.locator('#g-go')).toHaveText('合击出战')
  await click('#g-go')
  await page.waitForFunction(()=>(window as any).Sanguo.field.attacks().find((m:any)=>m.slot===1)?.rounds[0]?.aid)
  await page.reload()
  await click('[data-field-view]')
  await expect(page.locator('[data-battle=grid-open]')).toHaveText('继续指挥')
  await click('[data-battle=grid-finish]')
  await click('[data-field-recall]')
  await expect(rows).toHaveCount(1,{timeout:9000})
  await click('[data-field-view]')
  await click('[data-battle=grid-finish]')
  await expect(rows).toHaveCount(0,{timeout:9000})
  await page.reload()
  await expect(page.locator('#tab-heroes')).toBeEnabled()
  const result=await page.evaluate(()=>{
    const g=(window as any).Sanguo,s=g.state
    return [s.reports.length,s.reports.find((m:any)=>m.slot===1).aid.slot,
      s.wallet.troops===(window as any).SanguoBattle.total(g.field.available())]
  })
  expect(result).toEqual([2,3,true])
  await click('#tab-battle')
  await click('[data-report="1"]')
  await expect(page.locator('.joint-ledger>div')).toHaveCount(2)
  for(const i of [0,1]){
    const block=page.locator('.joint-ledger>div').nth(i)
    await expect(block).toContainText(/击退 \d+.*损兵 \d+/)
    await expect(block).toContainText(/战功.*\+\d+/)
    await expect(block).toContainText('重伤')
  }
  await click('button:has-text("回看会师")')
  await expect(page.locator('#g-forces')).toBeVisible()
  await expect(page.locator('#g-go')).toHaveText('暂停')
  await click('#g-go')
  await click('[data-force="2"]')
  await expect(page.locator('[data-pick="14"]')).toBeVisible()
  expect(errors).toEqual([])
})
