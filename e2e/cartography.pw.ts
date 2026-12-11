import {expect,test} from '@playwright/test'

test('三战区总图和所有地名都能直接点中，同址剑阁与前哨分别选中',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/');await page.locator('#marker-town img').waitFor()
  const map=page.locator('#realm-map')
  async function reachable(selector:string){
    const hidden=await map.locator(selector).evaluateAll(items=>items.filter(b=>{
      const r=b.getBoundingClientRect()
      return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')!==b
    }).map(b=>b.id||b.textContent))
    expect(hidden).toEqual([])
  }
  await map.scrollIntoViewIfNeeded();await reachable('#pin-bandits,#pin-rival')
  await map.locator('[data-map-mode=world]').click()
  for(const id of ['east','central','west']){
    await map.scrollIntoViewIfNeeded();await reachable('.region-marker')
    await map.locator('.region-marker[data-region='+id+']').click()
    await expect(page.locator('#world-map-image')).toHaveAttribute('src','shudao-art/region-painted-'+id+'.webp')
    await map.scrollIntoViewIfNeeded();await reachable('.enemy-marker:not([hidden])')
    if(id==='west'){
      for(const site of ['jiange','shu-pass','jiange']){
        const pin=map.locator('#pin-'+site);await pin.click()
        await expect(pin).toHaveAttribute('aria-pressed','true')
      }
    }
    await map.locator('#world-overview').click()
  }
  await map.locator('[data-map-mode=town]').click()
  await expect(page.locator('#marker-town')).toBeVisible()
  await expect(page.locator('#town-map-image')).toHaveJSProperty('complete',true)
})

