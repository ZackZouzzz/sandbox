import {it,expect} from 'vitest'
import {createRequire} from 'node:module'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'

it('野战指令重试、失效侦察与账户／战区的双文件恢复',async()=>{
  const folder=mkdtempSync(join(tmpdir(),'sanguo-wild-api-')),previous=process.env.SANGUO_TRIAL_DIR
  process.env.SANGUO_TRIAL_DIR=folder
  const req=createRequire(import.meta.url),module=req.resolve('../deploy/trial.cjs')
  delete req.cache[module]
  const server=createServer(req(module).trial)
  await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok))
  try{
    let cookie='',revision=0
    const url='http://127.0.0.1:'+(server.address() as {port:number}).port
    const call=async(op:string,args?:unknown[],id=randomUUID())=>{
      const r=await fetch(url,{method:'POST',headers:{cookie,'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify({op,args,id,revision})})
      cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
      const data=await r.json();revision=data.revision??revision;expect(r.status).toBe(200);return data
    }
    await call('start')
    const file=readdirSync(folder).find(n=>n.endsWith('.json'))!,account=join(folder,file)
    const seed=JSON.parse(readFileSync(account,'utf8')),army={spear:800,bow:0,horse:0,engineer:0}
    seed.state.owned=[0,1,2];seed.state.expeditionTeams={0:seed.state.owned};seed.state.wallet.troops=800;seed.state.units=army;writeFileSync(account,JSON.stringify(seed))
    const view=await call('wildView',[army,null]);expect(view.world.nodes).toHaveLength(3)
    const node=view.world.nodes[0],id=randomUUID(),args=[node.id,node.generation,army,'wedge',[0,1,2],'attack',null]
    const first=await call('wildDispatch',args,id),retry=await call('wildDispatch',args,id)
    expect(retry.state.wallet.food).toBe(seed.state.wallet.food-node.preview.cost)
    expect(retry.state.hunt.active).toBe(first.state.hunt.active)
    const dir=join(folder,'shudao'),world=JSON.parse(readFileSync(join(dir,'wilds-v2.json'),'utf8')),record=JSON.parse(readFileSync(account,'utf8'))
    // Simulate an interruption between recording the redo intent and replacing both files.
    writeFileSync(join(dir,'pending.json'),JSON.stringify({account:file,record,world}))
    writeFileSync(account,JSON.stringify(seed));writeFileSync(join(dir,'wilds-v2.json'),'{}')
    const restored=await call('wildView',[army,null])
    expect(restored.world.marches).toHaveLength(1);expect(restored.world.marches[0].mine).toBe(true)
    expect(restored.state.wallet.food).toBe(retry.state.wallet.food);expect(readdirSync(dir)).not.toContain('pending.json')
    const hidden=await call('wildDispatch',['east-chief',1,army,'wedge',[0,1,2],'attack',null])
    expect(hidden.message).toContain('侦察');expect(hidden.state.wallet.food).toBe(restored.state.wallet.food)
  }finally{
    await new Promise<void>(ok=>server.close(()=>ok()))
    delete req.cache[module]
    if(previous===undefined)delete process.env.SANGUO_TRIAL_DIR;else process.env.SANGUO_TRIAL_DIR=previous
    rmSync(folder,{recursive:true,force:true})
  }
})

