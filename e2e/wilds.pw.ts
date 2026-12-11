import {test,expect} from '@playwright/test'
test('天下讨寇从本地进入云端，侦察远区后显示守军与路线',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/');await page.locator('#marker-town').waitFor()
  await page.locator('#open-wilds').click();await page.locator('[data-do=cloud]').click()
  await expect(page.locator('.wild-list button')).toHaveCount(3,{timeout:15000})
  await expect(page.locator('.wild-loading')).toBeHidden({timeout:25000})
  const frame=page.frameLocator('iframe[title="三国讨寇地图"]')
  const canvas=frame.locator('canvas')
  const size=await canvas.boundingBox()
  expect(size).toBeTruthy()
  for(const x of [.15,.35,.65,.8]){
    await canvas.click({position:{x:Math.round(size!.width*x),y:Math.round(size!.height*.35)}})
    if(await page.locator('.wild-tile').isVisible())break
  }
  await expect(page.locator('.wild-tile')).toHaveText(/.+　\d+ · \d+/)
  await page.locator('[data-zone=east]').click();await expect(page.locator('.wild-tile')).toBeHidden();await expect(page.locator('.wild-list button')).toHaveCount(0)
  await page.locator('[data-scout=east]').click();await page.locator('[data-node=east-chief]').click({timeout:15000})
  await expect(page.locator('.wild-guard')).toContainText('个人累计贡献')
  await expect(page.locator('.wild-route')).toContainText('行粮')
  await expect(page.locator('.wild-launch')).toBeDisabled()
  const dialog=page.locator('#wild-dialog')
  expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
  await page.locator('[data-do=camp]').click();await expect(page.locator('[data-action=work]')).toBeEnabled()
  expect(errors).toEqual([])
})

