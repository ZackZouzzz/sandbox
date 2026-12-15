import {expect,test} from '@playwright/test'

test('驻军迎敌、城内调援、三张阵分别下令、刷新续战与会师回放',async({page})=>{
  test.setTimeout(100000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/')
  await expect(page.locator('#tab-heroes')).toBeEnabled()
  await page.evaluate(()=>{
    const g=(window as any).Sanguo,s=g.state,now=g.clockNow()
    s.owned=Array.from({length:12},(_,i)=>i)
    s.guideDone=true;s.levels.town=5;s.wallet.food=15000;s.wallet.troops=12000
    s.units={spear:4800,horse:2600,bow:3600,engineer:1000}
    s.territory['qishan-quarry']=now-20000
    const army={spear:800,horse:400,bow:500,engineer:100}
    for(let i=0;i<4;i++){
      g.saveExpeditionTeam(i,s.owned.slice(i*3,i*3+3))
      g.saveLoadout(i,'square',army)
      if(i<2)g.issueField('post','qishan-quarry',i,'square',army,0,now-12000)
    }
  })
  await page.reload()
  const click=(selector:string)=>page.locator(selector).first().click()
  await expect(page.locator('#fort-news')).toContainText('破垒重营')
  await click('#fort-news')
  await expect(page.locator('#g-siege')).toContainText('减伤 20%')
  await click('#g-siege button')
  await expect(page.locator('#field-actions')).toContainText('增援')
  await click('[data-battle=aid]')
  await click('[data-field-fort]')
  await expect(page.locator('[data-force="3"]')).toBeVisible({timeout:15000})
  await expect(page.locator('#g-go')).toHaveText('驻军下令')
  await click('#g-go')
  await expect(page.locator('#g-go')).toHaveText('副守下令')
  await click('#g-go')
  await expect(page.locator('[data-pick="21"]')).toBeVisible()
  await expect(page.locator('#g-go')).toHaveText('合击出战')
  await click('#g-go')
  await page.waitForFunction(()=>(window as any).Sanguo.state.mission?.rounds[0]?.flank)
  await page.reload()
  await expect(page.locator('[data-battle=grid-finish]')).toBeVisible()
  await click('[data-battle=grid-finish]')
  await expect(page.locator('#report-0')).toContainText('守城',{timeout:12000})
  await expect(page.locator('#fort-news')).toBeHidden()
  await click('#report-0')
  const ledger=page.locator('.joint-ledger>div')
  await expect(ledger).toHaveCount(3)
  for(let i=0;i<3;i++){
    await expect(ledger.nth(i)).toContainText(/击退 \d+.*损兵 \d+/)
    await expect(ledger.nth(i)).toContainText(/战功.*\+\d+/)
    await expect(ledger.nth(i)).toContainText('重伤')
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  await click('button:has-text("回看会师")')
  await expect(page.locator('[data-force="3"]')).toBeVisible()
  await click('#g-go')
  await click('[data-force="0"]')
  await expect(page.locator('[data-pick="0"]')).toBeVisible()
  expect(errors).toEqual([])
})
