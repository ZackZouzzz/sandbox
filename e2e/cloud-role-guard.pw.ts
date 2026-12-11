import {test,expect} from '@playwright/test'
import {randomBytes} from 'node:crypto'

test('绑定遇到短暂故障可用同码重试，旧标签页无法替新角色消耗招募券',async({browser,baseURL})=>{
  test.setTimeout(90000)
  const shared=await browser.newContext(),other=await browser.newContext()
  const api='**/api/trial',key=randomBytes(16).toString('hex')
  try{
    const first=await shared.newPage();await first.goto(baseURL!)
    await first.locator('#wild-dialog').waitFor({state:'attached'})
    await first.locator('#save-status').click();await first.locator('#switch-save').click()
    await first.waitForFunction(()=>(window as any).Sanguo?.cloudIdentity?.id)
    await first.locator('#save-status').click()
    await first.locator('#bind-role').click()
    const generated=await first.locator('#role-key').inputValue()
    let failed=false
    await first.route(api,async route=>{
      if(!failed&&route.request().postDataJSON().op==='roleBind'){
        failed=true;await route.fulfill({status:503,contentType:'text/html',body:'Service unavailable'})
      }else await route.continue()
    })
    await first.locator('#role-submit').click()
    await expect(first.locator('#role-message')).toContainText('请稍后重试')
    expect((await first.locator('#role-key').inputValue())===generated).toBe(true)
    await first.locator('#role-submit').click()
    await expect(first.locator('#cloud-role-label')).toContainText('已绑定')
    const a=await first.evaluate(()=>(window as any).Sanguo.cloudIdentity.id)

    const friend=await other.newPage();await friend.goto(baseURL!)
    const b=await friend.evaluate(async key=>{
      async function post(body:object){
        const r=await fetch('./api/trial',{method:'POST',headers:{'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify(body)})
        if(!r.ok)throw Error('HTTP '+r.status)
        return r.json()
      }
      const guest=await post({op:'start'})
      const bound=await post({op:'roleBind',key,role:guest.identity.id,revision:guest.revision})
      return {id:bound.identity.id,orders:bound.state.wallet.orders}
    },key)
    expect(a).not.toBe(b.id)
    const stale=await shared.newPage();await stale.goto(baseURL!)
    await stale.waitForFunction(id=>(window as any).Sanguo?.cloudIdentity?.id===id,a)
    // Hold only idle polling on this background tab until it actually tries the user's command.
    await stale.route(api,async route=>{
      if(route.request().postDataJSON().op==='sync')await route.abort('internetdisconnected')
      else await route.continue()
    })
    await stale.locator('#tab-draw').click();await expect(stale.locator('[data-recruit=single]')).toBeEnabled()
    await first.locator('#recover-role').click();await first.locator('#role-key').fill(key)
    await first.locator('#role-submit').click();await expect(first.locator('#cloud-role-label')).toContainText(b.id)
    const rejected=stale.waitForResponse(r=>r.url().endsWith('/api/trial')&&r.request().postDataJSON()?.op==='draw')
    await stale.locator('[data-recruit=single]').click()
    expect((await rejected).status()).toBe(409)
    await stale.waitForFunction(id=>(window as any).Sanguo?.cloudIdentity?.id===id,b.id)
    const wallet=await stale.evaluate(()=>{const s=(window as any).Sanguo.state;return {orders:s.wallet.orders,owned:s.owned.length}})
    expect(wallet).toEqual({orders:b.orders,owned:0})
  }finally{await shared.close();await other.close()}
})
