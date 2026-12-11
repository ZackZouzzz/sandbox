import {test,expect} from '@playwright/test'

test('同帧释放大招，真实暴击仅防守方连续倒地',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    const w=window as any
    const draw=CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage=function(...args:any[]){
      const img=args[0]
      if(w.trace&&this.canvas.id==='duel-field'&&img instanceof HTMLImageElement){
        const file=img.src.split('/').pop()!
        const frame=args.length===9?Math.floor(args[1]/args[3])+(file.startsWith('spell-')?4*Math.floor(args[2]/args[4]):0):0
        if(file.startsWith('cast-')||file.startsWith('spell-')||file.endsWith('-fall.webp')||file.endsWith('-poses.webp')||file.endsWith('-gallop.webp')){
          const key=file+'/'+frame
          // Adjacent skills can share Zhou Yu's end pose. Start measuring after this signature begins gathering.
          if(file!=='cast-zhou-yu.webp'||w.trace['spell-zhou-yu.webp/0']!==undefined)w.trace[key]??=performance.now()
        }
      }
      return (draw as any).apply(this,args)
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args:any[]){
      if(w.trace)(w.trace.sounds??=[]).push(performance.now())
      return start.apply(this,args as [])
    }
  })
  await page.goto('/');await page.waitForSelector('#marker-town img',{state:'attached'})
  const points=await page.evaluate(()=>{
    const g=(window as any).Sanguo,b=(window as any).SanguoBattle,s=g.state
    const name=(x:string)=>g.heroes.findIndex((h:any)=>h.name===x)
    const owned=['关羽','张辽','于禁','曹操','周瑜','黄盖'].map(name)
    s.owned=owned;s.guideDone=true;s.levels.town=5;s.units={spear:22,horse:10,bow:32,engineer:20};s.wallet.troops=84
    for(const i of owned)s.heroProgress[i]={level:5,stars:1,skill:1,weapon:0,xp:0}
    const team=owned.map(g.commandProfile)
    const target={...b.targets.huochuan,enemy:'曹操',opposition:team.slice(3)}
    const r=b.create(84,'square','huochuan',100,()=>.01,0,s.units,team.slice(0,3),null,target)
    s.reports=[r];localStorage.setItem('sanguo-rise-v1',JSON.stringify(s))
    const frames=b.battleTimeline(r);return {cast:frames.findIndex((e:any)=>e.ultimate==='zhou-yu'),hit:frames.findIndex((e:any)=>e.kind==='hit'&&e.critical&&e.side==='ally')}
  })
  await page.reload();await page.waitForSelector('#marker-town img',{state:'attached'})

  expect(points.cast).toBeGreaterThan(0);expect(points.hit).toBeGreaterThan(0)
  await page.locator('#tab-battle').click();await page.locator('#report-0').click();await page.locator('[data-battle=detail]').click()
  await page.emulateMedia({reducedMotion:'no-preference'})
  const ready=async(index:number)=>{
    await page.locator('#duel-seek').evaluate((slider:any,v)=>{slider.value=v;slider.dispatchEvent(new Event('input',{bubbles:true}))},index-1)
    if(await page.locator('.ultimate-cinema[open]').count())await page.locator('.ultimate-cinema button').click()
    await page.evaluate(()=>{(window as any).trace={}})
    await page.locator('#duel-play').click()
  }
  // Decode the production assets before measuring the render/audio clocks.
  await page.evaluate(async()=>{await Promise.all(['effects/spell-zhou-yu.webp','effects/cast-zhou-yu.webp','effects/enemy-spear-fall.webp','effects/ally-horse-gallop.webp','effects/ally-bow-poses.webp','effects/ally-spear-poses.webp'].map(async path=>{const i=new Image();i.src='assets/'+path;await i.decode()}))})
  await ready(points.cast)
  const pauseOn=async(suffix:string)=>page.evaluate(s=>new Promise<void>((resolve,reject)=>{
    const deadline=performance.now()+6000
    const check=()=>{
      if(Object.keys((window as any).trace).some(k=>k.endsWith(s))){
        document.getElementById('duel-play')!.click();resolve()
      }else if(performance.now()>deadline)reject(new Error('缺少动作帧 '+s))
      else requestAnimationFrame(check)
    }
    check()
  }),suffix)
  await pauseOn('spell-zhou-yu.webp/3')
  const cast=await page.evaluate(()=>(window as any).trace)
  expect(cast['cast-zhou-yu.webp/0']).toBeDefined();expect(cast.sounds).toHaveLength(1)
  expect(Math.abs(cast['spell-zhou-yu.webp/3']-cast.sounds[0])).toBeLessThan(85)
  expect(Math.abs(cast['cast-zhou-yu.webp/0']-cast.sounds[0])).toBeLessThan(85)
  await page.evaluate(()=>{(window as any).trace={}})
  await page.locator('#duel-moments button').filter({hasText:'我军暴击 · 损兵'}).first().click()
  await pauseOn('-fall.webp/3')
  const hit=await page.evaluate(()=>(window as any).trace)
  const falls=Object.keys(hit).filter(k=>k.includes('-fall.webp/'))
  expect(falls.every(k=>k.startsWith('enemy-'))).toBe(true)
  expect(new Set(falls.map(k=>k.slice(-1))).size).toBe(4)
  const first=Math.min(...falls.map(k=>hit[k]))
  // On the real attack the archer must have drawn and loosed before the spear makes contact.
  expect(hit['ally-bow-poses.webp/1']).toBeLessThan(hit['ally-bow-poses.webp/2'])
  expect(hit['ally-bow-poses.webp/2']).toBeLessThan(hit['ally-spear-poses.webp/2'])
  expect(Math.abs(hit['ally-spear-poses.webp/2']-first)).toBeLessThan(30)
  expect(Object.keys(hit).filter(k=>k.startsWith('ally-horse-gallop.webp/')).length).toBe(8)
  expect(hit.sounds).toHaveLength(1);expect(Math.abs(first-hit.sounds[0])).toBeLessThan(85)
  console.log('网页音源与画面的释放/受击时差（毫秒）',Math.round(cast['spell-zhou-yu.webp/3']-cast.sounds[0]),Math.round(first-hit.sounds[0]))
  await page.locator('#battle-detail').screenshot({path:info.outputPath('critical.png')})
})
