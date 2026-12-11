import {expect,test} from '@playwright/test'

test('江东周战役从进军入口打三关，从战报采用换兵方案并复看两场',async({page})=>{
  await page.clock.install({time:new Date('2026-12-05T12:00:00Z')})
  await page.goto('/');await page.locator('#marker-town').waitFor()
  await page.evaluate(()=>{
    const key='sanguo-rise-v1',s=JSON.parse(localStorage.getItem(key)!)
    s.campaign.hefei=true;s.guideDone=true;s.owned=[0,1,2,3,4,5,6,7]
    localStorage.setItem(key,JSON.stringify(s))
  })
  const hall=page.locator('#east-weekly')
  async function open(){
    await page.locator('[data-east-weekly]').first().click()
    await expect(hall).toBeVisible()
  }
  const stage=(id:string)=>hall.locator('[data-weekly=stage][value="'+id+'"]')
  async function army(a:Record<string,number>){
    for(const [id,n] of Object.entries(a))await hall.locator('#weekly-'+id).fill(String(n))
    await expect(hall.locator('#weekly-strength')).toContainText('48 / 48')
  }
  await page.reload();await open()
  await stage('weekly-cables').click();await expect(hall).toContainText('先赢下上一关')
  await stage('weekly-fire').click();await hall.locator('#weekly-formation').selectOption('square')
  await hall.getByRole('button',{name:'挑战本关'}).click()
  await expect(hall).toContainText('未反制')
  const advice=hall.locator('p').filter({hasText:'兵种'}).filter({has:page.getByRole('button',{name:'采用并调整'})})
  const saved=Number((await advice.innerText()).match(/少损 (\d+)/)![1])
  await advice.getByRole('button',{name:'采用并调整'}).click()
  await hall.getByRole('button',{name:'以当前编队再战'}).click()
  await expect(hall).toContainText('B 比 A 少损 '+saved+' 人')
  for(const label of ['回看 A','回看 B']){
    await hall.getByRole('button',{name:label}).click()
    await expect(page.locator('#battle-detail')).toContainText('火船迫岸')
    await page.getByRole('button',{name:'返回周战报',exact:true}).click()
  }
  await hall.getByRole('button',{name:'换将换兵换阵再打'}).click()
  await hall.locator('#weekly-seat-2').selectOption('3')
  await hall.locator('#weekly-formation').selectOption('wedge')
  await army({spear:14,horse:12,engineer:6,bow:16})
  await hall.getByRole('button',{name:'以当前编队再战'}).click()
  await expect(hall).toContainText('火船撞阵 · 出发弓兵 16 / 16 · 已反制')
  await stage('weekly-cables').click();await hall.locator('#weekly-formation').selectOption('crane')
  await army({spear:17,horse:6,engineer:17,bow:8});await hall.getByRole('button',{name:'挑战本关'}).click()
  await expect(hall).toContainText('铁索封江 · 存活工兵')
  await stage('weekly-landing').click();await hall.locator('#weekly-formation').selectOption('square')
  await army({spear:27,horse:5,engineer:6,bow:10});await hall.getByRole('button',{name:'挑战本关'}).click()
  await expect(hall).toContainText('通关 3 / 3')
  await expect(hall).toContainText('精英券 +3')
  expect(await hall.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
  await page.reload();await open();await stage('weekly-landing').click()
  await expect(hall).toContainText('A 首次 · 胜利')
})

