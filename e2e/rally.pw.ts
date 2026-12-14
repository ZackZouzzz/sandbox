import {test,expect,type BrowserContext} from '@playwright/test'
import {randomUUID} from 'node:crypto'

test('两个独立云端角色从地图凭码会师，核对双方合报与入账',async({browser,baseURL},info)=>{
  test.setTimeout(165000)
  const home=baseURL!
  const contexts=await Promise.all([browser.newContext({viewport:{width:1280,height:850}}),browser.newContext({viewport:{width:390,height:844},hasTouch:true})])
  async function prepare(c:BrowserContext,units:string[]){
    const p=await c.newPage();await p.goto(home,{waitUntil:'domcontentloaded'})
    let rev=0
    async function call(op:string,args:any[]=[]){
      const data=await p.evaluate(async payload=>{
        const res=await fetch('/api/trial',{method:'POST',headers:{'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify(payload)})
        if(!res.ok)throw Error('HTTP '+res.status+' '+payload.op)
        return res.json()
      },{op,args,revision:rev,id:randomUUID()})
      rev=data.revision;return data
    }
    await call('start');await call('draw',['normal',1])
    for(const unit of units){
      const batch=await call('work',['camp',unit])
      await new Promise(ok=>setTimeout(ok,Math.max(0,batch.state.jobs.camp.end-batch.serverTime)+200))
      await call('work',['camp',unit])
    }
    let ready=await call('sync')
    for(let tries=0;ready.state.owned.length<3&&tries<3;tries++){
      await call('exchange',['tickets',0,'credit'])
      for(let draw=0;draw<6&&ready.state.owned.length<3;draw++)ready=await call('draw',['elite',1])
    }
    expect(ready.state.owned.length).toBeGreaterThanOrEqual(3)
    await call('saveExpeditionTeam',[0,ready.state.owned.slice(0,3)])
    await c.addInitScript(()=>localStorage.setItem('sanguo-save-mode','cloud'))
    await p.reload();await p.locator('#wild-dialog').waitFor({state:'attached'});await p.locator('#open-wilds').click()
    await expect(p.locator('.wild-list button').first()).toBeVisible({timeout:20000})
    return p
  }
  try{
    const [a,b]=await Promise.all([prepare(contexts[0],['spear']),prepare(contexts[1],['horse','bow'])])
    const grid=info.project.name==='mobile'
    if(grid)for(const p of [a,b])await p.locator('.wild-mode').selectOption('grid')
    for(const id of grid?['west-rebel','west-brigand','west-raider']:['west-raider','west-brigand','west-rebel']){
      await a.locator('[data-node='+id+']').click()
      if(await a.locator('[data-do=invite]').isEnabled())break
    }
    const account=(p:typeof a)=>p.evaluate(()=>(window as any).Sanguo.state)
    const initial=await Promise.all([account(a),account(b)])
    await a.locator('[data-do=invite]').click()
    const status=a.locator('.rally-info');await expect(status).toContainText(/约战码 \d{6}/)
    const code=(await status.innerText()).match(/\d{6}/)![0]
    await b.locator('.rally-code').fill(code);await b.locator('[data-do=locate]').click()
    await expect(b.locator('[data-do=join]')).toBeEnabled({timeout:15000})
    await b.locator('[data-do=join]').click()
    for(const p of [a,b]){await expect(p.locator('.rally-times')).toContainText('友军');await expect(p.locator('.rally-times')).toContainText('我军')}
    await b.locator('.wild-rally').screenshot({path:info.outputPath('rally-eta.png')})
    await a.reload();await a.locator('#wild-dialog[open]').waitFor({timeout:30000})
    await expect.poll(async()=>(await account(a)).reports[0]?.joint?.rows?.length,{timeout:90000}).toBe(2)
    const reports=[]
    for(const [i,p] of [a,b].entries()){
      await p.locator('.wild-ledger summary').click()
      await p.locator('[data-do=report]').click()
      const section=p.getByRole('region',{name:'双军合报'})
      await expect(section).toContainText('我军');await expect(section).toContainText('友军')
      await p.screenshot({path:info.outputPath('joint-'+i+'.png')})
      const s=await account(p),report=s.reports[0],j=report.joint,row=j.rows.find((x:any)=>x.no===j.self)
      expect(!!report.grid).toBe(grid)
      if(grid){
        const board=p.locator('dialog[aria-label="九宫出征"]')
        await expect(board).toContainText('已归营')
        await board.locator('#g-body [data-do=replay]').click()
        await expect(board.locator('#g-round')).toContainText('1')
        await board.locator('[data-do=endReplay]').click()
        await expect(section).toContainText('友军')
      }
      expect(row.damage).toBe(report.opponent.troops-report.enemy)
      expect(row.loss).toBe(initial[i].wallet.troops-s.wallet.troops)
      expect(row.reward.wood||0).toBe(s.wallet.wood-initial[i].wallet.wood)
      expect(j.before-j.after).toBe(j.rows[0].damage+j.rows[1].damage)
      reports.push(j)
    }
    expect(reports[0].rows).toEqual(reports[1].rows)
    console.log('双军实测',JSON.stringify(reports[0].rows))
  }finally{await Promise.all(contexts.map(c=>c.close()))}
})
