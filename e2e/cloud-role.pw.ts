import {test,expect,type Page} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {writeFileSync} from 'node:fs'

test('已有云端角色绑定、清站点数据找回、换浏览器继续同一战报',async({browser,baseURL},info)=>{
  test.setTimeout(180000)
  const first=await browser.newContext({viewport:{width:1300,height:840}})
  const clean=await browser.newContext({viewport:{width:390,height:844},hasTouch:true})
  const home=baseURL!
  try{
    const a=await first.newPage();await a.goto(home)
    // Grow a real disposable account; no production saves or balances are edited.
    let rev=0
    async function command(op:string,args:any[]=[]){
      const data=await a.evaluate(async body=>{
        const res=await fetch('/api/trial',{method:'POST',headers:{'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify(body)})
        if(!res.ok)throw Error('HTTP '+res.status+' '+body.op)
        return res.json()
      },{op,args,id:randomUUID(),revision:rev})
      rev=data.revision;return data
    }
    await command('start');let settled=await command('draw',['normal',1])
    for(let i=0;i<2;i++){
      const batch=await command('work',['camp','spear'])
      await new Promise(ok=>setTimeout(ok,batch.state.jobs.camp.end-batch.serverTime+250))
      settled=await command('work',['camp','spear'])
    }
    const march=await command('deploy',['chaisang-woods','square',16,{spear:16,bow:0,horse:0,engineer:0},settled.state.owned.slice(0,1)])
    await new Promise(ok=>setTimeout(ok,Math.max(0,march.state.mission.end-march.serverTime)+300))
    settled=await command('sync')
    expect(settled.state.reports[0].outcome).toBe('win')
    const progress=(s:any)=>({owned:s.owned,heroes:s.heroProgress,territory:s.territory,reports:s.reports,units:s.units})
    const expected=progress(settled.state),role=settled.identity.id
    expect(Object.keys(expected.territory)).toContain('chaisang-woods')
    async function menu(p:Page){
      await p.locator('#wild-dialog').waitFor({state:'attached',timeout:30000});await p.locator('#save-status').click()
      await expect(p.locator('#save-mode')).toBeVisible()
    }
    await a.evaluate(()=>localStorage.setItem('sanguo-save-mode','cloud'));await a.reload()
    await menu(a);await a.locator('#bind-role').click()
    const key=await a.locator('#role-key').inputValue()
    expect(key.length).toBe(39)
    const downloadPromise=a.waitForEvent('download');await a.locator('#role-card').click()
    const downloaded=await downloadPromise,stream=await downloaded.createReadStream()
    const chunks:Buffer[]=[];for await(const part of stream!)chunks.push(Buffer.from(part))
    const card=Buffer.concat(chunks),parsed=JSON.parse(card.toString('utf8'))
    expect(parsed.role).toBe(role);expect(parsed.key===key).toBe(true)
    await a.locator('#role-submit').click()
    await expect(a.locator('#cloud-role-label')).toContainText('已绑定');await a.locator('#close-save').click()
    async function recover(p:Page,withFile=false){
      await menu(p);await p.locator('#recover-role').click()
      if(withFile){
        const file=p.locator('#role-card-file')
        await file.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')})
        await expect(p.locator('#role-message')).toContainText('不是可用')
        await file.setInputFiles({name:'role.json',mimeType:'application/json',buffer:card})
        await expect(p.locator('#role-message')).toContainText(role)
      }else await p.locator('#role-key').fill(key)
      await p.locator('#role-submit').click()
      await expect(p.locator('#cloud-role-label')).toContainText('已绑定',{timeout:30000})
      const live=await p.evaluate(()=>{const g=(window as any).Sanguo;return {s:g.state,id:g.cloudIdentity.id}})
      expect(live.id).toBe(role);expect(progress(live.s)).toEqual(expected)
      await expect(p.locator('#resume-detail')).toContainText('柴桑林地')
      await p.locator('#resume-cloud-play').click()
      await expect(p.locator('#pane')).toContainText('柴桑林地')
      await p.locator('[data-inspect-hero]').filter({hasText:'可晋级'}).click()
      await expect(p.locator('.officer-growth')).toContainText('主将可领 32 → 40 人')
      await expect(p.locator('.officer-growth')).toContainText('战功 +25')
    }
    // Cookie jar, local/session storage and all origin databases are erased in this isolated context.
    const dev=await first.newCDPSession(a)
    await dev.send('Storage.clearDataForOrigin',{origin:new URL(home).origin,storageTypes:'all'})
    await first.clearCookies();await a.reload();await recover(a)
    const b=await clean.newPage();await b.goto(home);await recover(b,true)
    await menu(b);await b.locator('#save-mode').screenshot({path:info.outputPath('role-mobile.png')})
    if(process.env.SANGUO_QA_RECOVERY_CARD)writeFileSync(process.env.SANGUO_QA_RECOVERY_CARD,card,{mode:0o600,flag:'wx'})
    if(process.env.SANGUO_QA_CHECKPOINT)writeFileSync(process.env.SANGUO_QA_CHECKPOINT,JSON.stringify({role,key,expected}),{mode:0o600,flag:'wx'})
    console.log('已用两套独立浏览器存储核对 '+expected.owned.length+' 名武将、'+Object.keys(expected.territory).length+' 处领地及 '+expected.reports.length+' 份完整战报')
  }finally{await first.close();await clean.close()}
})
