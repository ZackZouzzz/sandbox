import {test,expect} from '@playwright/test'

test('横江三种火攻从演练进入，回放命中后停住并保留三种实测',async({page},info)=>{
  await page.addInitScript(()=>{
    const painted=new Set<string>();(window as any).firePaint=painted
    const draw=CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage=function(...args:any[]){
      if(this.canvas.id==='duel-field'&&args[0] instanceof HTMLImageElement)painted.add(args[0].src.split('/').pop())
      return (draw as any).apply(this,args)
    }
  })
  await page.goto('/');await page.locator('#tab-heroes').click();await page.locator('[data-water-training]').click()
  const lab=page.locator('.red-lab')
  await expect(lab).toContainText('引船撞阵')
  for(const [preset,cue,loss,art] of [['none','impact',26,'hengjiang-flame.webp'],['cable','cable',22,'ally-engineer-poses.webp'],['volley','volley',18,'ally-bow-poses.webp']] as const){
    if(preset!=='none'){
      await lab.locator('[data-red-op=preset][value='+preset+']').click()
      await lab.locator('[data-red-op=fight]').click();await expect(lab).toContainText('火攻一击　A 26 人 ／ B '+loss+' 人')
    }
    await page.evaluate(()=>(window as any).firePaint.clear())
    await lab.locator('[data-red-op=watch][value='+(preset==='none'?'a':'b')+']').click()
    await expect(page.locator('#duel-field')).toHaveAttribute('data-cue',cue)
    await expect(page.locator('#duel-event')).toContainText('本击实际损兵 '+loss+' 人')
    await expect.poll(()=>page.evaluate((k)=>(window as any).firePaint.has(k)&& (window as any).firePaint.has('fire-skiff.webp'),art)).toBe(true)
    await page.locator('#battle-detail').screenshot({path:info.outputPath(cue+'.png')})
    await expect(page.locator('#duel-play')).toHaveText('播放')
    await page.locator('[data-duel=close]').click()
  }
  await expect(lab).toContainText('各打法最近一次实测');await expect(lab).toContainText('本击 18 / 全场 52')
  await expect(lab).toContainText('本击 22 / 全场 59');await expect(lab).toContainText('本击 26 / 全场 64')
  await lab.locator('[data-red-op=formation][value=square]').click();await lab.locator('[data-red-op=fight]').click()
  await expect(lab.locator('.red-result')).toContainText('方圆阵');expect(await lab.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
})
test('横江实际战报可以直接复战且保留原始战果',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/');await page.waitForSelector('#marker-town img',{state:'attached'})
  const original=await page.evaluate(()=>{
    const g=(window as any).Sanguo,b=(window as any).SanguoBattle
    const r=b.create(100,'square','huochuan',123,()=>.3,.16,{spear:25,horse:16,bow:34,engineer:25})
    g.state.reports=[r];g.state.guideDone=true;localStorage.setItem('sanguo-rise-v1',JSON.stringify(g.state));return JSON.stringify(r)
  })
  await page.reload();await page.locator('#tab-battle').click();await page.locator('#report-0').click()
  await page.locator('[data-battle=red-watch]').click();await expect(page.locator('#duel-field')).toHaveAttribute('data-cue','volley')
  await expect(page.locator('#duel-play')).toHaveText('播放')
  await page.locator('[data-duel=red-lab]').click();const lab=page.locator('.red-lab')
  await lab.locator('[data-red-op=fight]').click();await expect(lab).toContainText('两场我军总战损相同')
  await lab.locator('[data-red-op=preset][value=cable]').click();await lab.locator('[data-red-op=fight]').click()
  await expect(lab.locator('.red-result')).toContainText('工兵断缆')
  expect(await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('sanguo-rise-v1')!).reports[0]))).toBe(original)
})
