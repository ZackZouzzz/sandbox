import {expect,test} from '@playwright/test'

test('空档只点同一张卡片，等待、刷新、首战结算和打开战报',async({page})=>{
  await page.goto('/')
  const guide=page.locator('#march-guide'),next=guide.locator('.primary')
  await expect(next).toContainText('招募一次');await next.click()
  await expect(next).toContainText('训练长矛兵');await next.click()
  await page.reload()
  await expect(guide).toContainText('首战指引')
  const clicked=[]
  for(let i=0;i<9;i++){
    await expect(next).toBeEnabled({timeout:30000})
    const text=(await next.textContent())!
    clicked.push(text);await next.click()
    if(text.includes('查看首战战报'))break
    await expect(next).not.toHaveText(text)
  }
  expect(clicked.join('|')).toContain('训练弓兵')
  expect(clicked.join('|')).toContain('出征流寇营地')
  expect(clicked.at(-1)).toContain('查看首战战报')
  await expect(guide).toBeHidden()
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('sanguo-rise-v1')!))
  expect(data.guideDone).toBe(true);expect(data.owned).toHaveLength(1);expect(data.reports).toHaveLength(1)
  expect(data.reports[0].army.bow).toBeGreaterThan(0)
  await page.reload();await expect(guide).toBeHidden()
})

