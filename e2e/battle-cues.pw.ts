import {expect,test} from '@playwright/test'

test('六将原画、敌方副将施法和横江关键回合',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    const images=new Set<string>();(window as any).paintedOfficers=images
    const motion=(window as any).motionProbe={hooves:new Set<number>(),clouds:new Set<number>(),casts:new Set<string>(),spells:new Set<string>()}
    const draw=CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage=function(...args:any[]){
      const img=args[0]
      if(this.canvas.id==='duel-field'&&img instanceof HTMLImageElement){
        if(img.src.includes('/figure-'))images.add(img.src.split('/').pop()!)
        if(img.src.includes('/spell-'))motion.spells.add(img.src.split('/').pop()+':'+Math.sign(this.getTransform().a))
        if(img.src.includes('/cast-'))motion.casts.add(img.src.split('/').pop())
        if(img.src.endsWith('horse-gallop.webp'))motion.hooves.add(args[1]/args[3])
        if(img.src.endsWith('battle-cloud.webp'))motion.clouds.add(args[1])
      }
      return (draw as any).apply(this,args)
    }
  })
  await page.goto('/');await page.waitForSelector('#marker-town img',{state:'attached'})
  const {ids,firstHit}=await page.evaluate(()=>{
    const g=(window as any).Sanguo,b=(window as any).SanguoBattle,s=g.state
    const name=(x:string)=>g.heroes.findIndex((h:any)=>h.name===x)
    const owned=['关羽','张辽','于禁','曹操','周瑜','黄盖'].map(name)
    s.owned=owned;s.guideDone=true;s.levels.town=5;s.units={spear:22,horse:10,bow:32,engineer:20};s.wallet.troops=84
    for(const i of owned)s.heroProgress[i]={level:5,stars:1,skill:1,weapon:0,xp:0}
    const team=owned.map(g.commandProfile)
    const target={...b.targets.huochuan,enemy:'曹操',opposition:team.slice(3)}
    const r=b.create(84,'square','huochuan',100,()=>.4,0,s.units,team.slice(0,3),null,target)
    s.reports=[r];localStorage.setItem('sanguo-rise-v1',JSON.stringify(s))
    return {ids:team.map((h:any)=>'figure-'+h.asset+'.webp'),firstHit:b.battleTimeline(r).findIndex((f:any)=>f.kind==='hit'&&f.side==='ally')}
  })
  await page.reload();await page.waitForSelector('#marker-town img',{state:'attached'})
  let releaseSkiff!:()=>void
  const skiffWait=new Promise<void>(resolve=>{releaseSkiff=resolve})
  await page.route('**/effects/fire-skiff.webp',async route=>{await skiffWait;await route.continue()})
  await page.locator('#tab-battle').click();await page.locator('#report-0').click();await page.locator('[data-battle=detail]').click()
  try {
    await expect.poll(()=>page.evaluate(()=>(Array.from((window as any).paintedOfficers) as string[]).sort()),{timeout:20000}).toEqual(ids.sort())
  } finally {releaseSkiff()}
  await page.getByRole('button',{name:/第 .*回合 · 赤壁纵火/}).click()
  await expect(page.locator('#duel-speaker')).toHaveAttribute('data-officer','zhou-yu')
  await expect(page.locator('#duel-speaker img')).toHaveAttribute('src',/zhou-yu.jpg$/)
  if(await page.locator('.ultimate-cinema[open]').count())await page.locator('.ultimate-cinema button').click()
  await expect.poll(()=>page.evaluate(()=>(window as any).motionProbe.casts.has('cast-zhou-yu.webp')),{timeout:15000}).toBe(true)
  await expect.poll(()=>page.evaluate(()=>(window as any).motionProbe.spells.has('spell-zhou-yu.webp:-1')),{timeout:15000}).toBe(true)
  await page.locator('#battle-detail').screenshot({path:info.outputPath('red-cliffs.png')})
  await page.getByRole('button',{name:/回合 · 余火蔓营/}).click()
  await expect(page.locator('#duel-event')).toContainText('周瑜')
  await page.getByRole('button',{name:/回合 · 横江火攻/}).click()
  await expect(page.locator('#duel-field')).toHaveAttribute('data-cue','volley')
  await expect(page.locator('#duel-event')).toContainText('本击实际损兵')
  await page.locator('#battle-detail').screenshot({path:info.outputPath('fire-ship.png')})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  expect(await page.evaluate(()=>(window as any).motionProbe.hooves.size)).toBe(0)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.locator('#duel-seek').evaluate((slider:HTMLInputElement,index)=>{
    slider.value=String(index-1);slider.dispatchEvent(new Event('input',{bubbles:true}))
  },firstHit)
  await page.evaluate(()=>{(window as any).motionProbe.clouds.clear()})
  await page.locator('#duel-play').click()
  await expect.poll(()=>page.evaluate(()=>(window as any).motionProbe.hooves.size),{timeout:10000}).toBe(8)
  await expect.poll(()=>page.evaluate(()=>(window as any).motionProbe.clouds.size)).toBeGreaterThan(3)
  await page.locator('#duel-play').click()
  const still=()=>page.locator('#duel-field').evaluate((c:any)=>c.toDataURL())
  const paused=await still()
  await page.waitForTimeout(200)
  expect(await still()).toBe(paused)
})

