import {it,expect,vi} from 'vitest'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'

it('两账户共享营地、巡军 ETA 和首队归属，回营只结算一次',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'shudao-api-'))
  const oldDir=process.env.SANGUO_TRIAL_DIR
  process.env.SANGUO_TRIAL_DIR=directory
  const require=createRequire(import.meta.url)
  const api=require.resolve('../deploy/trial.cjs')
  delete require.cache[api]
  const server=createServer(require(api).trial)
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  const {port}=server.address() as {port:number}
  let now=80000*22000000
  const date=vi.spyOn(Date,'now').mockImplementation(()=>now)
  function client(){
    let cookie='',revision=0
    return async(op:string,args?:unknown[],id=randomUUID())=>{
      const r=await fetch('http://127.0.0.1:'+port,{method:'POST',headers:{cookie,'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify({op,args,id,revision})})
      expect(r.status).toBe(200)
      const data=await r.json();cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
      revision=data.revision??revision;return data
    }
  }
  try{
    const a=client(),b=client()
    for(const c of [a,b]){await c('start');await c('guideAct',['recruit']);const team=(await c('guideAct',['officers'])).state.owned;await c('saveExpeditionTeam',[0,team]);await c('work',['camp','spear'])}
    now+=10000
    for(const c of [a,b]){expect((await c('work',['camp','spear'])).state.units.spear).toBe(500)}
    const args=['shu-bandits','wedge',{spear:500,bow:0,horse:0,engineer:0},(await a('sync')).state.owned,null]
    const other=[...args.slice(0,3),(await b('sync')).state.owned,null]
    const key=randomUUID()
    const own=await a('marchGrid',args,key)
    expect(own.state.mission.targetId).toBe('shu-bandits')
    expect((await a('marchGrid',args,key)).state.mission).toEqual(own.state.mission)
    const refused=await b('marchGrid',other)
    expect(refused.state.mission).toBeNull();expect(refused.state.units.spear).toBe(500)
    const seen=await b('shudao')
    expect(seen.sites['shu-bandits'].state).toBe('claimed')
    expect(seen.marches.map((m:any)=>m.kind)).toEqual(['patrol','other'])
    expect(seen.marches[1]).not.toHaveProperty('owner')
    now=own.state.mission.arrive+1
    expect((await a('shudao')).sites['shu-bandits'].state).toBe('fight')
    const done=await a('issueGrid',[{start:own.state.mission.start,round:1,finish:true}])
    expect((await b('shudao')).sites['shu-bandits'].state).toBe('cooldown')
    now=done.state.mission.end+1
    const home=await a('sync')
    expect(home.state.reports[0].start).toBe(own.state.mission.start)
    expect((await a('sync')).state.wallet).toEqual(home.state.wallet)
    now=own.state.mission.battleEnd+90000
    // Align the next arrival with the patrol's occupation window.
    now=Math.ceil(now/80000)*80000+30000
    expect((await b('marchGrid',other)).message).toContain('巡军')
    now+=25000
    expect((await b('shudao')).sites['shu-bandits'].state).toBe('idle')
    expect((await b('marchGrid',other)).state.mission.targetId).toBe('shu-bandits')
  }finally{
    date.mockRestore();await new Promise<void>(resolve=>server.close(()=>resolve()))
    if(oldDir===undefined)delete process.env.SANGUO_TRIAL_DIR;else process.env.SANGUO_TRIAL_DIR=oldDir
    delete require.cache[api];rmSync(directory,{force:true,recursive:true})
  }
})

