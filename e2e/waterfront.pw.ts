import {expect,test} from '@playwright/test'

for(const [region,id,name] of [
  ['central','ford-bridge','架桥突击'],['central','ford-hold','渡头枪垒'],
  ['east','river-skiffs','轻舟先射'],['east','river-cargo','接舷合击']
]){
  test(id+' 从旧存档配兵出征，到逐次命中回放',async({page})=>{
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.clock.install({time:new Date('2026-12-03T03:00:00Z')})
    await page.goto('/');await page.waitForSelector('#marker-town img')
    await page.evaluate(()=>{
      const key='sanguo-rise-v1',s=JSON.parse(localStorage.getItem(key)!)
      s.campaign={jiange:true,xiangyang:true,hefei:true};delete s.waterDays
      s.guideDone=true;s.owned=[1,2,3];s.expeditionTeams={0:s.owned};s.units={spear:18,horse:6,engineer:10,bow:14};s.wallet.troops=48;s.levels.town=2
      localStorage.setItem(key,JSON.stringify(s))
    })
    await page.reload()
    await page.locator('[data-road-district='+region+']').click()
    await page.locator('[data-road='+id+']').click()
    const preview=page.locator('#road-preview')
    await page.getByRole('button',{name:'按战法配兵'}).click()
    await expect(preview).toContainText(name)
    if(id==='river-skiffs'){
      await expect(preview).toContainText('全队 22/22');await expect(preview).toContainText('5 秒')
      const spear=page.locator('#muster-spear')
      await spear.fill(String(Number(await spear.inputValue())+1));await expect(preview).toContainText('10 秒')
      await page.getByRole('button',{name:'按战法配兵'}).click()
    }
    if(id==='ford-hold')await expect(preview).toContainText('已选方圆阵')
    if(id==='river-cargo')await expect(preview).toContainText('木 65')
    await page.locator('#deploy-army').click()
    await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission?.targetId)).toBe(id)
    await page.reload();await page.waitForSelector('#marker-town',{state:'attached'});await page.clock.fastForward(65000)
    await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission)).toBeNull()
    await page.locator('[data-road-report]').click()
    await expect(page.locator('#pane')).toContainText(name)
    await page.locator('[data-battle=detail]').click()
    const hit=await page.evaluate(()=>{const w=window as any;return w.SanguoBattle.battleTimeline(w.Sanguo.state.reports[0]).findIndex((e:any)=>e.water)})
    expect(hit).toBeGreaterThan(0)
    for(let i=0;i<hit;i++)await page.locator('#duel-next').click()
    await expect(page.locator('#duel-event')).toContainText(name)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  })
}

