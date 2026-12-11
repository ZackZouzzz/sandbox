import {expect,test} from '@playwright/test'

test('江东同敌两案，试打后带当前编队出征',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/');await page.waitForSelector('#marker-town img')
  await page.evaluate(()=>{
    const key='sanguo-rise-v1',s=JSON.parse(localStorage.getItem(key)!)
    s.campaign={jiange:true,xiangyang:true,hefei:true};s.guideDone=true;s.levels.town=2;s.owned=[1,2,4];s.expeditionTeams={0:[1,2,4],1:[2,4,1]}
    s.units={spear:18,bow:14,horse:6,engineer:10};s.wallet.troops=48
    localStorage.setItem(key,JSON.stringify(s))
  })
  await page.reload();await page.locator('[data-road-district=east]').click()
  await page.locator('[data-road=river-skiffs]').click()
  const count=async(k:string,n:number)=>page.locator('#muster-'+k).fill(String(n))
  for (const [k,n] of Object.entries({spear:18,horse:4,bow:0,engineer:0})) await count(k,n)
  await page.locator('[data-formation=wedge]').click()
  await page.getByRole('button',{name:'对比两套配队'}).click()
  const a=page.locator('[data-plan=A]'), b=page.locator('[data-plan=B]')
  await expect(a).toContainText('轻舟先射未达标')
  const first=await a.locator('strong').innerText()
  await b.getByRole('button',{name:'编辑方案 B'}).click()
  await count('spear',10);await count('horse',0);await count('bow',12)
  await page.locator('[data-formation=crane]').click()
  await page.locator('#expedition-pick-1').click()
  await expect(b).toContainText('轻舟先射达标');await expect(a.locator('strong')).toHaveText(first)
  console.log('江东同为22人',await a.locator('strong').innerText(),await b.locator('strong').innerText(),await page.locator('.compare-verdict').innerText())
  await page.getByRole('button',{name:'收起对比'}).click()
  await page.getByRole('button',{name:'对比两套配队'}).click()
  await expect(b.getByRole('button',{name:'正在编辑 B'})).toBeVisible()
  const stock=()=>page.evaluate(()=>{const s=(window as any).Sanguo.state;return JSON.stringify([s.units,s.wallet,s.reports,s.mission])})
  const before=await stock()
  const endings:string[]=[]
  for(const plan of ['A','B','B']){
    await page.getByRole('button',{name:'演武试打 '+plan}).click()
    await expect(page.locator('#duel-title')).toContainText('方案 '+plan+' · 轻舟抢滩')
    if(plan==='A'){
      await page.locator('#duel-moments').getByRole('button',{name:/轻舟先射/}).click()
      await page.getByRole('button',{name:'同回合看方案 B'}).click()
      await expect(page.locator('#duel-title')).toContainText('方案 B')
      await expect(page.locator('#duel-round')).toHaveText('第 1 回合')
      await page.getByRole('button',{name:'同回合看方案 A'}).click()
    }
    await page.locator('#duel-seek').focus();await page.keyboard.press('End')
    endings.push(await page.locator('#duel-hp-ally').innerText())
    await page.getByRole('button',{name:'返回配队对比'}).click()
  }
  expect(endings[1]).toBe(endings[2]);expect(await stock()).toBe(before)
  await a.getByRole('button',{name:'编辑方案 A'}).click()
  await expect(page.locator('#muster-horse')).toHaveValue('4');await expect(page.locator('#expedition-pick-0')).toHaveAttribute('aria-pressed','true')
  await b.getByRole('button',{name:'编辑方案 B'}).click()
  await expect(page.locator('#expedition-pick-1')).toHaveAttribute('aria-pressed','true')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.getByRole('button',{name:'以方案 B 出征'}).click()
  await expect.poll(()=>page.evaluate(()=>(window as any).Sanguo.state.mission?.targetId)).toBe('river-skiffs')
  const m=await page.evaluate(()=>(window as any).Sanguo.state.mission)
  expect(m).toMatchObject({formation:'crane',targetId:'river-skiffs',count:22})
  expect(m.team.map((h:any)=>h.index)).toEqual([2,4,1])
  expect(m.rounds[0].water.met).toBe(true)
})

