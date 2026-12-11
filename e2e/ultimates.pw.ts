import {expect,test} from '@playwright/test'

test('换将预览时等待新图，未载入期间不显示旧图',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.locator('#tab-draw').click()
  await page.locator('#recruit-section-catalog').click()
  const catalog=page.locator('#catalog-officer'),modal=page.locator('.ultimate-cinema')
  const choose=async(name:string)=>{
    await catalog.selectOption((await catalog.locator('option').filter({hasText:name}).getAttribute('value'))!)
    await page.getByRole('button',{name:'预览专属大招'}).click()
  }
  await choose('关羽')
  await expect(modal.locator('img')).toBeVisible()
  await modal.getByRole('button',{name:'返回'}).click()
  let release!:()=>void
  const wait=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/assets/ultimates/zhou-yu.webp',async route=>{await wait;await route.continue()})
  try{
    await choose('周瑜')
    await expect(modal.locator('img')).toBeHidden()
    await expect(modal.getByRole('status')).toBeVisible()
  }finally{release()}
  await expect(modal.locator('img')).toBeVisible()
  await expect(modal.locator('img')).toHaveAttribute('src','./assets/ultimates/zhou-yu.webp')
})

test('未招募可看演武，实战施技后继续原回放，旧战报保留原事件',async({page})=>{
  await page.goto('/')
  await page.locator('#tab-draw').click()
  await page.locator('#recruit-section-catalog').click()
  const zhangLiao=page.locator('#catalog-officer option').filter({hasText:'张辽'})
  await page.locator('#catalog-officer').selectOption((await zhangLiao.getAttribute('value'))!)
  const modal=page.locator('.ultimate-cinema')
  await page.getByRole('button',{name:'预览专属大招'}).click()
  await expect(modal).toContainText('张辽 · 八百破晓')
  await expect.poll(()=>modal.locator('video').evaluate((v:HTMLVideoElement)=>v.currentTime)).toBeGreaterThan(0)
  await modal.getByRole('button',{name:'返回'}).click()
  const index=await page.evaluate(()=>{
    const {Sanguo:g,SanguoBattle:b}=window as any
    const id=g.heroes.findIndex((h:any)=>h.name==='太史慈')
    g.state.owned=[id];g.state.heroProgress[id]={level:5,skill:1,stars:1,weapon:1,xp:0}
    const army={spear:10,bow:10,engineer:0,horse:0}
    const report=b.create(20,'wedge','bandits',1000,()=>.51,0,army,[g.commandProfile(id)])
    const s=JSON.parse(localStorage.getItem('sanguo-rise-v1')!)
    const old=JSON.parse(JSON.stringify(report))
    for(const round of old.rounds)for(const fx of round.effects)delete fx.ultimate
    s.reports=[report,old];localStorage.setItem('sanguo-rise-v1',JSON.stringify(s))
    return b.battleTimeline(report).findIndex((f:any)=>f.ultimate)
  })
  expect(index).toBeGreaterThan(0)
  await page.reload()
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('#tab-battle').click()
  for(const i of [0,1]){
    await page.locator('#report-'+i).click();await page.locator('[data-battle=detail]').click()
    for(let j=0;j<index;j++)await page.locator('#duel-next').click()
    if(i===0){
      const cutIn=page.locator('#duel-cut-in')
      await expect(cutIn).toBeVisible()
      await expect(cutIn).toContainText('贯棼神射')
      await expect(cutIn.locator('img')).toHaveAttribute('src','./assets/ultimates/taishi-ci.webp')
    }else await expect(page.locator('#duel-cut-in')).toBeVisible()
    await expect(modal).toBeHidden()
    await expect(page.locator('#duel-event')).toContainText('贯棼神射')
    await page.locator('#duel-next').click()
    await page.locator('[data-duel=close]').click();await page.locator('[data-battle=back]').click()
  }
})


test('五位名将图鉴均可从空档查看角色定位并播放各自的演出',async({page})=>{
  await page.goto('/')
  await page.locator('#tab-draw').click()
  await page.locator('#recruit-section-catalog').click()
  for(const [name,role,skill,key] of [
    ['诸葛亮','三军解阵','八阵应变','zhuge-liang'],['关羽','克阵斩将','白马斩将','guan-yu'],
    ['曹操','轻骑劫粮','乌巢断粮','cao-cao'],['周瑜','弓工连攻','赤壁纵火','zhou-yu'],
    ['吕布','重骑突阵','飞骑陷锋','lu-bu']
  ]){
    const option=page.locator('#catalog-officer option').filter({hasText:name})
    await page.locator('#catalog-officer').selectOption((await option.getAttribute('value'))!)
    await expect(page.getByText(role,{exact:true})).toBeVisible()
    await page.getByRole('button',{name:'预览专属大招'}).click()
    const modal=page.locator('.ultimate-cinema')
    await expect(modal).toContainText(name+' · '+skill)
    await expect(modal.locator('video')).toHaveAttribute('src','./assets/ultimates/'+key+'.mp4')
    await expect.poll(()=>modal.locator('video').evaluate((v:HTMLVideoElement)=>v.currentTime)).toBeGreaterThan(0)
    await modal.getByRole('button',{name:'返回'}).click()
  }
})
