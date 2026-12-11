import {expect,test,type Page} from '@playwright/test'

test.use({isMobile:true})

async function checkTouchLayout(page:Page,root='body'){
  const sizes=await page.locator(root).evaluate(container=>{
    const controls=[...container.querySelectorAll('button,summary,select,input[type="number"],input[type="range"],a[download]')]
    return {
      overflow:document.documentElement.scrollWidth-innerWidth,
      undersized:controls.filter(control=>{
        const box=control.getBoundingClientRect()
        return box.width>0 && box.height>0 && box.height<43.9 && getComputedStyle(control).visibility==='visible'
      }).map(control=>control.id||control.textContent?.trim()),
    }
  })
  expect(sizes).toEqual({overflow:0,undersized:[]})
}

for(const width of [360,390,430]){
  test(`竖屏 ${width}px 招贤、布阵、折叠区与战报`,async({page},info)=>{
    test.skip(info.project.name!=='mobile')
    await page.setViewportSize({width,height:740})
    await page.goto('/')
    await expect(page.locator('#tab-draw')).toBeEnabled()
    await page.evaluate(()=>{
      const {Sanguo:g,SanguoBattle:b}=window as any
      const key='sanguo-rise-v1',save=JSON.parse(localStorage.getItem(key)!)
      save.task=999
      save.guideDone=true
      save.owned=[]
      save.units={spear:10,bow:10,horse:10,engineer:10}
      save.wallet.troops=40
      save.log='领地巡查完成，青川仓库已清点。'.repeat(15)
      const enemy={...b.targets.bandits,troops:300,terrain:'fortified'}
      save.reports=[b.create(300,'wedge','bandits',1000,()=>.51,0,b.spearRoster(300),[],null,enemy)]
      localStorage.setItem(key,JSON.stringify(save))
    })
    await page.reload()
    await expect(page.locator('#objective')).toBeHidden()
    const chronicle=page.locator('.chronicle')
    await expect(chronicle.locator('#chronicle')).toBeHidden()
    expect((await chronicle.boundingBox())?.height).toBeLessThan(49)
    await chronicle.locator('summary').tap()
    await expect(chronicle.locator('#chronicle')).toBeVisible()
    await chronicle.locator('summary').tap()
    await checkTouchLayout(page)
    await page.locator('#tab-draw').tap()
    await expect(page.locator('#recruit-section-draw')).toHaveAttribute('aria-pressed','true')
    await expect(page.locator('#recruit-clock,#catalog-officer,#shop-officer')).toHaveCount(0)
    await checkTouchLayout(page)
    if(width===360)await page.screenshot({path:info.outputPath('recruit-360.png')})
    await page.locator('#recruit-section-duty').tap()
    await expect(page.locator('#recruit-clock')).toBeVisible()
    await expect(page.locator('[data-recruit="single"]')).toHaveCount(0)
    await page.locator('#recruit-section-catalog').tap()
    await expect(page.locator('#catalog-officer')).toBeVisible()
    await page.locator('#recruit-section-shop').tap()
    await expect(page.locator('#shop-officer')).toBeVisible()
    await page.locator('#tab-battle').tap()
    const fields=page.locator('.muster-unit input')
    await expect(fields).toHaveCount(4)
    const roster=()=>fields.evaluateAll(inputs=>inputs.map(input=>Number((input as HTMLInputElement).value)))
    for(const field of await fields.all())await field.fill('0')
    await page.locator('#muster-bow').fill('3')
    await expect(page.locator('#muster-count')).toHaveText('3 人')
    await page.locator('[data-battle="fill"]').tap()
    await expect(page.locator('#toast')).toContainText('补满')
    await expect(page.locator('#muster-count')).toHaveText('16 人')
    const filled=await roster()
    expect(await page.locator('#muster-bow').inputValue().then(Number)).toBeGreaterThanOrEqual(3)
    expect(filled.reduce((total,n)=>total+n,0)).toBe(16)
    await page.locator('[data-battle="suggest"]').tap()
    await expect(page.locator('#toast')).toContainText('优化配兵')
    await expect(page.locator('#muster-count')).toHaveText('16 人')
    expect((await roster()).every(n=>n>=0&&n<=10)).toBe(true)
    await expect(page.locator('#deploy-army')).toBeVisible()
    await expect(page.locator('.mission-travel')).toHaveCount(0)
    await checkTouchLayout(page)
    if(width===430)await page.locator('.muster-board').screenshot({path:info.outputPath('muster-430.png')})
    await page.locator('#report-0').tap()
    const strip=page.locator('.round-pills')
    expect(await strip.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true)
    await strip.scrollIntoViewIfNeeded()
    const box=(await strip.boundingBox())!
    const touch=await page.context().newCDPSession(page)
    const y=Math.round(box.y+box.height/2)
    for(const [i,fraction] of [.88,.74,.57,.40,.23,.08].entries()){
      await touch.send('Input.dispatchTouchEvent',{
        type:i?'touchMove':'touchStart',touchPoints:[{x:Math.round(box.x+box.width*fraction),y}],
      })
    }
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await touch.detach()
    await expect.poll(()=>strip.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0)
    const last=strip.locator('button').last()
    await last.scrollIntoViewIfNeeded()
    await last.tap()
    await expect(last).toHaveAttribute('aria-current','step')
    expect(await strip.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0)
    await checkTouchLayout(page)
    await page.locator('[data-battle="detail"]').tap()
    const dialog=page.locator('#battle-detail')
    await expect(dialog).toBeVisible()
    await checkTouchLayout(page,'#battle-detail')
    const rect=(await dialog.boundingBox())!
    expect(rect.y).toBeGreaterThanOrEqual(0)
    expect(rect.y+rect.height).toBeLessThanOrEqual(740)
  })
}
